from datetime import datetime,timedelta
import secrets,hashlib,os
from fastapi import APIRouter,Depends,HTTPException,Request
from sqlalchemy import select
from sqlalchemy.orm import Session
from .db import get_db
from .models import User
from .utils import require_user,user_json
from .security import hash_password,check_password,token
from .config import APP_ENV

router=APIRouter(prefix='/api/v1/auth',tags=['Authentication'])

@router.get('/csrf')
def csrf(request:Request):return {'csrf_token':token(request)}

@router.post('/register')
def register(data:dict,request:Request,db:Session=Depends(get_db)):
    email=str(data.get('email','')).strip().lower()
    name=str(data.get('name','')).strip()
    password=str(data.get('password',''))
    role=data.get('role','Student')
    if not name or len(name)>120 or '@' not in email or len(email)>255 or len(password)<8 or role not in ('Student','Employee'):
        raise HTTPException(422,'Provide a name, valid email, 8+ character password and persona.')
    if db.scalar(select(User).where(User.email==email)):
        raise HTTPException(409,'This email is already registered.')
    u=User(name=name,email=email,password_hash=hash_password(password),role=role,
        income_type=str(data.get('income_type','Allowance'))[:70],primary_income_source=str(data.get('primary_income_source','Other'))[:120])
    db.add(u);db.commit();db.refresh(u)
    request.session.clear();request.session['uid']=u.user_id;token(request)
    return {'user':user_json(u),'csrf_token':request.session['csrf']}

@router.post('/login')
def login(data:dict,request:Request,db:Session=Depends(get_db)):
    email=str(data.get('email','')).strip().lower()
    u=db.scalar(select(User).where(User.email==email))
    if not u or not check_password(str(data.get('password','')),u.password_hash):
        raise HTTPException(401,'Email or password is incorrect.')
    request.session.clear();request.session['uid']=u.user_id;token(request)
    return {'user':user_json(u),'csrf_token':request.session['csrf']}

@router.post('/logout')
def logout(request:Request):
    request.session.clear();return {'ok':True}

@router.get('/me')
def me(request:Request,db:Session=Depends(get_db)):
    u=require_user(request,db)
    return {'user':user_json(u),'csrf_token':token(request)}

@router.post('/forgot-password')
def forgot(data:dict,db:Session=Depends(get_db)):
    u=db.scalar(select(User).where(User.email==str(data.get('email','')).strip().lower()))
    if u:
        raw=secrets.token_urlsafe(32)
        u.reset_token_hash=hashlib.sha256(raw.encode()).hexdigest()
        u.reset_expires=datetime.utcnow()+timedelta(minutes=20)
        db.commit()
        if APP_ENV=='development':print(f'LOCAL PASSWORD RESET for {u.email}: http://localhost:8000/?reset={raw}',flush=True)
    return {'message':'If this account exists, reset instructions have been requested. In local development check the backend terminal.'}

@router.post('/reset-password')
def reset(data:dict,db:Session=Depends(get_db)):
    raw=str(data.get('token','')); password=str(data.get('password',''))
    if len(password)<8:raise HTTPException(422,'Password must contain at least 8 characters.')
    hashed=hashlib.sha256(raw.encode()).hexdigest()
    u=db.scalar(select(User).where(User.reset_token_hash==hashed,User.reset_expires>=datetime.utcnow()))
    if not u:raise HTTPException(400,'Reset link is invalid or expired.')
    u.password_hash=hash_password(password);u.reset_token_hash=None;u.reset_expires=None;db.commit()
    return {'message':'Password updated. You can now sign in.'}
