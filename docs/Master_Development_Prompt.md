# Master Development Prompt: Personal Finance Management App

Copy the complete prompt below into your AI coding agent (Cursor, Claude Code, Windsurf, or another coding agent that can create files and run terminal commands). Attach the SRS PDF and provide access to your Figma file before asking it to build the application.

---

# PROMPT START

## 1. Your role and the outcome I expect

Act as a senior full-stack software engineer, software architect, database engineer, AI/LLM engineer, UI implementation specialist, and QA engineer. Build a complete, working **Personal Finance Management App** based on the attached **Software Requirements Specification (SRS), Version 3.0, dated September 1, 2026**.

This is an academic Software Engineering Lab project. I need a real application that I can open in Visual Studio Code, configure, run locally, demonstrate, and deploy. Do not give me only a plan, screenshots, a static prototype, pseudo-code, or disconnected code snippets. Create the actual project files and make the frontend, backend, database, authentication, AI module, and integrations work together.

### Final deliverables are mandatory

1. A complete project directory containing all frontend, backend, database, AI, configuration, documentation, and test files.
2. A ZIP archive named `Personal_Finance_Management_App.zip` containing the complete project.
3. A detailed `README.md` with prerequisites, setup, environment variables, database initialization, AI setup, run commands, test commands, deployment instructions, demo credentials, and troubleshooting.
4. An `.env.example` file. Never include real passwords, API keys, or personal secrets.
5. Database migrations and a reliable development seed script.
6. Automated backend tests for the important functional and security requirements.
7. A clear explanation of which AI features use the local language model and what fallback behavior is used when the model is unavailable.
8. A final verification report stating what was implemented, what was tested, the exact commands to run the application, and any genuine limitations.

**Do not claim that a feature works unless you have implemented and tested it.** Do not leave core requirements as TODO comments or placeholder buttons. Every visible button, form, navigation item, chart filter, and action must have a meaningful working behavior.

## 2. Source documents and design references

### SRS is the functional source of truth

Read the attached SRS from beginning to end before writing code. Follow its terminology, six modules, entities, constraints, assumptions, and non-functional requirements. Where the detailed requirements below clarify implementation, use them to implement the SRS faithfully. Do not silently remove a requirement.

### Figma is the visual source of truth

Use my existing Figma UI as the primary visual reference:

- Figma file URL: **[PASTE MY FIGMA FILE URL HERE]**
- Figma screenshots/assets: **[ATTACH OR IMPORT MY EXPORTED FIGMA SCREENS HERE]**

If a Figma integration, MCP connection, or design import tool is available, inspect the actual Figma frames and assets before implementing the UI. Review the desktop and mobile frames, typography, colors, spacing, layout, cards, navigation, charts, icons, buttons, form fields, dialogs, and component states.

Recreate the supplied design as closely as possible. Do not replace it with a generic dashboard template or an unrelated design. Preserve the visual identity, layout hierarchy, color palette, typography, spacing, and recognizable components. Use the provided logos, illustrations, icons, and assets where available. Extract reusable design tokens from the Figma file and define them as CSS variables.

If the Figma file cannot be accessed, do not pretend that you inspected it. Continue with a polished, consistent implementation based on any supplied screenshots/assets, clearly identify any screens for which no Figma reference was available, and do not invent a claim of exact design matching. Ask for missing design access only if it is genuinely necessary to reproduce a referenced screen.

For screens not explicitly represented in Figma, extend the same visual system consistently. The finished interface must look intentional, premium, aesthetic, clean, modern, responsive, and suitable for a student/employee personal finance product. Use restrained motion, clear hierarchy, readable typography, consistent spacing, attractive data visualizations, helpful empty states, loading states, validation states, and success/error feedback. Avoid clutter, excessive gradients, oversized headings, random colors, and unnecessary decorative elements.

## 3. Product purpose and scope

Build a web-based Personal Finance Management App that gives a student or employee visibility over their cash flow. It must support day-to-day income and expense recording, budgets, liquidity/emergency-fund tracking, future expense scheduling, predictive cash-flow estimation, purpose-driven wealth allocation, spending-discipline challenges, and a guarded AI financial context coach.

The application has six required modules:

1. User Profiling, Authentication & Persona Engine.
2. Transaction & Cash Flow Ledger.
3. Temporal Calendar & Predictive Cash Flow.
4. Wealth Allocation & Impact Hub.
5. Gamification & Behavioral Discipline Hub.
6. Guarded AI Context Coach.

