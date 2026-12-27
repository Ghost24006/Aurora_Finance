"""Calendar, recurring plans, allocation impact and gamification."""
from datetime import date, timedelta
from calendar import monthrange
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from .db import get_db
from .models import (
    User, Category, Transaction, RecurringExpense, Allocation,
    Challenge, ChallengeRestrictedCategory, Milestone,
)
from .utils import require_user, money, day, valid_category
from .forecast import calculate_forecast, occurrence_dates
from .ledger import check_challenges

router = APIRouter(prefix='/api/v1', tags=['Planning'])


def recurring_json(r, db):
    c = db.get(Category, r.category_id)
    return {
        'recurring_id': r.recurring_id,
        'category_id': r.category_id,
        'category': c.name if c else '',
        'amount': float(r.amount),
        'due_date': r.due_date.isoformat(),
        'recurrence_pattern': r.recurrence_pattern,
        'is_active': r.is_active,
        'note': r.note,
    }


@router.get('/recurring-expenses')
def recurring_list(u: User = Depends(require_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(RecurringExpense).where(RecurringExpense.user_id == u.user_id).order_by(RecurringExpense.due_date)
    ).all()
    return [recurring_json(v, db) for v in rows]


def recurring_apply(data, r, u, db):
    valid_category(db, u, int(data.get('category_id', r.category_id or 0)), ('expense',))
    r.category_id = int(data['category_id']) if 'category_id' in data else r.category_id
    r.amount = money(data.get('amount', r.amount))
    r.due_date = day(data.get('due_date'), r.due_date)
    r.recurrence_pattern = data.get('recurrence_pattern', r.recurrence_pattern or 'monthly')
    if r.recurrence_pattern not in ('once', 'weekly', 'monthly', 'quarterly', 'yearly'):
        raise HTTPException(422, 'Unsupported recurrence pattern.')
    r.is_active = bool(data.get('is_active', r.is_active if r.is_active is not None else True))
    r.note = str(data.get('note', r.note or ''))[:180]


@router.post('/recurring-expenses')
def recurring_create(data: dict, u: User = Depends(require_user), db: Session = Depends(get_db)):
    r = RecurringExpense(user_id=u.user_id, is_active=True)
    recurring_apply(data, r, u, db)
    db.add(r)
    db.flush()
    calculate_forecast(db, u)
    db.commit()
    return recurring_json(r, db)


@router.put('/recurring-expenses/{rid}')
def recurring_edit(rid: int, data: dict, u: User = Depends(require_user), db: Session = Depends(get_db)):
    r = db.get(RecurringExpense, rid)
    if not r or r.user_id != u.user_id:
        raise HTTPException(404, 'Recurring expense not found.')
    recurring_apply(data, r, u, db)
    db.flush()
    calculate_forecast(db, u)
    db.commit()
    return recurring_json(r, db)


@router.delete('/recurring-expenses/{rid}')
def recurring_delete(rid: int, u: User = Depends(require_user), db: Session = Depends(get_db)):
    r = db.get(RecurringExpense, rid)
    if not r or r.user_id != u.user_id:
        raise HTTPException(404, 'Recurring expense not found.')
    r.is_active = False
    db.flush()
    calculate_forecast(db, u)
    db.commit()
    return {'ok': True}


@router.get('/forecasts')
def forecasts(u: User = Depends(require_user), db: Session = Depends(get_db)):
    return calculate_forecast(db, u, save=False)


@router.post('/forecasts/regenerate')
def refresh_forecast(u: User = Depends(require_user), db: Session = Depends(get_db)):
    f = calculate_forecast(db, u)
    db.commit()
    return f


@router.get('/calendar')
def calendar(month: str | None = None, u: User = Depends(require_user), db: Session = Depends(get_db)):
    if not month:
        month = date.today().strftime('%Y-%m')
    try:
        first = date.fromisoformat(month + '-01')
    except ValueError:
        raise HTTPException(422, 'Use YYYY-MM month.')
    last = date(first.year, first.month, monthrange(first.year, first.month)[1])
    tx = db.scalars(
        select(Transaction).where(Transaction.user_id == u.user_id, Transaction.date >= first, Transaction.date <= last)
    ).all()
    schedule = db.scalars(
        select(RecurringExpense).where(RecurringExpense.user_id == u.user_id, RecurringExpense.is_active == True)
    ).all()
    cats_cache = {c.category_id: c.name for c in db.scalars(select(Category)).all()}
    entries = {}

    def ensure_day(k: str):
        return entries.setdefault(k, {'date': k, 'inflow': 0.0, 'outflow': 0.0, 'scheduled': 0.0, 'count': 0, 'items': []})

    for t in tx:
        key = t.date.isoformat()
        bucket = ensure_day(key)
        amt = float(t.amount)
        bucket[t.type] += amt
        bucket['count'] += 1
        cat_name = t.category.name if t.category else cats_cache.get(t.category_id, '')
        bucket['items'].append({
            'id': t.transaction_id,
            'kind': t.type,
            'title': t.note or cat_name,
            'category': cat_name,
            'amount': amt,
        })

    for r in schedule:
        cat_name = cats_cache.get(r.category_id, 'Scheduled bill')
        for d in occurrence_dates(r, first, last):
            key = d.isoformat()
            bucket = ensure_day(key)
            amt = float(r.amount)
            bucket['scheduled'] += amt
            bucket['items'].append({
                'id': r.recurring_id,
                'kind': 'scheduled',
                'title': r.note or cat_name,
                'category': cat_name,
                'amount': amt,
                'pattern': r.recurrence_pattern,
            })

    return {
        'month': month,
        'days': sorted(entries.values(), key=lambda x: x['date']),
        'forecast': calculate_forecast(db, u, save=False) if month == date.today().strftime('%Y-%m') else None,
    }


@router.get('/allocations')
def allocation_list(u: User = Depends(require_user), db: Session = Depends(get_db)):
    items = db.scalars(
        select(Allocation)
        .where(Allocation.user_id == u.user_id)
        .order_by(Allocation.date.desc(), Allocation.allocation_id.desc())
    ).all()
    return [
        {
            'allocation_id': v.allocation_id,
            'type': v.category.type,
            'amount': float(v.amount),
            'date': v.date.isoformat(),
            'is_recurring': v.is_recurring,
            'platform_instrument': v.platform_instrument,
            'note': v.note,
        }
        for v in items
    ]


@router.get('/allocations/summary')
def allocation_summary(u: User = Depends(require_user), db: Session = Depends(get_db)):
    items = allocation_list(u, db)
    return {
        'totals': {kind: round(sum(v['amount'] for v in items if v['type'] == kind), 2) for kind in ('charity', 'donation', 'investment')},
        'count': len(items),
    }


@router.post('/allocations')
def allocation_add(data: dict, u: User = Depends(require_user), db: Session = Depends(get_db)):
    kind = data.get('type')
    amt = money(data.get('amount'))
    if kind not in ('charity', 'donation', 'investment'):
        raise HTTPException(422, 'Choose charity, donation or investment.')
    cat = db.scalar(select(Category).where(Category.type == kind, Category.is_system_default == True))
    if not cat:
        raise HTTPException(500, 'Required allocation category not seeded.')
    # Atomic conditional debit prevents simultaneous over-allocation in MySQL.
    result = db.execute(
        update(User)
        .where(User.user_id == u.user_id, User.wallet_balance >= amt)
        .values(wallet_balance=User.wallet_balance - amt)
    )
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(409, 'Allocation exceeds your available wallet balance.')
    a = Allocation(
        user_id=u.user_id,
        category_id=cat.category_id,
        amount=amt,
        date=day(data.get('date')),
        is_recurring=kind == 'charity' and bool(data.get('is_recurring', True)),
        platform_instrument=str(data.get('platform_instrument', ''))[:130] if kind == 'investment' else None,
        note=str(data.get('note', ''))[:255],
    )
    db.add(a)
    db.flush()
    db.refresh(u)
    calculate_forecast(db, u)
    db.commit()
    return {'allocation_id': a.allocation_id, 'wallet_balance': float(u.wallet_balance), 'type': kind, 'amount': float(amt)}


@router.delete('/allocations/{allocation_id}')
def allocation_delete(allocation_id: int, u: User = Depends(require_user), db: Session = Depends(get_db)):
    a = db.get(Allocation, allocation_id)
    if not a or a.user_id != u.user_id:
        raise HTTPException(404, 'Allocation not found.')
    db.execute(
        update(User).where(User.user_id == u.user_id).values(wallet_balance=User.wallet_balance + a.amount)
    )
    db.delete(a)
    db.flush()
    db.refresh(u)
    calculate_forecast(db, u)
    db.commit()
    return {'ok': True, 'wallet_balance': float(u.wallet_balance)}


@router.get('/challenges')
def challenges(u: User = Depends(require_user), db: Session = Depends(get_db)):
    check_challenges(db, u, None)
    db.commit()
    ch = db.scalars(
        select(Challenge).where(Challenge.user_id == u.user_id).order_by(Challenge.start_date.desc(), Challenge.challenge_id.desc())
    ).all()
    cat_map = {c.category_id: c.name for c in db.scalars(select(Category)).all()}
    return [
        {
            'challenge_id': v.challenge_id,
            'start_date': v.start_date.isoformat(),
            'end_date': v.end_date.isoformat(),
            'current_streak': v.current_streak,
            'status': v.status,
            'category_ids': [r.category_id for r in v.restricted],
            'restricted_categories': [
                {'category_id': r.category_id, 'name': cat_map.get(r.category_id, 'Category')}
                for r in v.restricted
            ],
            'duration': (v.end_date - v.start_date).days + 1,
        }
        for v in ch
    ]


@router.post('/challenges')
def challenge_create(data: dict, u: User = Depends(require_user), db: Session = Depends(get_db)):
    start = day(data.get('start_date'))
    duration = int(data.get('duration', 7))
    if not 1 <= duration <= 365:
        raise HTTPException(422, 'Duration must be from 1 to 365 days.')
    ids = list(dict.fromkeys(int(x) for x in data.get('category_ids', [])))
    if not ids:
        raise HTTPException(422, 'Choose at least one spending category.')
    if db.scalar(select(Challenge).where(Challenge.user_id == u.user_id, Challenge.status == 'active')):
        raise HTTPException(409, 'Complete or end your current challenge before starting another.')
    for cid in ids:
        valid_category(db, u, cid, ('expense',))
    c = Challenge(
        user_id=u.user_id,
        start_date=start,
        end_date=start + timedelta(days=duration - 1),
        status='active',
        current_streak=0,
    )
    db.add(c)
    db.flush()
    for cid in ids:
        db.add(ChallengeRestrictedCategory(challenge_id=c.challenge_id, category_id=cid))
    db.flush()
    check_challenges(db, u, None)
    db.commit()
    return {'challenge_id': c.challenge_id, 'status': c.status, 'end_date': c.end_date.isoformat()}


@router.post('/challenges/{challenge_id}/end')
def challenge_end(challenge_id: int, u: User = Depends(require_user), db: Session = Depends(get_db)):
    c = db.get(Challenge, challenge_id)
    if not c or c.user_id != u.user_id:
        raise HTTPException(404, 'Challenge not found.')
    if c.status != 'active':
        raise HTTPException(409, 'Only active challenges can be ended.')
    c.status = 'ended'
    db.commit()
    return {'ok': True, 'challenge_id': c.challenge_id, 'status': c.status}


@router.get('/challenges/{challenge_id}/progress')
def challenge_progress(challenge_id: int, u: User = Depends(require_user), db: Session = Depends(get_db)):
    c = db.get(Challenge, challenge_id)
    if not c or c.user_id != u.user_id:
        raise HTTPException(404, 'Challenge not found.')
    return {'challenge_id': c.challenge_id, 'status': c.status, 'streak': c.current_streak, 'end_date': c.end_date.isoformat()}


@router.get('/milestones')
def milestones(u: User = Depends(require_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Milestone).where(Milestone.user_id == u.user_id).order_by(Milestone.achieved_at.desc())
    ).all()
    return [
        {
            'id': m.milestone_id,
            'type': m.type,
            'badge_name': m.badge_name,
            'threshold': m.threshold_value,
            'achieved_at': m.achieved_at.isoformat(),
        }
        for m in rows
    ]
