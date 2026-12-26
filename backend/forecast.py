"""Transparent deterministic cash-flow projection; the SLM NEVER calculates balances."""
from datetime import date, timedelta
from calendar import monthrange
from decimal import Decimal
from sqlalchemy import select,delete
from sqlalchemy.orm import Session
from .models import Transaction, Budget, RecurringExpense, CashFlowForecast
from .utils import D0


def occurrence_dates(r, start, end):
    """Compute scheduled occurrences without automatically recording expenses in ledger."""
    if not r.is_active or r.due_date>end: return []
    d=r.due_date
    dates=[]
    while d<=end:
        if d>=start: dates.append(d)
        if r.recurrence_pattern=='once':break
        if r.recurrence_pattern=='weekly':d+=timedelta(days=7)
        elif r.recurrence_pattern=='monthly':
            yy=d.year+(d.month//12);mm=d.month%12+1
            d=date(yy,mm,min(r.due_date.day,monthrange(yy,mm)[1]))
        elif r.recurrence_pattern=='quarterly':
            yy=d.year+(d.month+2)//12;mm=(d.month+2)%12+1
            d=date(yy,mm,min(r.due_date.day,monthrange(yy,mm)[1]))
        elif r.recurrence_pattern=='yearly':
            d=date(d.year+1,d.month,min(r.due_date.day,monthrange(d.year+1,d.month)[1]))
        else: break
    return dates


def calculate_forecast(db:Session, user, today=None, save=True):
    today=today or date.today()
    end=date(today.year,today.month,monthrange(today.year,today.month)[1])
    history=db.scalars(select(Transaction).where(Transaction.user_id==user.user_id,Transaction.date<=today,Transaction.date>=today-timedelta(days=29))).all()
    earliest=min((t.date for t in history),default=today)
    covered=(today-earliest).days+1
    provisional=covered<14
    budget=db.scalar(select(Budget).where(Budget.user_id==user.user_id,Budget.month==today.strftime('%Y-%m')))
    if provisional:
        # Cold start: assume total planned monthly budget is spent evenly across calendar days.
        burn=(Decimal(budget.planned_budget or 0) if budget else D0)/Decimal(monthrange(today.year,today.month)[1])
    else:
        # Rolling observed income/outflow means; scheduled future expenses are shown separately.
        # A planned bill may also be represented in historical spending; that is an estimation limit.
        out=sum((t.amount for t in history if t.type=='outflow'),D0)
        inc=sum((t.amount for t in history if t.type=='inflow'),D0)
        burn=(out-inc)/Decimal(covered)
    recurring=db.scalars(select(RecurringExpense).where(RecurringExpense.user_id==user.user_id,RecurringExpense.is_active==True)).all()
    upcoming={}
    for r in recurring:
        for d in occurrence_dates(r,today+timedelta(days=1),end):upcoming[d]=upcoming.get(d,D0)+r.amount
    projected=Decimal(user.wallet_balance or 0)
    points=[]
    for offset in range(1,(end-today).days+1):
        d=today+timedelta(days=offset)
        projected-=burn+upcoming.get(d,D0)
        points.append({'date':d.isoformat(),'projected_balance':float(projected.quantize(Decimal('0.01'))),'scheduled_expense':float(upcoming.get(d,D0))})
    final=points[-1]['projected_balance'] if points else float(projected)
    if save:
        db.execute(delete(CashFlowForecast).where(CashFlowForecast.user_id==user.user_id))
        for p in points:
            db.add(CashFlowForecast(user_id=user.user_id,forecast_date=date.fromisoformat(p['date']),scope='daily',projected_balance=Decimal(str(p['projected_balance'])),burn_rate=burn,is_provisional=provisional))
        db.add(CashFlowForecast(user_id=user.user_id,forecast_date=end,scope='month_end',projected_balance=Decimal(str(final)),burn_rate=burn,is_provisional=provisional))
    return {'today':today.isoformat(),'end_date':end.isoformat(),'daily_burn_rate':float(burn.quantize(Decimal('0.01'))),'projected_month_end':final,'is_provisional':provisional,'history_days':covered,'points':points,'method':'Budget-based provisional estimate' if provisional else 'Rolling 30-day average daily net burn + scheduled bills','assumptions':'Manually recorded transactions and explicitly scheduled future bills only. Estimates are not guaranteed.'}
