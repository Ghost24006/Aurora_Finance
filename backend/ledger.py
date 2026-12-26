"""Financial ledger, budgets, category lifecycle and overview endpoints."""
import io, secrets
from pathlib import Path
from datetime import date, timedelta
from decimal import Decimal
from fastapi import APIRouter,Depends,HTTPException,UploadFile,File,Query
from fastapi.responses import FileResponse
from sqlalchemy import select,func,update,or_
from sqlalchemy.orm import Session
from PIL import Image,UnidentifiedImageError
from .db import get_db
from .models import User,Category,Transaction,Budget,BudgetCategoryAllocation,RecurringExpense,Allocation,Notification,ChallengeRestrictedCategory
from .utils import require_user,user_json,valid_category,money,day,tx_json,notify,D0
from .forecast import calculate_forecast
from .config import UPLOAD_DIR

router=APIRouter(prefix='/api/v1',tags=['Finance'])

@router.get('/profile')
def profile(u:User=Depends(require_user)):return user_json(u)

@router.put('/profile')
def edit_profile(data:dict,u:User=Depends(require_user),db:Session=Depends(get_db)):
    for field,maxlen in [('name',120),('income_type',70),('primary_income_source',120)]:
        if field in data:
            value=str(data[field]).strip()[:maxlen]
            if not value:raise HTTPException(422,f'{field} cannot be empty.')
            setattr(u,field,value)
    if 'role' in data:
        if data['role'] not in ('Student','Employee'):raise HTTPException(422,'Choose Student or Employee.')
        u.role=data['role']
    db.commit();return user_json(u)

@router.get('/categories')
def list_categories(u:User=Depends(require_user),db:Session=Depends(get_db)):
    return [{'category_id':c.category_id,'name':c.name,'type':c.type,'is_system_default':c.is_system_default} for c in db.scalars(select(Category).where(or_(Category.user_id==None,Category.user_id==u.user_id)).order_by(Category.type,Category.name))]

@router.post('/categories')
def add_category(data:dict,u:User=Depends(require_user),db:Session=Depends(get_db)):
    name=str(data.get('name','')).strip()[:70];ctype=data.get('type')
    if not name or ctype not in ('income','expense','charity','donation','investment'):raise HTTPException(422,'Provide a category name and valid type.')
    if db.scalar(select(Category).where(Category.name==name,Category.type==ctype,or_(Category.user_id==None,Category.user_id==u.user_id))):raise HTTPException(409,'Category already exists.')
    c=Category(name=name,type=ctype,user_id=u.user_id,is_system_default=False);db.add(c);db.commit()
    return {'category_id':c.category_id,'name':c.name,'type':c.type}

@router.delete('/categories/{category_id}')
def remove_category(category_id:int,u:User=Depends(require_user),db:Session=Depends(get_db)):
    c=db.get(Category,category_id)
    if not c or c.user_id!=u.user_id or c.is_system_default:raise HTTPException(404,'Custom category not found.')
    for model in (Transaction,RecurringExpense,Allocation,BudgetCategoryAllocation,ChallengeRestrictedCategory):
        if db.scalar(select(model).where(model.category_id==category_id).limit(1)):
            raise HTTPException(409,'Cannot delete a category used by financial records.')
    db.delete(c);db.commit();return {'ok':True}

