# ✦ Aurora Finance: Personal Finance Management App

### 🌐 [Open Live Web App](https://aurora-finance.onrender.com)  |  📱 [Download Android App (APK v1.0.0)](https://github.com/Ghost24006/Aurora_Finance/releases/download/v1.0.0/Aurora.apk)



A working, local-first personal finance application for the **Software Engineering Lab** project. Built from the **Personal Finance Management App SRS v3.0**, including the six required modules and the Figma-inspired UI screenshots embedded in the supplied merged PDF (pages 16–19). All app financial numbers come from the database, not fixed UI placeholders.

**Open the project in VS Code and visit `http://127.0.0.1:8000`.** Desktop and mobile layouts are included, with a deep-navy/purple/neon-green theme matching the Aurora Finance reference.

> **Important engineering choice:** The SRS expressly allows **Flask or FastAPI**. This implementation uses **FastAPI + SQLAlchemy** instead of Flask, permitting automated API verification in the build environment. The rest of the planned stack stays aligned: HTML5, CSS3, vanilla JavaScript, Chart.js (CDN with canvas fallback), MySQL 8-compatible SQLAlchemy database, locally hosted Ollama SLM. The app also has a no-installation SQLite fallback.

## 1. What is implemented?

| SRS module | Implemented functionality |
|---|---|
| 1. Profiling and Authentication | Student/Employee registration and login; scrypt password hashing; secure HttpOnly signed session cookies and CSRF token; local-development password reset; profile edit; monthly budget and liquidity threshold |
| 2. Transaction Ledger | Income/expense add, edit, delete, filters, pagination, protected receipt image upload/view, atomic wallet balance deltas, challenges checked when a transaction is written |
| 3. Calendar and Cash-Flow Forecast | Interactive month calendar; scheduled future/recurring bills; forecast points for each remaining day and end of current month; provisional fallback for fewer than 14 historical days |
| 4. Wealth Allocation & Impact | Charity, Donation and Investment entered and summarized separately; investment platform/instrument note; concurrent conditional wallet-balance check before allocations |
| 5. Gamification | Create No-Spend Challenge with multiple restricted categories; detect restricted purchases; streak computation; milestone badges for 3/7/14/30 days |
| 6. Guarded AI Coach | Local Ollama chat with user-specific financial context and persona tone; off-topic screening; session persistence; local-model status; deterministic labeled fallback and budget-audit action |

Other: notifications, responsive layout, light/dark mode, spending chart, budget progress and goals, OpenAPI Swagger docs, system/custom categories, sample accounts, Alembic baseline migration and pytest.

## 2. Requirements to run it on Windows

Install these once:

1. **Visual Studio Code**: <https://code.visualstudio.com/>
2. **Python 3.11, 3.12 or 3.13**: <https://www.python.org/downloads/> (select *Add python.exe to PATH* during installation).
3. **Internet for the first Python dependency installation.** The app frontend uses a Google Fonts import and Chart.js CDN when reachable; it remains functional with system fonts and the built-in canvas chart fallback when offline.
4. **Optional for MySQL**: MySQL Community Server + MySQL Workbench, or Docker Desktop. **Neither is necessary for first run** because SQLite is built in.
5. **Optional for real local AI**: Ollama. Without it, the AI screen returns explicitly labeled factual insights generated from recorded financial data.

### Recommended: fastest startup, no MySQL setup

