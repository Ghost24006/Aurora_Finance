"""Validation, user-specific serialization and financial helpers."""
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from fastapi import HTTPException, Request, Depends
from sqlalchemy.orm import Session
from .db import get_db
from .models import User, Category, Transaction, Notification

D0=Decimal('0.00')
def money(value, allow_zero=False):
    try:
        amt=Decimal(str(value)).quantize(Decimal('0.01'))
        if not amt.is_finite() or (amt < 0 if allow_zero else amt <= 0) or amt > Decimal('999999999999.99'):
            raise ValueError()
        return amt
    except (InvalidOperation,ValueError,TypeError):
        raise HTTPException(422,'Enter a valid positive amount (maximum two decimal places).')

def day(value, default=None):
    if not value: return default or date.today()
    try: return date.fromisoformat(str(value))
    except (ValueError,TypeError): raise HTTPException(422,'Date must use YYYY-MM-DD.')

def require_user(request: Request, db: Session=Depends(get_db)):
    uid=request.session.get('uid')
    if not uid: raise HTTPException(401,'Please sign in to continue.')
    u=db.get(User,uid)
    if not u: raise HTTPException(401,'Your session has expired.')
    return u

def valid_category(db, user, cat_id, expected=None):
    c=db.get(Category,cat_id)
    if not c or c.user_id not in (None,user.user_id): raise HTTPException(422,'Select a valid category.')
    if expected and c.type not in expected: raise HTTPException(422,'Category type does not match this entry.')
    return c

def user_json(u):
    return {'user_id':u.user_id,'name':u.name,'email':u.email,'role':u.role,'income_type':u.income_type,'primary_income_source':u.primary_income_source,'wallet_balance':float(u.wallet_balance or 0)}

def tx_json(t):
    return {'transaction_id':t.transaction_id,'type':t.type,'amount':float(t.amount),'date':t.date.isoformat(),'note':t.note or '', 'category_id':t.category_id,'category':t.category.name if t.category else '', 'receipt':bool(t.receipt_image_path),'challenge_id':t.challenge_id}

def notify(db, user_id, message):
    db.add(Notification(user_id=user_id,message=message[:320]))