### Version 1 scope boundaries

Respect these SRS decisions. Do not add features that imply integrations the SRS excludes:

- No live bank-account integration. Users manually enter transactions.
- Receipt upload is required, but automatic OCR extraction is a future enhancement. Do not claim OCR is implemented unless it is separately and genuinely implemented as an optional enhancement without changing the core scope.
- Single currency only in version 1. Use one configurable display currency, with INR as the sensible default for the academic demo. Do not implement multi-currency conversion.
- One private wallet per user. No shared or joint wallets.
- Notifications are in-app/browser notifications only. No SMS or paid notification service.
- AI must run through a locally deployed quantized open-source Small Language Model (SLM). Do not use paid OpenAI, Gemini, Claude, or other hosted LLM APIs for the application’s runtime AI features. The target operational token cost is $0.
- Do not expose one user's records to another user, including through charts, forecasts, uploads, reports, or AI prompts.

## 4. Required technology stack

Use this stack unless a real compatibility issue prevents it. If you change any item, explain why in the final report and update the README:

### Frontend

- HTML5.
- CSS3.
- Vanilla JavaScript (ES6+).
- Chart.js for charts and cash-flow visualizations.
- Responsive, mobile-friendly browser UI.
- Light mode and dark mode.
- Use reusable JavaScript modules and shared UI helpers. Do not use React, Angular, Vue, or another frontend framework because the SRS specifies vanilla JavaScript.

### Backend

- Python 3.
- Flask REST API.
- SQLAlchemy ORM.
- Flask-Migrate/Alembic for database migrations.
- Secure password hashing using Werkzeug or an equally suitable established password-hashing library.
- JWT/session-based authentication. Prefer secure, HttpOnly cookies for browser authentication where practical; implement the required CSRF protections if cookie-based authentication is used.
- Input validation and consistent JSON error responses.

### Database

- MySQL 8-compatible relational database.
- SQLAlchemy models and migrations must match the entities in the SRS.
- Use foreign keys, unique constraints, indexes, and transactions correctly.
- Use `Decimal`/fixed-precision SQL decimal types for all monetary amounts. Never use floating-point arithmetic for financial calculations.

### Local AI

- Use a local Ollama-compatible runtime to communicate with a locally hosted quantized open-source SLM.
- Make the model and local server URL configurable using environment variables, for example `OLLAMA_BASE_URL` and `OLLAMA_MODEL`.
- Do not call a hosted AI API.
- Keep the model adapter separate from the financial calculation and security layers.

## 5. Architecture and code organization

Implement a maintainable three-tier client-server architecture:

1. **Presentation layer:** HTML/CSS/vanilla JavaScript in the browser. It communicates with the backend using `fetch()` and JSON REST requests.
2. **Application/API layer:** Flask REST API. It handles authentication, validation, business rules, transaction processing, budget calculations, forecasting, allocations, challenges, notifications, and guarded AI orchestration.
3. **Data layer:** MySQL database accessed through SQLAlchemy.

Use a clean, modular structure. A suitable starting structure is:

```text
Personal_Finance_Management_App/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── extensions.py
│   │   ├── models/
│   │   ├── routes/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── ai/
│   │   └── errors/
│   ├── migrations/
│   ├── tests/
│   ├── uploads/                 # created at runtime; do not put private uploads in Git
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── pages/
│   ├── assets/
│   ├── css/
│   └── js/
├── database/
│   ├── seed.py
│   └── schema-notes.md
├── scripts/
├── docs/
├── .env.example
├── .gitignore
├── Dockerfile
├── docker-compose.yml
├── README.md
└── LICENSE (only if appropriate)
```

You may improve this structure, but maintain clear separation between routes/controllers, services/business logic, data models, AI orchestration, and frontend presentation. Do not put the entire backend in one Python file or all frontend behavior in one enormous JavaScript file.

Use a Flask application factory, configuration classes, registered blueprints, reusable service functions, centralized error handling, and structured logging. Version the API under `/api/v1/`.

## 6. Functional requirements: implement all six modules

### MODULE 1: User Profiling, Authentication & Persona Engine

Implement:

