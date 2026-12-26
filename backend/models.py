"""SRS v3 entities. All balances and monetary values are fixed point."""
from datetime import datetime, date
from decimal import Decimal
from sqlalchemy import Column, Integer, String, DateTime, Date, Boolean, ForeignKey, Numeric, Index, UniqueConstraint, Text
from sqlalchemy.orm import relationship
from .db import Base

NOW = datetime.utcnow
MONEY = Numeric(14,2)

class User(Base):
    __tablename__='users'
    user_id=Column(Integer,primary_key=True)
    name=Column(String(120),nullable=False)
    email=Column(String(255),unique=True,nullable=False,index=True)
    password_hash=Column(String(320),nullable=False)
    role=Column(String(20),nullable=False,default='Student')
    income_type=Column(String(70),default='Allowance')
    primary_income_source=Column(String(120),default='Other')
    wallet_balance=Column(MONEY,nullable=False,default=Decimal('0.00'))
    created_at=Column(DateTime,default=NOW,nullable=False)
    reset_token_hash=Column(String(128),nullable=True)
    reset_expires=Column(DateTime,nullable=True)

class Category(Base):
    __tablename__='categories'
    category_id=Column(Integer,primary_key=True)
    name=Column(String(70),nullable=False)
    type=Column(String(22),nullable=False)
    is_system_default=Column(Boolean,default=False,nullable=False)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=True)
    __table_args__=(UniqueConstraint('name','type','user_id',name='uq_category_user_type'),)

class Budget(Base):
    __tablename__='budgets'
    budget_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    month=Column(String(7),nullable=False)
    planned_budget=Column(MONEY,default=0,nullable=False)
    liquidity_pool_target=Column(MONEY,default=0,nullable=False)
    liquidity_pool_min_threshold=Column(MONEY,default=0,nullable=False)
    updated_at=Column(DateTime,default=NOW,onupdate=NOW)
    __table_args__=(UniqueConstraint('user_id','month',name='uq_budget_month'),)

class BudgetCategoryAllocation(Base):
    __tablename__='budget_category_allocations'
    id=Column(Integer,primary_key=True)
    budget_id=Column(Integer,ForeignKey('budgets.budget_id',ondelete='CASCADE'),nullable=False)
    category_id=Column(Integer,ForeignKey('categories.category_id'),nullable=False)
    allocated_amount=Column(MONEY,nullable=False,default=0)
    __table_args__=(UniqueConstraint('budget_id','category_id',name='uq_budget_cat'),)

class Transaction(Base):
    __tablename__='transactions'
    transaction_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False)
    type=Column(String(12),nullable=False)
    amount=Column(MONEY,nullable=False)
    date=Column(Date,nullable=False,default=date.today)
    note=Column(String(500),default='')
    category_id=Column(Integer,ForeignKey('categories.category_id'),nullable=False)
    receipt_image_path=Column(String(250),nullable=True)
    challenge_id=Column(Integer,ForeignKey('challenges.challenge_id'),nullable=True)
    created_at=Column(DateTime,default=NOW)
    category=relationship('Category')
    __table_args__=(Index('ix_tx_user_date','user_id','date'),Index('ix_tx_user_category','user_id','category_id'))

class RecurringExpense(Base):
    __tablename__='recurring_expenses'
    recurring_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    category_id=Column(Integer,ForeignKey('categories.category_id'),nullable=False)
    amount=Column(MONEY,nullable=False)
    due_date=Column(Date,nullable=False)
    recurrence_pattern=Column(String(20),nullable=False,default='monthly')
    is_active=Column(Boolean,default=True,nullable=False)
    note=Column(String(180),default='')

class Allocation(Base):
    __tablename__='allocations'
    allocation_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    category_id=Column(Integer,ForeignKey('categories.category_id'),nullable=False)
    amount=Column(MONEY,nullable=False)
    date=Column(Date,default=date.today,nullable=False)
    is_recurring=Column(Boolean,default=False)
    platform_instrument=Column(String(130),nullable=True)
    note=Column(String(255),default='')
    category=relationship('Category')

class Challenge(Base):
    __tablename__='challenges'
    challenge_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    start_date=Column(Date,nullable=False)
    end_date=Column(Date,nullable=False)
    current_streak=Column(Integer,default=0)
    status=Column(String(15),default='active',nullable=False)
    restricted=relationship('ChallengeRestrictedCategory',cascade='all, delete-orphan')

class ChallengeRestrictedCategory(Base):
    __tablename__='challenge_restricted_categories'
    challenge_id=Column(Integer,ForeignKey('challenges.challenge_id',ondelete='CASCADE'),primary_key=True)
    category_id=Column(Integer,ForeignKey('categories.category_id'),primary_key=True)

class Milestone(Base):
    __tablename__='milestones'
    milestone_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    type=Column(String(20),nullable=False)
    threshold_value=Column(Integer,nullable=False)
    badge_name=Column(String(110),nullable=False)
    achieved_at=Column(DateTime,default=NOW,nullable=False)
    __table_args__=(UniqueConstraint('user_id','type','threshold_value',name='uq_milestone_award'),)

class CashFlowForecast(Base):
    __tablename__='cash_flow_forecasts'
    forecast_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    forecast_date=Column(Date,nullable=False)
    scope=Column(String(12),nullable=False)
    projected_balance=Column(MONEY,nullable=False)
    burn_rate=Column(MONEY,nullable=False)
    is_provisional=Column(Boolean,nullable=False)
    generated_at=Column(DateTime,default=NOW,nullable=False)
    __table_args__=(UniqueConstraint('user_id','forecast_date','scope',name='uq_forecast_point'),)

class ChatLog(Base):
    __tablename__='chat_logs'
    chat_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    session_id=Column(String(50),nullable=False,index=True)
    sender=Column(String(15),nullable=False)
    message_text=Column(Text,nullable=False)
    topic_flag=Column(String(30),default='finance')
    created_at=Column(DateTime,default=NOW,nullable=False)

class Notification(Base):
    __tablename__='notifications'
    notification_id=Column(Integer,primary_key=True)
    user_id=Column(Integer,ForeignKey('users.user_id'),nullable=False,index=True)
    message=Column(String(320),nullable=False)
    is_read=Column(Boolean,default=False)
    created_at=Column(DateTime,default=NOW)
