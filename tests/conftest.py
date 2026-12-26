import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from backend.main import app
from backend.db import Base,get_db
from backend.seed import seed_categories

@pytest.fixture
def client():
    engine=create_engine('sqlite://',connect_args={'check_same_thread':False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session=sessionmaker(bind=engine,expire_on_commit=False)
    with Session() as s:seed_categories(s)
    def override():
        db=Session()
        try:yield db
        finally:db.close()
    app.dependency_overrides[get_db]=override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear();Base.metadata.drop_all(engine);engine.dispose()

@pytest.fixture
def register(client):
    def _register(email='person@example.com',role='Student'):
        csrf=client.get('/api/v1/auth/csrf').json()['csrf_token']
        response=client.post('/api/v1/auth/register',headers={'x-csrf-token':csrf},json={'name':'Test Person','email':email,'password':'secret12345','role':role,'income_type':'Allowance'})
        assert response.status_code==200,response.text
        return {'x-csrf-token':response.json()['csrf_token']}
    return _register