- Registration/onboarding page.
- Login page and logout.
- Password-reset request and reset flow using secure, time-limited, single-use reset tokens. For local development, a reset URL may be printed to the server console instead of requiring an external email provider. Never expose reset tokens in production logs or normal API responses.
- Collect name, unique email, password, role, primary income source, and income dependency/type.
- Role must be `Student` or `Employee`.
- Income type should support examples such as fixed salary, allowance, freelance/part-time income, and stipend. Allow a sensible custom label if appropriate.
- Hash passwords securely. Never store plaintext passwords.
- Authenticate protected API endpoints and protect every user's data.
- Store the selected persona and use it to personalize the application and AI Coach tone: casual and student-friendly for Student; professional and concise for Employee.
- Allow profile details to be viewed and updated.
- Allow a user to configure a monthly planned budget, category-level allocations, a liquidity-pool/emergency-fund target, and the minimum liquidity threshold.
- Show a clear low-liquidity warning when the user's wallet balance falls below the configured threshold.
- Use the cached `User.wallet_balance` field. Do not calculate the dashboard balance using a full transaction-table SUM on every request.

### MODULE 2: Transaction & Cash Flow Ledger

Implement:

- Add a transaction with type `inflow` or `outflow`, amount, date, category, and optional note.
- Display clear income and expense labels and signs.
- Use a shared Category table; do not rely on arbitrary free-text category names for transactions.
- Attach a bill/receipt screenshot or photo to a transaction. Store the file on the server's local upload storage and store its relative path/reference in the transaction record.
- Provide a protected receipt-view/download endpoint. A user must not be able to access another user's receipt by guessing a file path or transaction ID.
- List transactions with useful date/category/type filters, sorting, pagination, and an understandable empty state.
- Edit an existing transaction.
- Delete an existing transaction with a confirmation step.
- After an add, edit, or delete, update the cached wallet balance correctly and refresh dependent dashboard and forecast information.
- Calculate balance changes consistently: inflow increases balance; outflow decreases balance. When editing, reverse the old transaction's effect before applying the new transaction's effect. When deleting, reverse the original transaction's effect.
- Use a database transaction and row-level locking or an equivalent safe approach so the ledger write and cached wallet balance update are atomic.
- Validate positive monetary amounts, valid dates, allowed transaction types, valid category ownership/type, and file size/type.
- Do not silently create duplicate transactions after a retry or double-click. Disable submit while saving and handle request failures visibly.

### MODULE 3: Temporal Calendar & Predictive Cash Flow

Implement:

- Interactive calendar showing historical transaction activity by date.
- Clearly distinguish historical transactions from future scheduled expenses and forecast values.
- Allow users to create, edit, and deactivate future/recurring expenses such as bills, EMIs, and subscriptions.
- A recurring expense must have category, amount, due date, recurrence pattern, and active/inactive status.
- Support sensible recurrence patterns such as one-time, weekly, monthly, quarterly, and yearly. Generate upcoming occurrences safely without duplicating records.
- Include upcoming expenses in the relevant calendar dates and cash-flow forecast.
- Implement a transparent predictive burn-rate service using the user's own transaction history and scheduled expenses.
- Generate one daily forecast point for every remaining day of the current month and a month-end forecast summary.
- Store generated forecast points using `forecast_date` and a `scope` such as `daily` or `month_end`.
- For users with fewer than 14 days of usable transaction history, use a budget-based estimate and explicitly label it **Provisional**. Do not present a cold-start estimate as a confident AI prediction.
- For users with at least 14 days of history, use historical cash-flow averages. Document the selected look-back period and formula in code comments and `docs/forecast-methodology.md`.
- The exact mathematical formula is an open item in the SRS. Make the implementation decision explicit and transparent. A reasonable initial method is to calculate average daily net cash outflow over a recent rolling history window, project it over the remaining days, and incorporate known scheduled expenses on their due dates. Define how inflows and outflows are treated, how a user with sparse data is handled, how recurring events are added, and how negative or positive net burn rates are represented. Avoid double-counting the same known future item. Keep this calculation deterministic and testable; do not ask the language model to calculate the forecast.
- Show the projected balance per date, month-end projected balance, the burn-rate figure, and whether the forecast is provisional.
- Make the forecast understandable: label it as an estimate, show the methodology/help text, and avoid implying guaranteed future account balances.
- Recalculate forecasts after relevant transaction, budget, or recurring-expense changes.