@router.get('/transactions')
def list_transactions(page:int=Query(1,ge=1),page_size:int=Query(30,ge=1,le=100),type:str|None=None,category_id:int|None=None,start:str|None=None,end:str|None=None,search:str|None=None,u:User=Depends(require_user),db:Session=Depends(get_db)):
    q=select(Transaction).where(Transaction.user_id==u.user_id)
    if type in ('inflow','outflow'):q=q.where(Transaction.type==type)
    if category_id:q=q.where(Transaction.category_id==category_id)
    if start:q=q.where(Transaction.date>=day(start))
    if end:q=q.where(Transaction.date<=day(end))
    if search:q=q.where(Transaction.note.ilike(f'%{search[:70]}%'))
    total=db.scalar(select(func.count()).select_from(q.subquery())) or 0
    items=db.scalars(q.order_by(Transaction.date.desc(),Transaction.transaction_id.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {'items':[tx_json(t) for t in items],'total':total,'page':page,'page_size':page_size}

def tx_delta(t_type,amt):return amt if t_type=='inflow' else -amt

def check_challenges(db,u,changed_tx):
    from .models import Challenge,ChallengeRestrictedCategory,Milestone
    today=date.today()
    challenges=db.scalars(select(Challenge).where(Challenge.user_id==u.user_id)).all()
    for ch in challenges:
        forbidden_ids=db.scalars(select(ChallengeRestrictedCategory.category_id).where(ChallengeRestrictedCategory.challenge_id==ch.challenge_id)).all()
        violating=db.scalars(select(Transaction).where(Transaction.user_id==u.user_id,Transaction.date>=ch.start_date,Transaction.date<=ch.end_date,Transaction.type=='outflow',Transaction.category_id.in_(forbidden_ids))).all() if forbidden_ids else []
        for t in violating:t.challenge_id=ch.challenge_id
        ch.status='failed' if violating else ('completed' if today>ch.end_date else 'active')
        ch.current_streak=0 if violating else max(0,(min(today,ch.end_date)-ch.start_date).days+1)
        if not violating:
            for n in (3,7,14,30):
                if ch.current_streak>=n:
                    existing=db.scalar(select(Milestone).where(Milestone.user_id==u.user_id,Milestone.type=='streak',Milestone.threshold_value==n))
                    if not existing:
                        db.add(Milestone(user_id=u.user_id,type='streak',threshold_value=n,badge_name=f'{n}-Day Discipline'))
                        notify(db,u.user_id,f'Achievement unlocked: {n}-Day Discipline!')
    if changed_tx:
        for ch in challenges:
            if any(t.transaction_id==changed_tx.transaction_id for t in (db.scalars(select(Transaction).where(Transaction.challenge_id==ch.challenge_id)).all())):
                if ch.status=='failed':notify(db,u.user_id,'Your No-Spend Challenge was broken by a restricted purchase.')
                break

@router.post('/transactions')
def add_tx(data:dict,u:User=Depends(require_user),db:Session=Depends(get_db)):
    kind=data.get('type'); amt=money(data.get('amount'))
    if kind not in ('inflow','outflow'):raise HTTPException(422,'Choose income or expense.')
    c=valid_category(db,u,int(data.get('category_id',0)),('income',) if kind=='inflow' else ('expense',))
    t=Transaction(user_id=u.user_id,type=kind,amount=amt,date=day(data.get('date')),category_id=c.category_id,note=str(data.get('note',''))[:500])
    db.add(t)
    db.execute(update(User).where(User.user_id==u.user_id).values(wallet_balance=User.wallet_balance+tx_delta(kind,amt)))
    db.flush();check_challenges(db,u,t)
    db.refresh(u);forecast=calculate_forecast(db,u)
    db.commit();db.refresh(t)
    return {'transaction':tx_json(t),'wallet_balance':float(u.wallet_balance),'forecast':forecast['projected_month_end']}

@router.get('/transactions/{transaction_id}')
def get_tx(transaction_id:int,u:User=Depends(require_user),db:Session=Depends(get_db)):
    t=db.get(Transaction,transaction_id)
    if not t or t.user_id!=u.user_id:raise HTTPException(404,'Transaction not found.')
    return tx_json(t)

@router.put('/transactions/{transaction_id}')
def edit_tx(transaction_id:int,data:dict,u:User=Depends(require_user),db:Session=Depends(get_db)):
    t=db.get(Transaction,transaction_id)
    if not t or t.user_id!=u.user_id:raise HTTPException(404,'Transaction not found.')
    old=tx_delta(t.type,t.amount)
    kind=data.get('type',t.type);amt=money(data.get('amount',t.amount))
    if kind not in ('inflow','outflow'):raise HTTPException(422,'Choose income or expense.')
    cat=int(data.get('category_id',t.category_id))
    valid_category(db,u,cat,('income',) if kind=='inflow' else ('expense',))
    t.type=kind;t.amount=amt;t.date=day(data.get('date'),t.date);t.category_id=cat;t.note=str(data.get('note',t.note or ''))[:500];t.challenge_id=None
    db.execute(update(User).where(User.user_id==u.user_id).values(wallet_balance=User.wallet_balance+tx_delta(kind,amt)-old))
    db.flush();check_challenges(db,u,t);db.refresh(u);calculate_forecast(db,u);db.commit();db.refresh(t)
    return {'transaction':tx_json(t),'wallet_balance':float(u.wallet_balance)}

@router.delete('/transactions/{transaction_id}')
def delete_tx(transaction_id:int,u:User=Depends(require_user),db:Session=Depends(get_db)):
    t=db.get(Transaction,transaction_id)
    if not t or t.user_id!=u.user_id:raise HTTPException(404,'Transaction not found.')
    receipt=t.receipt_image_path
    db.execute(update(User).where(User.user_id==u.user_id).values(wallet_balance=User.wallet_balance-tx_delta(t.type,t.amount)))
    db.delete(t);db.flush();check_challenges(db,u,None);db.refresh(u);calculate_forecast(db,u);db.commit()
    if receipt:(UPLOAD_DIR/receipt).unlink(missing_ok=True)
    return {'ok':True,'wallet_balance':float(u.wallet_balance)}

@router.post('/transactions/{transaction_id}/receipt')
async def receipt_upload(transaction_id:int,file:UploadFile=File(...),u:User=Depends(require_user),db:Session=Depends(get_db)):
    t=db.get(Transaction,transaction_id)
    if not t or t.user_id!=u.user_id:raise HTTPException(404,'Transaction not found.')
    body=await file.read(5*1024*1024+1)
    if len(body)>5*1024*1024 or not body:raise HTTPException(413,'Receipt must be under 5 MB.')
    try:
        im=Image.open(io.BytesIO(body));im.verify()
        fmt=im.format
        if fmt not in ('PNG','JPEG','WEBP'):raise ValueError('unsupported image')
    except (UnidentifiedImageError,ValueError,OSError):raise HTTPException(422,'Use a valid PNG, JPG, or WebP receipt.')
    UPLOAD_DIR.mkdir(parents=True,exist_ok=True)
    extension={'PNG':'.png','JPEG':'.jpg','WEBP':'.webp'}[fmt]
    name=secrets.token_hex(22)+extension
    (UPLOAD_DIR/name).write_bytes(body)
    old=t.receipt_image_path;t.receipt_image_path=name;db.commit()
    if old:(UPLOAD_DIR/old).unlink(missing_ok=True)
    return {'ok':True,'receipt':True}

@router.get('/transactions/{transaction_id}/receipt')
def receipt_view(transaction_id:int,u:User=Depends(require_user),db:Session=Depends(get_db)):
    t=db.get(Transaction,transaction_id)
    if not t or t.user_id!=u.user_id or not t.receipt_image_path:raise HTTPException(404,'Receipt not found.')
    path=UPLOAD_DIR/Path(t.receipt_image_path).name
    if not path.is_file():raise HTTPException(404,'Receipt file missing.')
    return FileResponse(path,media_type={'.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'}[path.suffix],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})

@router.get('/budgets')
def get_budgets(month:str|None=None,u:User=Depends(require_user),db:Session=Depends(get_db)):
    month=month or date.today().strftime('%Y-%m')
    b=db.scalar(select(Budget).where(Budget.user_id==u.user_id,Budget.month==month))
    allocated=db.scalars(select(BudgetCategoryAllocation).where(BudgetCategoryAllocation.budget_id==b.budget_id)).all() if b else []
    return {'budget_id':b.budget_id if b else None,'month':month,'planned_budget':float(b.planned_budget) if b else 0,'liquidity_pool_target':float(b.liquidity_pool_target) if b else 0,'liquidity_pool_min_threshold':float(b.liquidity_pool_min_threshold) if b else 0,'allocations':[{'category_id':v.category_id,'allocated_amount':float(v.allocated_amount)} for v in allocated]}

@router.put('/budgets')
def save_budget(data:dict,u:User=Depends(require_user),db:Session=Depends(get_db)):
    month=str(data.get('month') or date.today().strftime('%Y-%m'))
    try:date.fromisoformat(month+'-01')
    except ValueError:raise HTTPException(422,'Month must use YYYY-MM.')
    b=db.scalar(select(Budget).where(Budget.user_id==u.user_id,Budget.month==month))
    if not b:b=Budget(user_id=u.user_id,month=month);db.add(b)
    b.planned_budget=money(data.get('planned_budget',0),True)
    b.liquidity_pool_target=money(data.get('liquidity_pool_target',0),True)
    b.liquidity_pool_min_threshold=money(data.get('liquidity_pool_min_threshold',0),True)
    if b.liquidity_pool_min_threshold>b.liquidity_pool_target and b.liquidity_pool_target>0:raise HTTPException(422,'Minimum threshold cannot exceed target.')
    db.flush()
    if 'allocations' in data:
        for row in list(data['allocations']):
            cat=valid_category(db,u,int(row.get('category_id',0)),('expense',))
            amt=money(row.get('allocated_amount'),True)
            a=db.scalar(select(BudgetCategoryAllocation).where(BudgetCategoryAllocation.budget_id==b.budget_id,BudgetCategoryAllocation.category_id==cat.category_id))
            if not a: a=BudgetCategoryAllocation(budget_id=b.budget_id,category_id=cat.category_id);db.add(a)
            a.allocated_amount=amt
    db.flush();calculate_forecast(db,u);db.commit()
    return get_budgets(month,u,db)

@router.get('/dashboard/summary')
def summary(u:User=Depends(require_user),db:Session=Depends(get_db)):
    today=date.today();month=today.strftime('%Y-%m');start=today.replace(day=1)
    tx=db.scalars(select(Transaction).where(Transaction.user_id==u.user_id,Transaction.date>=start,Transaction.date<=today)).all()
    income=sum((t.amount for t in tx if t.type=='inflow'),D0)
    expense=sum((t.amount for t in tx if t.type=='outflow'),D0)
    categories={}
    for t in tx:
        if t.type=='outflow':categories[t.category.name]=categories.get(t.category.name,D0)+t.amount
    b=get_budgets(month,u,db)
    warning=b['liquidity_pool_min_threshold']>0 and float(u.wallet_balance or 0)<b['liquidity_pool_min_threshold']
    upcoming=db.scalars(select(RecurringExpense).where(RecurringExpense.user_id==u.user_id,RecurringExpense.is_active==True)).all()
    forecasts=calculate_forecast(db,u,save=False)
    return {'user':user_json(u),'month':month,'income':float(income),'expenses':float(expense),'balance':float(u.wallet_balance),'budget':b,'low_liquidity':warning,'category_spending':[{'name':k,'amount':float(v)} for k,v in sorted(categories.items(),key=lambda x:-x[1])],'recent':[tx_json(t) for t in sorted(tx,key=lambda v:(v.date,v.transaction_id),reverse=True)[:5]],'forecast':forecasts,'recurring_count':len(upcoming)}

@router.get('/notifications')
def notifications(u:User=Depends(require_user),db:Session=Depends(get_db)):
    ns=db.scalars(select(Notification).where(Notification.user_id==u.user_id).order_by(Notification.created_at.desc()).limit(30)).all()
    return [{'id':n.notification_id,'message':n.message,'is_read':n.is_read,'created_at':n.created_at.isoformat()} for n in ns]

@router.post('/notifications/read')
def mark_notifications(u:User=Depends(require_user),db:Session=Depends(get_db)):
    for n in db.scalars(select(Notification).where(Notification.user_id==u.user_id,Notification.is_read==False)):n.is_read=True
    db.commit();return {'ok':True}