1. Extract `Personal_Finance_Management_App.zip` into a normal folder such as `C:\Projects\Personal_Finance_Management_App`.
2. Open VS Code → **File → Open Folder** → select `Personal_Finance_Management_App`.
3. Open **Terminal → New Terminal**. In Windows PowerShell run:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
Copy-Item .env.example .env
python -m alembic upgrade head
python -m backend.seed --demo
python backend\run.py
```

If PowerShell says *running scripts is disabled*, execute this for the **current terminal session only**, then retry activation:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Alternatively use VS Code's Command Prompt terminal:

```bat
py -3 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r backend\requirements.txt
copy .env.example .env
python -m alembic upgrade head
python -m backend.seed --demo
python backend\run.py
```

You can also double-click `scripts\start_windows.bat` **after installing Python**. It creates a venv, installs dependencies, copies `.env` if needed, loads demo data and starts the server.

4. Wait for `Uvicorn running on http://0.0.0.0:8000`.
5. Open **<http://127.0.0.1:8000>** in Chrome, Edge or Firefox.
6. Sign in with a demo account below or use **Create account**.
7. For the interactive API documentation, open **<http://127.0.0.1:8000/docs>**.

To stop the server: press **Ctrl+C** in the terminal. To start it again later, activate `.venv` and run `python backend\run.py`.

### Development-only demo accounts

| Persona | Email | Password |
|---|---|---|
| Student | `student@aurora.demo` | `Demo@12345` |
| Employee | `employee@aurora.demo` | `Demo@12345` |

The demo seed command is **idempotent**: it skips existing demo accounts. Never deploy this password or seed script into a public production environment. Every demo account has its own private financial records.

## 3. How to connect the MySQL database

**Choose one of these options.** You never need to modify Python code to switch databases. Update only `DATABASE_URL` in `.env`.

### Option A: MySQL Workbench + MySQL Server installed on Windows

1. Install MySQL Server 8.x and Workbench. During installation set your local `root` password.
2. Open MySQL Workbench and connect to `Local instance MySQL` using that password.
3. Open a SQL tab, paste, and execute:

```sql
CREATE DATABASE IF NOT EXISTS aurora_finance
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'finance_user'@'localhost'
  IDENTIFIED BY 'choose_a_good_password';
GRANT ALL PRIVILEGES ON aurora_finance.* TO 'finance_user'@'localhost';
FLUSH PRIVILEGES;
```

4. In VS Code open the project's `.env` file. Comment out SQLite and use MySQL:

```dotenv
# DATABASE_URL=sqlite:///./finance.db
DATABASE_URL=mysql+pymysql://finance_user:choose_a_good_password@127.0.0.1:3306/aurora_finance?charset=utf8mb4
```

If MySQL denies the `finance_user` login with host `127.0.0.1`, create or grant a user for `'finance_user'@'127.0.0.1'` using the same commands (or connect using `localhost`). Ensure port **3306** matches your MySQL Server settings. If your password contains `@`, `:`, `/` or other reserved URL characters, percent-encode those characters in the URI.

5. From the VS Code terminal in the project root run:

```powershell
python -m alembic upgrade head
python -m backend.seed --demo
python backend\run.py
```

6. In MySQL Workbench click **Schemas → Refresh**. Expand `aurora_finance → Tables`. You should find `users`, `transactions`, `budgets`, `categories`, `cash_flow_forecasts`, `chat_logs`, `allocations`, etc.
7. You can inspect user and transaction records:

```sql
USE aurora_finance;
SELECT user_id, name, email, role, wallet_balance FROM users;
SELECT transaction_id, user_id, type, amount, date, note
FROM transactions ORDER BY transaction_id DESC LIMIT 20;
```

**Important:** MySQL connection failure often means MySQL is not running, the port is wrong, or `.env` credentials do not match the SQL `CREATE USER` statement. Also, changing the database URL does *not* migrate existing SQLite data; the demo seed will create fresh data in the new database.

### Option B: Docker Desktop, launch only the MySQL container

From the VS Code terminal, ensure Docker Desktop is open, then:

```powershell
docker compose up -d db
```

The Compose MySQL database is accessible on **127.0.0.1:3307** from your Windows host (not 3306). In `.env` use:

```dotenv
DATABASE_URL=mysql+pymysql://finance_user:local_demo_password_change_me@127.0.0.1:3307/aurora_finance?charset=utf8mb4
```

Then:

```powershell
python -m alembic upgrade head
python -m backend.seed --demo
python backend\run.py
```