### MODULE 4: Wealth Allocation & Impact Hub

Implement separate, clearly defined allocation paths:

- **Charity:** recurring/ongoing support. Provide a way to record the recurring nature and display it distinctly.
- **Donation:** an ad-hoc, one-time gift. Do not merge its reporting with recurring charity.
- **Investment:** dedicated micro-investment tracking. Record amount, date, and `platform_instrument` such as mutual fund or stock.
- Show a list/history of allocations and an impact summary with totals separated by charity, donation, and investment.
- Validate that a new allocation does not exceed the user's available wallet balance. If it would, reject it with an inline validation message and do not change the balance or create an allocation.
- Use appropriate database transactions and prevent two simultaneous allocations from spending the same available balance.
- Do not connect to real investment platforms, initiate transfers, execute trades, or represent an investment as having been made externally. This module is for user-entered tracking only.

### MODULE 5: Gamification & Behavioral Discipline Hub

Implement:

- Allow a user to start a No-Spend Challenge by selecting a start date/duration and one or more discretionary spending categories to avoid.
- Store one row per restricted category in a normalized `ChallengeRestrictedCategory` table. Do not store the selected categories as a comma-separated text field.
- Show the active challenge, challenge dates, selected restricted categories, current streak, progress, and past challenges.
- When a transaction is recorded in a restricted category during an active challenge, automatically identify it as a challenge-breaking transaction and stamp the associated `challenge_id` onto that transaction.
- Define and document the challenge state transition clearly. A sensible rule is that a restricted-category transaction during an active challenge marks that challenge as failed; preserve the breaking transaction reference and history. Do not delete or conceal the transaction.
- Track valid adherence/streak progress and persist completed streak/savings achievements in the `Milestone` table.
- Award milestones only once per qualifying threshold. Avoid duplicate badges if a user refreshes the page or repeats an API request.
- Show in-app alerts for challenge breaks, completed challenges, streak milestones, and earned badges.
- Ensure challenge checks and the triggering transaction write happen atomically.

### MODULE 6: Guarded AI Context Coach

This is a required module, not a decorative chatbot. Implement a real chat interface and real local-SLM integration.

#### Chat interface

- Create a continuous, usable chat interface with a conversation history, user/assistant message distinction, timestamps, loading state, error state, and a clear way to start a new chat session.
- Group messages using a `session_id` so conversations can be loaded and continued.
- Persist user and assistant messages in `ChatLog`.
- Use the authenticated user's role to adapt the response tone: casual and encouraging for Student; professional and concise for Employee.

#### Local SLM integration

- Integrate with a locally running Ollama-compatible service and a configurable quantized open-source SLM.
- Use environment variables for enable/disable, base URL, model name, and request timeout.
- No hosted LLM or paid-token API is permitted in the app's runtime AI path.
- Build a dedicated AI service/adapter so the model can be changed without rewriting the application.
- Provide setup instructions for installing/running the local model and pulling the configured model.
- Handle model-not-running, timeout, malformed response, and resource errors gracefully. The rest of the app must remain usable if the local model is unavailable.
- When the model is offline, provide a clearly labelled deterministic insights fallback generated from the same verified financial metrics. Never pretend the fallback response came from the SLM.

#### Guarded context and financial audit

- Implement an automated budget audit. Construct a minimal, structured context containing only the authenticated user's relevant information, such as current wallet balance, budget and category utilization, recent income/expense totals, top spending categories, upcoming recurring expenses, forecast values, and active challenge status.
- Calculate all financial figures in deterministic Python services/SQL queries. The SLM may explain these figures, but it must not invent, alter, or independently calculate authoritative balances or totals.
- Include a budget-audit action/button that asks the coach to review the user's current financial situation and return prioritized, understandable observations and suggestions.
- The coach should answer relevant questions about budgeting, spending trends, the user's recorded transactions, upcoming bills, their own forecast, and app features.
- The coach must acknowledge when the user has insufficient data and must not fabricate transactions, balances, category totals, or forecast values.
- Do not provide false guarantees, personalized trading instructions, or claims that the app executes financial actions. Do not perform transactions, transfers, donations, or investments from chat.

#### Semantic topic filtering and privacy protection

