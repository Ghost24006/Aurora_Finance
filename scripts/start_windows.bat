@echo off
cd /d "%~dp0.."
if not exist .venv\Scripts\python.exe (
  echo Creating Python virtual environment...
  py -3 -m venv .venv
)
call .venv\Scripts\activate.bat
python -m pip install -r backend\requirements.txt
if not exist .env copy .env.example .env >nul
python -m alembic upgrade head
python -m backend.seed --demo
python backend\run.py
