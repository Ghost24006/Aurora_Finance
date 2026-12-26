"""FastAPI entrypoint; serve the responsive vanilla-JS SPA on same origin as API."""
import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI,Request,HTTPException
from fastapi.responses import JSONResponse,FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware
from fastapi.exceptions import RequestValidationError
from sqlalchemy import select
from .config import ROOT,SECRET_KEY,APP_ENV
from .db import engine,Base,SessionLocal
from . import models
from .auth import router as auth_router
from .ledger import router as ledger_router
from .planning import router as planning_router
from .ai import router as ai_router
from .security import check_csrf

@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(bind=engine)
    from .seed import seed_categories
    with SessionLocal() as db:seed_categories(db)
    yield

app=FastAPI(title='Aurora Finance | Personal Finance Management App',version='1.0.0',lifespan=lifespan)
@app.middleware('http')
async def csrf_middleware(request:Request,call_next):
    if request.url.path.startswith('/api/v1/') and request.method in ('POST','PUT','PATCH','DELETE'):
        try:check_csrf(request)
        except HTTPException as e:return JSONResponse({'detail':e.detail},status_code=e.status_code)
    return await call_next(request)

# Session middleware must wrap the CSRF middleware so request.session is available.
app.add_middleware(SessionMiddleware,secret_key=SECRET_KEY,same_site='lax',https_only=APP_ENV=='production',max_age=60*60*24*7,session_cookie='aurora_session')

@app.exception_handler(RequestValidationError)
async def validation_handler(request,exc):
    return JSONResponse(status_code=422,content={'detail':'Check the form fields and try again.'})

for router in (auth_router,ledger_router,planning_router,ai_router):app.include_router(router)

FRONTEND=ROOT/'frontend'
app.mount('/css',StaticFiles(directory=FRONTEND/'css'),name='css')
app.mount('/js',StaticFiles(directory=FRONTEND/'js'),name='js')
app.mount('/assets',StaticFiles(directory=FRONTEND/'assets'),name='assets')

@app.get('/health')
def health():return {'ok':True,'service':'aurora-finance'}

@app.get('/',include_in_schema=False)
def home():return FileResponse(FRONTEND/'index.html')


@app.get('/manifest.json',include_in_schema=False)
def manifest():return FileResponse(FRONTEND/'manifest.json')

@app.get('/sw.js',include_in_schema=False)
def sw():return FileResponse(FRONTEND/'sw.js')

@app.get('/.well-known/assetlinks.json',include_in_schema=False)
def assetlinks():return FileResponse(FRONTEND/'.well-known/assetlinks.json')