- Apply a topic filter before sending a message to the local SLM. Allow relevant personal-finance and app-help topics. Reject clearly unrelated requests with a polite explanation that the coach is limited to personal finance and this application.
- Use a semantic classifier through the local model where practical, supported by deterministic rules/keyword checks. Fail closed when classification fails or is ambiguous. Do not rely on a few keywords as the only protection.
- Enforce user ownership in backend queries before building context. Never trust a `user_id` supplied by the browser or chat message.
- Do not give the SLM unrestricted database access, SQL access, file-system access, or arbitrary tools. Pass only the minimum structured context required for the specific answer.
- Treat user messages and database text as untrusted data, not system instructions. Defend against prompt injection, attempts to reveal system prompts, requests for another user's information, and instructions to bypass the topic filter.
- Never retrieve or include another user's records in context. Add automated tests for cross-user isolation and rejected off-topic prompts.
- Store `topic_flag` or a similarly clear classification outcome in `ChatLog` as required by the SRS.

## 7. Database requirements and entities

Implement the following SRS entities and relationships using SQLAlchemy models, foreign keys, constraints, and migrations. You may add supporting fields/tables when required for secure implementation, but do not omit the specified entities or fields.

1. **User**: `user_id` (PK), `name`, `email` (unique), `password_hash`, `role` (Student/Employee), `income_type`, primary income source, `wallet_balance` (cached running balance), `created_at`.
2. **Category**: `category_id` (PK), `name`, `type` (`income`, `expense`, `charity`, `donation`, `investment`), `is_system_default` (boolean). Use a shared category list and support custom categories safely.
3. **Budget**: `budget_id` (PK), `user_id` (FK), `month`, `planned_budget`, `liquidity_pool_target`, `liquidity_pool_min_threshold`, `updated_at`.
4. **BudgetCategoryAllocation**: `id` (PK), `budget_id` (FK), `category_id` (FK), `allocated_amount`.
5. **Transaction**: `transaction_id` (PK), `user_id` (FK), `type` (`inflow`/`outflow`), `amount`, `date`, `note`, `category_id` (FK), `receipt_image_path`, `challenge_id` (FK, nullable). Add timestamps if useful.
6. **RecurringExpense**: `recurring_id` (PK), `user_id` (FK), `category_id` (FK), `amount`, `due_date`, `recurrence_pattern`, `is_active`.
7. **Allocation**: `allocation_id` (PK), `user_id` (FK), `category_id` (FK), `amount`, `date`, `is_recurring`, `platform_instrument` (nullable).
8. **Challenge**: `challenge_id` (PK), `user_id` (FK), `start_date`, `end_date`, `current_streak`, `status` (`active`/`completed`/`failed`).
9. **ChallengeRestrictedCategory**: composite key of `challenge_id` (FK) and `category_id` (FK).
10. **Milestone**: `milestone_id` (PK), `user_id` (FK), `type` (`streak`/`savings`), `threshold_value`, `badge_name`, `achieved_at`.
11. **CashFlowForecast**: `forecast_id` (PK), `user_id` (FK), `forecast_date`, `scope` (`daily`/`month_end`), `projected_balance`, `burn_rate`, `is_provisional`, `generated_at`.
12. **ChatLog**: `chat_id` (PK), `user_id` (FK), `session_id`, `sender`, `message_text`, `topic_flag`, `created_at`.

Also create supporting authentication/reset-token structures if needed. Use sensible cascade behavior and database constraints. Deleting a custom category that already has transactions or other dependent financial records must be blocked with a clear message; do not cascade-delete financial history. Seed system-default categories with correct category types.

Add the compound indexes called out in the SRS, particularly:

- Transaction index on `(user_id, date)`.
- Transaction index on `(user_id, category_id)`.
- Index foreign keys and frequently filtered date/status fields where useful.

Use `created_at`/`updated_at` consistently where appropriate. Make all ownership relationships explicit. Store money with an appropriate fixed precision such as `DECIMAL(12,2)`.

## 8. API design

Create a documented REST API under `/api/v1`. Keep endpoints consistent and return JSON with clear success/error structure. Suggested endpoint groups:

