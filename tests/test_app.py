from datetime import date,timedelta
from io import BytesIO
from PIL import Image

PREFIX='/api/v1'
def cats(c,kind):return [v for v in c.get(PREFIX+'/categories').json() if v['type']==kind][0]['category_id']
def tx(c,h,kind,amt,category=None,date_value=None):
    c_id=category or cats(c,'income' if kind=='inflow' else 'expense')
    return c.post(PREFIX+'/transactions',headers=h,json={'type':kind,'amount':amt,'date':date_value or str(date.today()),'category_id':c_id,'note':'Lab test'})
def balance(c):return c.get(PREFIX+'/dashboard/summary').json()['balance']

def test_csrf_auth_and_registration(client,register):
    assert client.get(PREFIX+'/dashboard/summary').status_code==401
    assert client.post(PREFIX+'/auth/register',json={'email':'a@b.com'}).status_code==403
    h=register()
    assert client.get(PREFIX+'/auth/me').json()['user']['role']=='Student'
    assert client.get(PREFIX+'/dashboard/summary').status_code==200
    assert client.post(PREFIX+'/auth/logout',headers=h).status_code==200
    assert client.get(PREFIX+'/dashboard/summary').status_code==401

def test_duplicate_email_and_login(client,register):
    h=register()
    assert client.post(PREFIX+'/auth/register',headers=h,json={'name':'Repeat','email':'person@example.com','password':'12345678','role':'Student'}).status_code==409
    assert client.post(PREFIX+'/auth/login',headers=h,json={'email':'person@example.com','password':'badpass'}).status_code==401
    assert client.post(PREFIX+'/auth/login',headers=h,json={'email':'person@example.com','password':'secret12345'}).status_code==200

def test_ledger_delta_edit_delete(client,register):
    h=register()
    x=tx(client,h,'inflow','3000.00');assert x.status_code==200,x.text
    assert balance(client)==3000
    y=tx(client,h,'outflow','275.50');assert y.status_code==200,y.text
    assert balance(client)==2724.5
    tid=y.json()['transaction']['transaction_id']
    changed=client.put(f'{PREFIX}/transactions/{tid}',headers=h,json={'type':'inflow','amount':'100','category_id':cats(client,'income')})
    assert changed.status_code==200,changed.text
    assert balance(client)==3100
    assert client.delete(f'{PREFIX}/transactions/{tid}',headers=h).status_code==200
    assert balance(client)==3000
    assert tx(client,h,'outflow','-90').status_code==422

def test_budget_coldstart_and_recurring(client,register):
    h=register()
    f=client.get(PREFIX+'/forecasts').json()
    assert f['is_provisional'] is True
    category=cats(client,'expense')
    b=client.put(PREFIX+'/budgets',headers=h,json={'month':str(date.today())[:7],'planned_budget':'6000','liquidity_pool_target':'10000','liquidity_pool_min_threshold':'700','allocations':[{'category_id':category,'allocated_amount':'1500'}]})
    assert b.status_code==200,b.text
    assert b.json()['allocations'][0]['allocated_amount']==1500
    x=client.post(PREFIX+'/recurring-expenses',headers=h,json={'category_id':category,'amount':'499.00','due_date':str(date.today()+timedelta(days=2)),'recurrence_pattern':'monthly'})
    assert x.status_code==200,x.text
    assert len(client.get(PREFIX+'/forecasts').json()['points'])>=0
    assert client.get(PREFIX+'/calendar').status_code==200
    assert client.put(PREFIX+'/recurring-expenses/'+str(x.json()['recurring_id']),headers=h,json={'is_active':False}).status_code==200

def test_allocation_and_validation(client,register):
    h=register();tx(client,h,'inflow','2000')
    x=client.post(PREFIX+'/allocations',headers=h,json={'type':'donation','amount':'300','date':str(date.today())})
    assert x.status_code==200,x.text
    assert balance(client)==1700
    overspend=client.post(PREFIX+'/allocations',headers=h,json={'type':'investment','amount':'5000','platform_instrument':'Stock'})
    assert overspend.status_code==409
    assert balance(client)==1700
    totals=client.get(PREFIX+'/allocations/summary').json()['totals']
    assert totals['donation']==300 and totals['investment']==0

def test_no_spend_challenge(client,register):
    h=register();exp=cats(client,'expense')
    c=client.post(PREFIX+'/challenges',headers=h,json={'duration':7,'category_ids':[exp],'start_date':str(date.today())})
    assert c.status_code==200,c.text
    r=tx(client,h,'outflow','10',exp)
    assert r.status_code==200,r.text
    assert r.json()['transaction']['challenge_id']==c.json()['challenge_id']
    assert client.get(PREFIX+'/challenges').json()[0]['status']=='failed'

def test_isolation_cross_user(client,register):
    h=register('alice@example.com')
    t=tx(client,h,'inflow','100')
    tid=t.json()['transaction']['transaction_id']
    r=client.post(PREFIX+'/auth/logout',headers=h);assert r.status_code==200
    h2=register('bob@example.com')
    assert client.get(f'{PREFIX}/transactions/{tid}').status_code==404
    assert client.put(f'{PREFIX}/transactions/{tid}',headers=h2,json={'amount':1}).status_code==404
    assert client.delete(f'{PREFIX}/transactions/{tid}',headers=h2).status_code==404
    assert balance(client)==0

