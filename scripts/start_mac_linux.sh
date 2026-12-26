#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
[ -d .venv ] || python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r backend/requirements.txt
[ -f .env ] || cp .env.example .env
python -m alembic upgrade head
python -m backend.seed --demo
python backend/run.py