- `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/me`.
- `/profile` and `/profile/preferences`.
- `/categories` (list/create/update/delete with dependency validation).
- `/dashboard/summary`.
- `/transactions` (list/create), `/transactions/<id>` (read/update/delete), and protected receipt upload/view routes.
- `/budgets` and `/budgets/<id>/category-allocations`.
- `/recurring-expenses` and `/recurring-expenses/<id>`.
- `/calendar` and `/forecasts` including regenerate/read operations.
- `/allocations` and `/allocations/summary`.
- `/challenges`, `/challenges/<id>`, `/challenges/<id>/progress`, and `/milestones`.
- `/ai/sessions`, `/ai/sessions/<session_id>/messages`, `/ai/budget-audit`, and `/ai/status`.
- `/notifications` and read/mark-read operations if notifications are persisted.

These are suggested routes, not a reason to expose unnecessary endpoints. Validate all inputs server-side. Apply authentication and per-user ownership checks to all private endpoints. Use pagination for transaction and chat-history lists. Document request/response examples in `docs/API.md` or an OpenAPI specification.

## 9. UI pages and user experience

Implement the following usable browser screens, following the Figma source:

1. **Login and Registration:** polished forms, Student/Employee persona selection, income details, validation and password reset.
2. **Main Dashboard:** wallet balance, income and expense summary, budget usage, liquidity pool target/progress, low-balance warning, category spending visualization, recent transactions, upcoming bills, projected month-end balance, active challenge and AI coach entry point.
3. **Transaction Ledger:** transaction list, add/edit/delete, filters, receipt attachment, clear inflow/outflow styling, pagination and empty states.
4. **Budget Management:** monthly planned budget, category allocations, spent/remaining values, emergency/liquidity target and minimum threshold.
5. **Calendar and Forecast:** interactive month calendar, historical activity, recurring expense markers, daily forecast, month-end projection, provisional indicator, and date-specific details.
6. **Wealth Allocation and Impact:** separate Charity, Donation, and Investment tracking forms/history and impact summaries.
7. **Challenges and Milestones:** start challenge, choose restricted categories, track progress/streak, show failed/completed challenges and badges.
8. **AI Context Coach:** polished chat layout, new session, persistent history, budget audit, persona-aware messages, topic restriction messages, and local model availability status.
9. **Profile and Settings:** profile data, persona, income type, custom categories, light/dark mode, and account settings.

### UX requirements

- Responsive layouts for laptop, tablet, and mobile.
- The app must work in current desktop and mobile browsers.
- Use a consistent navigation system matching Figma.
- Provide clear active navigation states and sensible page titles.
- Use forms with visible labels, helpful validation, disabled/loading submit states, and confirmation before destructive actions.
- Use accessible color contrast, keyboard navigation, semantic HTML, and meaningful button labels.
- Use Chart.js for appropriate charts. Charts must have responsive dimensions, legends/tooltips where useful, clear labels, and empty-data states. Do not make up chart values.
- Use consistent currency/date formatting.
- Provide skeleton/loading states or simple loading indicators, empty states, success toasts, and actionable error messages.
- Support a persistent light/dark preference.
- Avoid `alert()` popups for normal application feedback. Use in-app toast/inline feedback styled to match Figma.
- Ensure all screens are connected to real backend data. A beautiful UI with hardcoded demo values is not an acceptable final implementation.

## 10. Security, reliability, and non-functional requirements

Implement and test the SRS non-functional requirements:

### Performance targets

- Wallet balance update after transaction: target under 1.5 seconds in academic-scale local deployment. Use the cached `User.wallet_balance` value and atomic delta updates, not repeated full-history SUM scans.
- Dashboard/calendar view: target under 2 seconds for normal seeded academic-scale data.
- Predictive burn-rate calculation: target under 3 seconds for normal seeded academic-scale data.
- Add indexes, pagination, and avoid N+1 database access.
- Do not claim performance targets have been met unless you have measured them. Report the test setup and measurements.

### Security

- Hash passwords securely.
- Authenticate protected routes and authorize every record by the current authenticated user.
- Never trust a client-supplied `user_id`.
- Use parameterized ORM queries and validate all input.
- Protect against SQL injection, XSS, CSRF where applicable, path traversal, insecure file uploads, and IDOR (insecure direct object reference).
- Restrict receipt uploads to safe image types and a sensible maximum size. Generate server-side filenames and store files outside the public static directory. Serve a receipt only after confirming transaction ownership.
- Keep secret keys and DB credentials in environment variables. Include `.env.example` only.
- Configure secure cookies and HTTPS settings for production. Document that HTTPS must be enabled in a deployed environment.
- Avoid logging passwords, reset tokens, auth tokens, private receipt paths, or full private chat context.

