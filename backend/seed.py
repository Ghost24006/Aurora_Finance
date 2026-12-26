"""Idempotent demo data - run python -m backend.seed --demo. Do not use in production."""
import os,sys,random
from datetime import date,timedelta
from decimal import Decimal
from sqlalchemy import select
from .db import SessionLocal,Base,engine
from .models import User,Category,Budget,BudgetCategoryAllocation,Transaction,RecurringExpense,Allocation,Challenge,ChallengeRestrictedCategory,Milestone
from .security import hash_password

DEFAULTS={'income':['Salary','Allowance','Freelance','Stipend','Other Income'],
          'expense':['Food','Transport','Shopping','Bills','Rent','Entertainment','Health','Education','Subscriptions','Other Expense'],
          'charity':['Charity'],'donation':['Donation'],'investment':['Investment']}

def seed_categories(db):
    for kind,names in DEFAULTS.items():
        for name in names:
            if not db.scalar(select(Category).where(Category.name==name,Category.type==kind,Category.user_id==None)):
                db.add(Category(name=name,type=kind,is_system_default=True))
    db.commit()

def seed_demo(db):
    seed_categories(db)
    first=date.today().replace(day=1)
    user_specs=[('Alex Morgan','student@aurora.demo','Student','Allowance',Decimal('15000')),
                ('Jordan Lee','employee@aurora.demo','Employee','Salary',Decimal('65000'))]
    for name,email,role,income_type,monthly in user_specs:
        if db.scalar(select(User).where(User.email==email)):continue
        u=User(name=name,email=email,role=role,income_type=income_type,primary_income_source='Family Support' if role=='Student' else 'Full-time Job',password_hash=hash_password('Demo@12345'),wallet_balance=0)
        db.add(u);db.flush()
        budget=Budget(user_id=u.user_id,month=first.strftime('%Y-%m'),planned_budget=monthly*Decimal('0.62'),liquidity_pool_target=monthly*2,liquidity_pool_min_threshold=monthly*Decimal('0.25'))
        db.add(budget);db.flush()
        cats={c.name:c for c in db.scalars(select(Category)).all()}
        for name2,amt in [('Food',2500),('Transport',1600),('Shopping',1800),('Bills',900)]:
            db.add(BudgetCategoryAllocation(budget_id=budget.budget_id,category_id=cats[name2].category_id,allocated_amount=Decimal(amt)))
        # Use realistic previous-month records so first forecast is not provisional.
        for offset in range(37,-1,-1):
            d=date.today()-timedelta(days=offset)
            if d.day==1:
                db.add(Transaction(user_id=u.user_id,type='inflow',amount=monthly,date=d,category_id=cats[income_type].category_id,note=f'{income_type} received'))
                u.wallet_balance+=monthly
            if offset%2==0:
                category=['Food','Transport','Shopping','Bills','Entertainment'][offset%5]
                amount=Decimal(120+(offset*53)%450)
                db.add(Transaction(user_id=u.user_id,type='outflow',amount=amount,date=d,category_id=cats[category].category_id,note={'Food':'Cafe & groceries','Transport':'Daily commute','Shopping':'Essentials','Bills':'Utilities','Entertainment':'Weekend plans'}[category]))
                u.wallet_balance-=amount
        db.add(RecurringExpense(user_id=u.user_id,category_id=cats['Subscriptions'].category_id,amount=Decimal('299'),due_date=date.today()+timedelta(days=3),recurrence_pattern='monthly',note='Music subscription'))
        db.add(Allocation(user_id=u.user_id,category_id=cats['Donation'].category_id,amount=Decimal('300'),date=date.today()-timedelta(days=5),is_recurring=False,note='Community fundraiser'))
        u.wallet_balance-=Decimal('300')
        ch=Challenge(user_id=u.user_id,start_date=date.today()-timedelta(days=4),end_date=date.today()+timedelta(days=3),current_streak=5,status='active')
        db.add(ch);db.flush()
        db.add(ChallengeRestrictedCategory(challenge_id=ch.challenge_id,category_id=cats['Subscriptions'].category_id))
        db.add(Milestone(user_id=u.user_id,type='streak',threshold_value=3,badge_name='3-Day Discipline'))
        db.commit()
    print('Demo users: student@aurora.demo / Demo@12345 and employee@aurora.demo / Demo@12345')

if __name__=='__main__':
    if os.getenv('APP_ENV','development')=='production':sys.exit('Refusing demo seed in production.')
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if '--demo' in sys.argv:seed_demo(db)
        else:seed_categories(db);print('System categories seeded. Use --demo for sample data.')
