# API map (v1)

**Base URL:** `http://127.0.0.1:8000/api/v1` · Interactive OpenAPI: `http://127.0.0.1:8000/docs`

All private endpoints require browser same-origin signed session. Unsafe requests (POST/PUT/PATCH/DELETE) also require the session CSRF token in `X-CSRF-Token`. First call `GET /auth/csrf`; send the token back for `/auth/register` or `/auth/login`. Those endpoints rotate the session token and return a new value for subsequent requests. The frontend manages this automatically.

| Area | Methods, paths | Purpose |
|---|---|---|
| Auth | `GET /auth/csrf`; `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`; `GET /auth/me` | Accounts and password management |
| Profile | `GET/PUT /profile` | Persona and income details |
| Categories | `GET/POST /categories`; `DELETE /categories/{id}` | Shared defaults + user-owned custom categories |
| Dashboard | `GET /dashboard/summary` | Month totals, wallet balance, spending, forecast, budget |
| Ledger | `GET/POST /transactions`; `GET /transactions/export`; `GET/PUT/DELETE /transactions/{id}` | Filterable, paginated ledger & CSV export |
| Receipts | `POST/GET /transactions/{id}/receipt` | Private receipt upload/download; PNG/JPEG/WebP, max 5 MB |
| Budgets | `GET/PUT /budgets` | Current/monthly budget, per-category limits & actuals |
| Scheduling | `GET/POST /recurring-expenses`; `PUT/DELETE /recurring-expenses/{id}` | Future bill rules |
| Forecast | `GET /forecasts`; `POST /forecasts/regenerate` | Daily estimates and month-end projection |
| Calendar | `GET /calendar?month=YYYY-MM` | Daily income/outflow, day items and future bill occurrences |
| Wealth | `GET/POST /allocations`; `DELETE /allocations/{id}`; `GET /allocations/summary` | Charity/donation/investment records & refund-on-delete |
| Challenges | `GET/POST /challenges`; `POST /challenges/{id}/end`; `GET /challenges/{id}/progress`; `GET /milestones` | No-spend tracking, voluntary end and badges |
| AI | `GET /ai/status`, `/ai/sessions`, `/ai/sessions/{id}/messages`; `POST /ai/sessions/{id}/messages`, `/ai/budget-audit`; `DELETE /ai/sessions/{id}` | Ollama generation, conversational greetings, fallback, history |
| Notifications | `GET /notifications`; `POST /notifications/read` | Private in-app events |

## Transaction creation example

```http
POST /api/v1/transactions
Content-Type: application/json
X-CSRF-Token: <token from /auth/csrf or /auth/login>
Cookie: aurora_session=<browser cookie>

{"type":"outflow","amount":"150.00","date":"2026-11-16","category_id":6,"note":"Groceries"}
```

Successful response includes a new transaction record and wallet balance. Auth errors are HTTP 401; CSRF 403; invalid inputs 422; unavailable owned resources 404; invalid balance allocations 409.

**Financial privacy:** Backend reads the current user from their authenticated session, never a supplied `user_id`. Chat context is assembled server-side from that user's own rows only.