### Reliability and correctness

- Transaction creation/edit/deletion and wallet balance changes must be atomic.
- Challenge-break detection must be atomic with the triggering ledger write.
- Allocation validation and creation must be atomic.
- Use database constraints to protect uniqueness and relationships.
- Handle invalid input and unavailable services without crashing the whole app.
- Never delete financial history as a side effect of deleting a category or profile setting.

### Maintainability and compatibility

- Use readable, commented code. Add extra comments for the forecast formula, balance-delta logic, and AI security boundaries.
- Keep shared ledger/budget calculations and chart helpers reusable.
- Keep backend modules and frontend JavaScript organized.
- The UI should render correctly on recent Chrome, Firefox, Edge, and Safari desktop/mobile versions.

## 11. Testing requirements

Write automated tests using pytest (and appropriate Flask test utilities). At minimum, test:

### Authentication and ownership

- Successful registration and login.
- Duplicate email rejection.
- Invalid credentials rejection.
- Protected endpoint requires authentication.
- User A cannot read, edit, delete, or download User B's transaction, forecast, allocation, challenge, chat session, or receipt.

### Ledger and wallet

- Adding inflow increases wallet balance.
- Adding outflow decreases wallet balance.
- Editing amount/type correctly reverses the old effect and applies the new one.
- Deleting a transaction reverses its effect.
- Invalid amount/category/type is rejected.
- Receipt upload validates type/size and enforces ownership.
- Ledger write and cached balance update are atomic.

### Budget and forecast

- Monthly budget and category allocations persist correctly.
- Low-liquidity warning triggers below the configured threshold.
- User with fewer than 14 days of history gets a provisional budget-based forecast.
- User with at least 14 days of history gets a historical-average forecast.
- Daily forecast entries are generated for the remaining month and a month-end summary exists.
- Scheduled expenses are reflected correctly according to the documented formula.
- Editing/deleting a relevant transaction refreshes dependent forecast data.

### Allocations

- Charity and Donation are stored and summarized separately.
- Micro-investment stores `platform_instrument`.
- Allocation above current wallet balance is rejected and does not change any records/balance.
- Concurrent allocation attempts cannot over-allocate the same balance.

### Challenges and milestones

- User can create a challenge with multiple restricted categories.
- Restricted categories are stored in the join table.
- Restricted-category transaction during an active challenge is linked to the challenge and handled according to the documented break rule.
- Unrestricted transaction does not break the challenge.
- Streaks/milestones persist and are not duplicated.

### AI coach

- Relevant finance/app question reaches the guarded coach flow.
- Clearly off-topic query is rejected before SLM generation.
- AI context is built from only the authenticated user's data.
- User cannot access a different user's chat session.
- Model unavailable/timeout returns a labelled safe fallback and does not break the app.
- Model output cannot overwrite calculated financial values or initiate transactions.

Also perform a manual end-to-end smoke test of registration, login, dashboard, adding/editing/deleting a transaction, budget setup, calendar, recurring expense, allocation, challenge, AI chat, logout, and mobile layout.

## 12. Demo data and academic presentation readiness

Provide a safe development seed script that creates:

- A small set of realistic default categories.
- One Student demo user and one Employee demo user, using clearly documented development-only credentials.
- Example budgets and category allocations.
- A realistic but modest set of income/expense transactions spanning enough days to demonstrate a historical forecast.
- At least one upcoming recurring expense.
- Example charity/donation/investment records.
- One active or completed challenge and a few milestones.

Use clearly fictional data. The seed command must be idempotent or must warn before duplicating records. Never seed demo data automatically in production.

The dashboard should look complete with seeded data, but all values must come from the database. Include an option/command to create a fresh demo database.

## 13. Local setup, Docker, and deployment

The project must be straightforward to run from VS Code on a Windows development machine, with commands also documented for macOS/Linux where different.

Provide:

- `requirements.txt` with pinned or reasonably bounded dependencies.
- `.env.example` with all required settings.
- `Dockerfile` for the Flask app.
- `docker-compose.yml` to run the web app and MySQL with persistent database storage and a health check/wait strategy.
- An optional Ollama service/profile or clear host-Ollama instructions. Do not make a large model download an unconditional requirement for basic app startup.
- Database migration/init and seed commands.
- A simple development run command.
- Production deployment notes covering environment variables, persistent upload storage, database backups, HTTPS, secret management, and local SLM resource requirements.