To inspect Docker DB logs: `docker compose logs -f db`.

### Option C: Full Docker deployment, MySQL + web application

```powershell
# Run from extracted project folder, with Docker Desktop open
docker compose up -d --build
# Populate the MySQL database with demonstration users
docker compose exec web python -m backend.seed --demo
# Check logs
docker compose logs -f web
```

Open **<http://localhost:8000>**. MySQL data and private receipt uploads persist in Docker named volumes. If you later change Compose MySQL passwords, existing volumes preserve the original initialized credentials; update both `.env`/Compose values or intentionally reset the development database.

To stop services: `docker compose down`. **Do not run `docker compose down -v` unless you explicitly want to delete all saved MySQL data and uploads.**

## 4. How to enable real local AI

Aurora has two AI operation modes:

- **Local SLM available:** The backend sends a small, approved, authenticated-user financial context to Ollama (`/api/chat`). The model can explain trends and answer budget questions. No paid cloud AI APIs are required.
- **Ollama absent/model missing:** The backend labels its response **“Local AI unavailable: verified financial insights fallback”** and provides a deterministic audit from verified numbers. The application works without downloading a model.

To enable the real language model:

1. Install Ollama: <https://ollama.com/download>
2. Open a **second terminal** and run:

```powershell
ollama pull qwen2.5:1.5b
ollama list
ollama serve
```

On many Windows installations, Ollama is already running as a background application. If `ollama serve` says the port is already in use, use the existing Ollama service instead.

3. In `.env`, confirm:

```dotenv
AI_ENABLED=true
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:1.5b
OLLAMA_TIMEOUT=12
```

4. Restart `python backend\run.py`. Sign in → **Aurora AI Coach**. It will show **LOCAL AI READY** when Ollama has the configured model. Try: "How is my budget this month?" or **Budget audit**.

5. If you use full Docker Compose, the web container accesses the host Ollama address `http://host.docker.internal:11434`. You may need to configure Ollama to listen on an interface accessible from Docker (`OLLAMA_HOST=0.0.0.0:11434`) and restart Ollama. Only do this on a trusted private network; do not expose Ollama publicly.

**Guardrail:** Financial totals and forecasts are calculated in Python with `Decimal` amounts. The SLM explains those figures but cannot change them, execute transactions, read files, query arbitrary SQL, or view another user's account. The topic filter is conservative and denies some borderline questions. It is *not* a guarantee against all model prompt-injection techniques.

## 5. Live lab demonstration: show these actions in order

1. **Login as Student** → dashboard shows the wallet balance, income/expenses and spending breakdown.
2. **Transactions** → add an Outflow of ₹100 → dashboard balance decreases by ₹100. **Edit** it to ₹150 → balance changes by another ₹50. **Delete** → original balance returns.
3. **Budgets & Goals** → set monthly plan, category limits and low-liquidity threshold. Save and show progress.
4. **Cash Flow Calendar** → create a monthly bill/subscription → inspect calendar date and forecast. Explain provisional vs history-based estimate.
5. **Wealth & Impact** → record Donation and Investment. Try an amount greater than the wallet balance to demonstrate validation.
6. **Challenges** → start a no-spend challenge in Shopping (when none active) → add a shopping expense on an active day → challenge is marked Failed and linked to its transaction.
7. **Aurora AI Coach** → ask about the budget. With Ollama started, demonstrate local SLM; without Ollama, point out the correctly labeled deterministic fallback. Ask an unrelated topic to show rejection.
8. **Log out** → log in as Employee → different private wallet records and an Employee persona.
9. **MySQL Workbench** → show real persisted SQL tables, not hard-coded UI values.

## 6. Tests and verification

In VS Code, run:

```powershell
python -m pytest -q tests
python -m alembic current
python -m compileall -q backend
```