def test_receipt_validation_and_ownership(client,register):
    h=register();r=tx(client,h,'outflow','17');tid=r.json()['transaction']['transaction_id']
    bad=client.post(f'{PREFIX}/transactions/{tid}/receipt',headers=h,files={'file':('bad.txt',b'not an image','text/plain')})
    assert bad.status_code==422
    pic=Image.new('RGB',(32,32),'purple');out=BytesIO();pic.save(out,format='PNG');out.seek(0)
    res=client.post(f'{PREFIX}/transactions/{tid}/receipt',headers=h,files={'file':('receipt.png',out.getvalue(),'image/png')})
    assert res.status_code==200,res.text
    assert client.get(f'{PREFIX}/transactions/{tid}/receipt').status_code==200
    client.post(PREFIX+'/auth/logout',headers=h)
    h2=register('another@example.com')
    assert client.get(f'{PREFIX}/transactions/{tid}/receipt').status_code==404

def test_ai_scope_offtopic_and_fallback(client,register,monkeypatch):
    from backend import ai
    monkeypatch.setattr(ai,'AI_ENABLED',False)
    h=register();tx(client,h,'inflow','4800')
    sid='safe-session-0001'
    a=client.post(f'{PREFIX}/ai/sessions/{sid}/messages',headers=h,json={'message':'Please explain my balance and budget'})
    assert a.status_code==200,a.text
    assert a.json()['mode']=='deterministic-fallback'
    assert '₹4,800.00' in a.json()['reply']
    b=client.post(f'{PREFIX}/ai/sessions/{sid}/messages',headers=h,json={'message':'Tell me a movie recipe'})
    assert b.status_code==200
    assert b.json()['mode']=='blocked'
    assert len(client.get(f'{PREFIX}/ai/sessions/{sid}/messages').json())==4
    client.post(PREFIX+'/auth/logout',headers=h)
    h2=register('other@example.com')
    assert client.get(f'{PREFIX}/ai/sessions/{sid}/messages').status_code==404
    assert client.post(f'{PREFIX}/ai/sessions/{sid}/messages',headers=h2,json={'message':'How is my budget?'}).status_code==404


def test_ai_conversational_greetings_and_strict_offtopic(client,register,monkeypatch):
    from backend import ai
    monkeypatch.setattr(ai,'AI_ENABLED',False)
    h=register();tx(client,h,'inflow','2500')
    sid='conv-session-0001'
    for msg in ('hey','Hello!','Good morning Aurora','how are you?','what can you do?','thanks','bye'):
        res=client.post(f'{PREFIX}/ai/sessions/{sid}/messages',headers=h,json={'message':msg})
        assert res.status_code==200,res.text
        assert res.json()['mode']=='conversational',f'Expected conversational for {msg!r}, got {res.json()}'
        assert len(res.json()['reply'])>15
    for bad in ('hey tell me a joke','hello write python code','what is the weather today','who won the cricket match?','what is the capital of France?'):
        res=client.post(f'{PREFIX}/ai/sessions/{sid}/messages',headers=h,json={'message':bad})
        assert res.status_code==200
        assert res.json()['mode']=='blocked',f'Expected blocked for {bad!r}, got {res.json()}'
    fin=client.post(f'{PREFIX}/ai/sessions/{sid}/messages',headers=h,json={'message':'hey how is my budget?'})
    assert fin.status_code==200
    assert fin.json()['mode']=='deterministic-fallback'
    assert '₹2,500.00' in fin.json()['reply']
    assert client.delete(f'{PREFIX}/ai/sessions/{sid}',headers=h).status_code==200
    assert client.get(f'{PREFIX}/ai/sessions/{sid}/messages').status_code==404


def test_csv_export_allocation_refund_and_challenge_end(client,register):
    h=register()
    tx(client,h,'inflow','3000')
    exp=cats(client,'expense')
    tx(client,h,'outflow','450',exp)
    csv_res=client.get(f'{PREFIX}/transactions/export')
    assert csv_res.status_code==200
    assert 'text/csv' in csv_res.headers['content-type']
    assert '450.00' in csv_res.text

    al=client.post(f'{PREFIX}/allocations',headers=h,json={'type':'investment','amount':'500','platform_instrument':'Index Fund'})
    assert al.status_code==200
    assert balance(client)==2050
    aid=al.json()['allocation_id']
    assert client.delete(f'{PREFIX}/allocations/{aid}',headers=h).status_code==200
    assert balance(client)==2550

    exp_list=[v['category_id'] for v in client.get(PREFIX+'/categories').json() if v['type']=='expense']
    ch=client.post(f'{PREFIX}/challenges',headers=h,json={'duration':7,'category_ids':[exp_list[1]],'start_date':str(date.today())})
    assert ch.status_code==200
    cid=ch.json()['challenge_id']
    assert client.post(f'{PREFIX}/challenges/{cid}/end',headers=h).status_code==200
    assert client.get(f'{PREFIX}/challenges').json()[0]['status']=='ended'

    cal=client.get(f'{PREFIX}/calendar').json()
    assert any(len(d.get('items',[]))>0 for d in cal['days'])