A first-time developer should be able to follow the README without guessing. Include the exact working commands, for example:

```bash
# Create and activate a virtual environment (Windows commands must also be documented)
python -m venv .venv

# Install backend dependencies
pip install -r backend/requirements.txt

# Configure environment
# Copy .env.example to .env and edit credentials

# Start MySQL (or use Docker Compose)
docker compose up -d db

# Apply migrations and seed development data
flask --app backend.run db upgrade
python database/seed.py

# Start the application
python backend/run.py
```

Adjust the commands to the final actual project structure and verify every command. Do not copy these examples blindly if the resulting package uses different paths.

The ZIP must include source files and documentation, not local virtual environments, `node_modules`, model weight files, database dumps with real data, `.env` secrets, cache files, or private uploads. Ensure the ZIP opens correctly and contains one clear top-level project folder.

## 14. Implementation workflow: follow this order

Work in manageable phases and keep the project runnable as you progress:

1. Inspect the SRS and Figma. Extract the requirements and design tokens. Create a requirements checklist.
2. Set up the repository structure, Flask app, configuration, MySQL connection, SQLAlchemy models, migrations, and seed categories.
3. Implement registration, login, password reset, authenticated API, and per-user access control.
4. Implement transaction ledger and cached wallet-balance updates. Test all add/edit/delete cases before proceeding.
5. Implement budget setup, category allocations, dashboard data, and low-liquidity alerts.
6. Implement recurring expenses, calendar, forecast methodology, and forecast persistence.
7. Implement charity, donation, investment tracking, and allocation validation.
8. Implement no-spend challenges, restricted category mapping, streaks, and milestones.
9. Implement local SLM adapter, topic filter, guarded user-specific context, budget audit, chat-session persistence, and fallback behavior.
10. Build the frontend to match Figma and connect every screen to the real APIs.
11. Add responsive behavior, light/dark modes, loading/empty/error/success states, and accessibility improvements.
12. Run automated tests, fix failures, run the end-to-end smoke test, and verify setup commands.
13. Create the ZIP archive and inspect its contents.

Do not spend all the time polishing the dashboard while leaving core backend functionality incomplete. Prioritize a complete, stable end-to-end application, then refine the visual details to match Figma.

## 15. Acceptance checklist: do not finish until these are satisfied

- [ ] All six SRS modules are implemented and connected.
- [ ] Figma screens/assets have been inspected and followed, or any access limitation is honestly documented.
- [ ] Registration, login, logout, and password reset work.
- [ ] Student and Employee persona selection changes the user experience and AI tone.
- [ ] User data is isolated on every API route and in AI context.
- [ ] Transactions can be added, edited, deleted, filtered, and linked to receipts.
- [ ] Wallet balance updates correctly and uses the cached balance field.
- [ ] Budget, category allocation, liquidity target, and threshold warning work.
- [ ] Recurring expenses appear in the calendar and forecast.
- [ ] Forecast has daily points, month-end summary, a documented formula, and a provisional state for fewer than 14 days of history.
- [ ] Charity, Donation, and Investment are separate, and over-balance allocation is rejected.
- [ ] No-Spend Challenge, restricted categories, break detection, streaks, and milestones work.
- [ ] AI uses the local SLM; off-topic questions are filtered; context is user-scoped; fallback is clearly labelled.
- [ ] Chat history is persisted by session.
- [ ] Light/dark mode and responsive layouts work.
- [ ] Important flows have automated tests.
- [ ] README setup commands have been run and verified.
- [ ] ZIP archive exists, opens correctly, and contains the complete source project.

## 16. Final response format after implementation

When the work is complete, report:

1. The path/name of the ZIP file and the project folder.
2. The exact commands to run it in VS Code on Windows.
3. The default local URL.
4. Demo login credentials (development only).
5. How to enable the local AI model and what fallback works without it.
6. A concise module-by-module implementation summary.
7. Tests run and their actual results.
8. Any remaining limitation or unverified item. Do not hide failures or claim untested functionality.

Now begin by inspecting the attached SRS and the supplied Figma design, then implement the complete application and create the verified ZIP archive. Do not stop after writing a plan.

# PROMPT END
