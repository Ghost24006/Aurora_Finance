# Software Engineering Lab: implementation and verification report

**Project:** Aurora Finance, Personal Finance Management App · **Specification:** SRS v3.0 · **Scope:** Academic web v1.

## Verified in the provided development environment

- Source modules import and compile correctly with Python.
- A FastAPI `TestClient` browser-session smoke test returned HTTP 200 for `/`, `/health`, CSRF bootstrap, Student login, dashboard summary, transaction list, forecast, categories, challenges and AI status.
- `python -m alembic upgrade head` and `python -m alembic current` succeeded on SQLite (`0001_initial`).
- `python -m pytest -q tests --disable-warnings` passed **9/9 backend tests** including security controls, wallet math and AI fallback.
- `node --check frontend/js/app.js` completed without JavaScript syntax errors.
- Synthetic headless Chromium UI smoke testing (with the actual FastAPI `TestClient` handling backend calls) confirmed the login, desktop dashboard, ledger, budget, calendar, wealth, challenge, insights, AI, and profile views render; transactions can be submitted and AI fallback responses display; no JavaScript page exceptions were observed. A 390px mobile viewport had no horizontal body overflow.
- A demo seed created two sample accounts, budget entries, dozens of transactions, a scheduled bill, an allocation, a challenge and a milestone. Live values were retrieved from the API.

## Known limitations / not independently verified

- **MySQL and Docker:** Docker and a MySQL server were not available to start in this isolated build environment, so the provided MySQL URL and Compose services are supplied for local verification, not claimed as live-tested.
- **Browser network policy:** Direct Playwright HTTP navigation to the local URL was blocked by this environment's administrator policy. Instead, the frontend DOM and CSS were injected into headless Chromium and API `fetch` calls were proxied to the real FastAPI TestClient for functional UI smoke checks. This is meaningful integration testing but does not independently verify the complete HTTP static-file hosting path in an unrestricted browser.
- **Figma:** User-provided PDF screenshot pages 16–19 were visually inspected, and their palette/layout informed the implementation. Exact pixel-perfect Figma parity is not claimed: no editable Figma link/assets were supplied. Images copied to `docs/figma-reference-page-*.jpg` for comparison.
- **AI:** Ollama was not available for live model inference. Its local HTTP adapter is implemented and returns verified fallback insights when the endpoint/model is unavailable. Test covers fallback and off-topic filtering. Model accuracy, latency and prompt-injection robustness are not independently validated.
- **Performance:** The specified balance-update, calendar-load and forecast timing targets were not benchmarked with a MySQL deployment or target hardware.
- **Security for production:** Password reset links are development-terminal only; deployment requires production email delivery, HTTPS and additional security review. No bank sync, OCR, biometric unlock, live trading or real transfers.
- **Migrations:** The first Alembic revision initializes SQLAlchemy tables. Subsequent schema upgrades should be explicit Alembic operations rather than automatic model recreation.

## Implementation checklist

- [x] User profile and session login
- [x] Transaction entry/edit/delete, protected receipts, running wallet
- [x] Monthly/category budgets, liquidity warning
- [x] Calendar, recurring schedules, daily + month-end forecast
- [x] Charity/donation/investment allocation and limit guard
- [x] No-spend challenge and badges
- [x] Guarded local Ollama chat adapter, stored chat sessions, deterministic fallback
- [x] Desktop/mobile responsive dark theme, light theme option
- [x] Local demo database, MySQL connection instructions, Docker manifests, pytest
- [ ] MySQL live connection demonstrated by user
- [ ] Ollama live inference demonstrated by user
- [ ] Pixel-perfect Figma match measured in a running browser
- [ ] Deployment-specific HTTPS and encryption-at-rest configured

**Please test the app using the README instructions on your own VS Code machine before the lab submission.**