Automated pytest cases cover registration, CSRF, login/logout, duplicate account, authentication, transaction deltas and corrections, forecast cold start, budget allocation, recurring bills, allocation limits, no-spend challenges, receipt upload validation and ownership, cross-user data isolation, AI off-topic rejection and Ollama fallback. See `docs/IMPLEMENTATION_REPORT.md` for verification status and limitations.

**A note on test environments:** Automated tests run against isolated in-memory SQLite. MySQL/Docker, hardware-specific Ollama execution, exact response-time thresholds, and pixel-perfect Figma parity were not independently measured in this build environment. Check them on your own installation before asserting them in a lab assessment.

## 7. File layout

```text
Personal_Finance_Management_App/
├── backend/
│   ├── main.py                  FastAPI app factory-style startup and static hosting
│   ├── auth.py                  login, registration, password reset
│   ├── ledger.py                transactions, budgets, dashboard, receipts
│   ├── planning.py              calendar, allocations and challenges
│   ├── ai.py                    Ollama integration, topic filter, fallback
│   ├── forecast.py              deterministic burn-rate model
│   ├── db.py                    SQLAlchemy connection/session
│   ├── models.py                SRS entity model definitions
│   ├── seed.py                  categories and development data
│   ├── config.py                .env configuration
│   └── requirements.txt
├── frontend/
│   ├── index.html               SPA shell, login and navigation
│   ├── css/app.css              Figma-inspired color tokens and responsive UI
│   ├── js/api.js                same-origin API wrapper
│   ├── js/app.js                page templates, forms and charts
│   └── assets/logo.svg
├── database/migrations/         Alembic baseline migration
├── docs/                        API guide, methodology, screenshots, verification
├── tests/                       pytest API/security/finance checks
├── scripts/                     convenience starters
├── .env.example                 settings template
├── alembic.ini
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## 8. Troubleshooting

| Symptom | What to check |
|---|---|
| `py` / `python` not recognized | Install Python and enable Add to PATH; reopen VS Code |
| `ModuleNotFoundError` | Activate `.venv` and run `pip install -r backend/requirements.txt` |
| PowerShell activation blocked | Set execution policy `-Scope Process Bypass` (see instructions above) |
| `Access denied` / `Can't connect` from MySQL | Confirm MySQL running, 3306 vs 3307, username/password, database name, and grants |
| `Port 8000 already in use` | Stop previous server or set `PORT=8001` and restart |
| Chat says fallback mode | Install Ollama, pull configured model, check `OLLAMA_BASE_URL`, restart app |
| Empty charts on brand-new account | Add transactions; a new account correctly has no historical category data |
| `.env` edited but app still sees old settings | Stop server and restart it; environment values are read at startup |
| `403 Invalid CSRF token` | Refresh the page and sign in again; frontend acquires a session CSRF token |
| Figma font differs offline | Google Fonts could not load; the app uses a system-font fallback |
| Database records disappear when switching from SQLite to MySQL | These are separate databases; migrate/export deliberately rather than expecting automatic transfer |

## 9. Security and scope notes

- Academic demo application, **not** a real online banking system, payment processor or regulated investment adviser.
- Passwords are salted and hashed with scrypt; authenticated access uses signed, HttpOnly session cookies, CSRF checks and per-user ownership queries. **This does not replace a security audit.**
- When deployed over the public internet, use HTTPS, private secret management, access controls, encrypted database/storage volumes, routine backups and a proper password-reset email provider.
- Never push your `.env`, `finance.db` or `private_uploads` to a public repository.
- Bills and allocation transactions are **manual records only**. No real bank account/market integration, automatic OCR, biometric authentication, trading or money transfers are implemented. Some supplied Figma concepts (e.g. a biometric security matrix, ML tuning sliders) are outside SRS v1 and intentionally not presented as working financial-security features.
- The AI topic filter and response restrictions offer reasonable lab safeguards but are not formally verified for adversarial resilience.

**License:** Academic demonstration code generated for the user's Software Engineering Lab coursework.
