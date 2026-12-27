import { api, setCsrf, initCsrf } from './api.js';
import { icons } from './icons.js';

const $ = (id) => document.getElementById(id);

function newId() {
  return globalThis.crypto?.randomUUID?.() || ('chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 16));
}

const state = {
  user: null,
  page: 'dashboard',
  mode: 'login',
  persona: 'Student',
  data: {},
  month: localDay().slice(0, 7),
  selectedDay: null,
  filter: 'all',
  categoryFilter: '',
  search: '',
  startDate: '',
  endDate: '',
  pageNumber: 1,
  chatSession: newId(),
  chatMessages: [],
  charts: [],
  mobileMenu: false,
};

let searchTimer = null;

const navItems = [
  ['dashboard', icons.home, 'Overview'],
  ['ledger', icons.ledger, 'Transactions'],
  ['budgets', icons.budget, 'Budgets & Goals'],
  ['calendar', icons.calendar, 'Cash Flow Calendar'],
  ['allocations', icons.wealth, 'Wealth & Impact'],
  ['challenges', icons.challenge, 'Challenges'],
  ['insights', icons.insights, 'Spending Insights'],
  ['ai', icons.ai, 'Aurora AI Coach'],
  ['profile', icons.profile, 'Profile & Settings'],
];

const topNames = {
  dashboard: 'Your financial overview',
  ledger: 'Transaction ledger',
  budgets: 'Budget management',
  calendar: 'Cash flow calendar',
  allocations: 'Wealth & impact',
  challenges: 'Challenges & milestones',
  insights: 'Spending insights',
  ai: 'Aurora AI coach',
  profile: 'Profile & settings',
};

const PALETTE = ['#06dda5', '#9457ff', '#ff5981', '#30b8e4', '#ffbb56', '#a3b3d6'];

function localDay() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const money = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d) => {
  if (!d) return '';
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])
  );

const val = (form, name) => new FormData(form).get(name);
const byType = (type) => (state.data.categories || []).filter((c) => c.type === type);

function toast(message, error = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' error' : '');
  el.textContent = message;
  $('toast-container').append(el);
  setTimeout(() => el.remove(), 4600);
}

function formError(e) {
  toast(e?.message || 'An error occurred.', true);
}

function modal(title, content) {
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = content;
  $('modal').classList.remove('hidden');
}

function closeModal() {
  $('modal').classList.add('hidden');
  $('modal-body').innerHTML = '';
}

function btn(text, action = 'transaction', cls = 'primary') {
  return `<button class="button ${cls}" data-action="${action}" type="button">${text}</button>`;
}

function card(title, body, extras = '') {
  return `<section class="card"><div class="card-head"><h3>${title}</h3>${extras}</div>${body}</section>`;
}

function empty(message) {
  return `<div class="empty">${esc(message)}</div>`;
}

function labelInput(label, name, type = 'text', value = '', attributes = '') {
  return `<div class="field"><label for="f_${name}">${label}</label><input id="f_${name}" type="${type}" name="${name}" value="${esc(value)}" ${attributes}></div>`;
}

function pwInput(label, name, placeholder = '••••••••', attributes = 'required') {
  return `<div class="field"><label for="f_${name}">${label}</label><div class="pw-wrap"><input id="f_${name}" type="password" name="${name}" placeholder="${placeholder}" ${attributes}><button type="button" class="pw-toggle" data-pw-toggle="f_${name}" aria-label="Show password">${icons.eye}</button></div></div>`;
}

function selectInput(label, name, options, selected = '') {
  return `<div class="field"><label for="f_${name}">${label}</label><select id="f_${name}" name="${name}">${options
    .map((o) => `<option value="${esc(o[0])}" ${String(o[0]) === String(selected) ? 'selected' : ''}>${esc(o[1])}</option>`)
    .join('')}</select></div>`;
}

function catSelect(kind, id) {
  return selectInput(
    'Category',
    'category_id',
    byType(kind).map((c) => [c.category_id, c.name]),
    id
  );
}

function formatChatMarkdown(text) {
  let html = esc(text || '');
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/(₹[\d,]+(?:\.\d{1,2})?)/g, '<span class="positive num" style="font-weight:700">$1</span>');
  return html;
}

function updateThemeButton() {
  const b = $('theme-toggle-btn');
  if (!b) return;
  const isLight = document.documentElement.classList.contains('light');
  b.innerHTML = isLight ? icons.moon : icons.sun;
  b.title = isLight ? 'Switch to dark theme' : 'Switch to light theme';
}

function updateBellCount(count) {
  const badge = $('bell-count');
  if (!badge) return;
  const n = Number(count || 0);
  badge.textContent = n > 9 ? '9+' : String(n);
  badge.classList.toggle('hidden', n <= 0);
}

/* ---------------- AUTH UI ---------------- */

function authUI() {
  const m = state.mode;
  $('auth-content').innerHTML =
    m === 'login'
      ? `<h2>Welcome back</h2>
         <p class="auth-sub">Log in to your financial universe.</p>
         <form id="form-login">
           ${labelInput('Email address', 'email', 'email', '', 'placeholder="name@company.com" required autocomplete="email"')}
           ${pwInput('Password', 'password', '••••••••', 'required autocomplete="current-password"')}
           <div style="text-align:right;margin:-8px 0 16px">
             <button class="text-button" type="button" data-auth="forgot">Forgot password?</button>
           </div>
           <button class="button primary full" type="submit">Sign in <span>↗</span></button>
         </form>
         <div class="demo-box">
           <div class="demo-box-label">Quick Demo Access</div>
           <div class="demo-btn-row">
             <button class="button small secondary" type="button" data-demo="student@aurora.demo">${icons.grad} Student Demo</button>
             <button class="button small green" type="button" data-demo="employee@aurora.demo">${icons.briefcase} Employee Demo</button>
           </div>
         </div>
         <p class="auth-switch">New to Aurora? <button type="button" data-auth="register">Create account</button></p>`
      : m === 'register'
      ? `<div class="smallcap">STEP 1 OF 2 · PERSONA & ACCOUNT</div>
         <h2>Begin your journey.</h2>
         <p class="auth-sub">Which profile matches your financial life?</p>
         <div class="persona-grid">
           <button type="button" class="persona ${state.persona === 'Student' ? 'selected' : ''}" data-persona="Student">
             <span class="persona-emoji">${icons.grad}</span>
             <b>Student</b>
             <small>Allowance, stipend and daily expenses.</small>
           </button>
           <button type="button" class="persona ${state.persona === 'Employee' ? 'selected' : ''}" data-persona="Employee">
             <span class="persona-emoji">${icons.briefcase}</span>
             <b>Employee</b>
             <small>Salary, savings and wealth goals.</small>
           </button>
         </div>
         <form id="form-register">
           ${labelInput('Full name', 'name', 'text', '', 'required maxlength="120" placeholder="Alex Morgan"')}
           ${labelInput('Email address', 'email', 'email', '', 'required placeholder="alex@example.com"')}
           ${pwInput('Password (at least 8 characters)', 'password', 'Create a strong password', 'required minlength="8"')}
           <div class="field-row">
             ${selectInput('Primary source', 'primary_income_source', [
               ['Family Support', 'Family Support'],
               ['Full-time Job', 'Full-time Job'],
               ['Freelance', 'Freelance'],
               ['Scholarship', 'Scholarship'],
               ['Other', 'Other'],
             ], state.persona === 'Employee' ? 'Full-time Job' : 'Family Support')}
             ${selectInput('Income type', 'income_type', [
               ['Allowance', 'Allowance'],
               ['Salary', 'Salary'],
               ['Stipend', 'Stipend'],
               ['Freelance', 'Freelance'],
               ['Part-time', 'Part-time'],
             ], state.persona === 'Employee' ? 'Salary' : 'Allowance')}
           </div>
           <button class="button primary full" type="submit">Create account <span>↗</span></button>
         </form>
         <p class="auth-switch">Already a member? <button type="button" data-auth="login">Sign in</button></p>`
      : m === 'forgot'
      ? `<h2>Reset your password.</h2>
         <p class="auth-sub">For this local lab build, the reset link is printed in the backend terminal.</p>
         <form id="form-forgot">
           ${labelInput('Account email', 'email', 'email', '', 'required placeholder="you@example.com"')}
           <button class="button primary full" type="submit">Request reset link</button>
         </form>
         <p class="auth-switch"><button type="button" data-auth="login">Back to sign in</button></p>`
      : `<h2>Choose a new password.</h2>
         <p class="auth-sub">Reset your Aurora Finance login.</p>
         <form id="form-reset">
           ${pwInput('New password (min 8 chars)', 'password', 'New password', 'required minlength="8"')}
           <button class="button primary full" type="submit">Update password</button>
         </form>
         <p class="auth-switch"><button type="button" data-auth="login">Back to sign in</button></p>`;
}

/* ---------------- NAVIGATION ---------------- */

function nav() {
  $('nav').innerHTML = navItems
    .map(
      ([id, ic, name]) =>
        `<button type="button" class="nav-link ${state.page === id ? 'active' : ''}" data-page="${id}">
          <span class="nav-glyph">${ic}</span><span>${name}</span>
        </button>`
    )
    .join('');

  $('bottom-nav').innerHTML = navItems
    .filter((x) => ['dashboard', 'ledger', 'calendar', 'challenges', 'ai'].includes(x[0]))
    .map(
      ([id, ic, name]) =>
        `<button type="button" data-page="${id}" class="${state.page === id ? 'active' : ''}">
          <span class="nav-glyph">${ic}</span><span>${name.split(' ')[0]}</span>
        </button>`
    )
    .join('');

  $('page-title').textContent = topNames[state.page] || 'Overview';
  $('top-avatar').textContent =
    state.user?.name
      ?.split(' ')
      .map((s) => s[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'AF';
  $('today-label').textContent = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  updateThemeButton();
}

function showApp() {
  if (!state.user) return;
  $('auth-screen').classList.add('hidden');
  $('shell').classList.remove('hidden');
  nav();
  navigate(state.page);
}

function showAuth() {
  state.user = null;
  $('shell').classList.add('hidden');
  $('auth-screen').classList.remove('hidden');
  authUI();
}

function ledgerQuery() {
  const p = new URLSearchParams({ page: String(state.pageNumber), page_size: '20' });
  if (state.filter !== 'all') p.set('type', state.filter);
  if (state.categoryFilter) p.set('category_id', state.categoryFilter);
  if (state.search.trim()) p.set('search', state.search.trim());
  if (state.startDate) p.set('start', state.startDate);
  if (state.endDate) p.set('end', state.endDate);
  return p.toString();
}

async function loadData(page) {
  const targets = {
    dashboard: [['summary', '/dashboard/summary']],
    ledger: [['transactions', `/transactions?${ledgerQuery()}`], ['categories', '/categories']],
    budgets: [['budget', '/budgets'], ['summary', '/dashboard/summary'], ['categories', '/categories']],
    calendar: [['calendar', '/calendar?month=' + state.month], ['recurring', '/recurring-expenses'], ['categories', '/categories']],
    allocations: [['allocations', '/allocations'], ['allocationSummary', '/allocations/summary'], ['summary', '/dashboard/summary']],
    challenges: [['challenges', '/challenges'], ['milestones', '/milestones'], ['categories', '/categories']],
    insights: [['summary', '/dashboard/summary'], ['transactions', '/transactions?page_size=100'], ['categories', '/categories']],
    ai: [['aiStatus', '/ai/status'], ['sessions', '/ai/sessions']],
    profile: [['profile', '/profile'], ['categories', '/categories'], ['notifications', '/notifications']],
  };
  const tasks = targets[page] || [];
  const loaded = await Promise.all(tasks.map(([, path]) => api(path)));
  tasks.forEach(([name], index) => {
    state.data[name] = loaded[index];
  });
  if (state.data.summary?.unread_notifications !== undefined) {
    updateBellCount(state.data.summary.unread_notifications);
  } else if (state.data.notifications) {
    updateBellCount(state.data.notifications.filter((n) => !n.is_read).length);
  }
}

async function navigate(page) {
  state.page = page;
  state.charts.forEach((chart) => chart?.destroy());
  state.charts = [];
  nav();
  $('shell').classList.remove('menu-open');
  $('content').innerHTML = `<div class="card muted">Loading your ${esc(page)} workspace…</div>`;
  try {
    await loadData(page);
    renderPage();
  } catch (e) {
    $('content').innerHTML = `<div class="info-banner negative">${esc(e.message)}</div>${btn('Retry', 'retry', 'secondary')}`;
  }
}

function renderPage() {
  const pages = {
    dashboard: dashboardUI,
    ledger: ledgerUI,
    budgets: budgetsUI,
    calendar: calendarUI,
    allocations: allocationsUI,
    challenges: challengesUI,
    insights: insightsUI,
    ai: aiUI,
    profile: profileUI,
  };
  $('content').innerHTML = pages[state.page]();
  if (state.page === 'dashboard' || state.page === 'insights' || state.page === 'allocations') {
    requestAnimationFrame(drawCharts);
  }
  if (state.page === 'ai') {
    const scroll = $('chat-scroll');
    if (scroll) scroll.scrollTop = scroll.scrollHeight;
  }
}

/* ---------------- SHARED FRAGMENTS ---------------- */

function txRow(t, actions = false) {
  return `
    <div class="list-item">
      <span class="tx-icon ${t.type}">${t.type === 'inflow' ? icons.upRight : icons.downLeft}</span>
      <span class="list-item-main">
        <b>${esc(t.note || t.category)}</b>
        <small>${esc(t.category)} · ${fmtDate(t.date)}${t.challenge_id ? ' · <span class="negative">Challenge break</span>' : ''}</small>
      </span>
      <span class="amount ${t.type === 'inflow' ? 'positive' : 'negative'}">${t.type === 'inflow' ? '+' : '−'} ${money(t.amount)}</span>
      ${
        actions || t.receipt
          ? `<span class="tx-actions">
               ${t.receipt ? `<button type="button" class="action-btn" data-view-receipt="${t.transaction_id}" title="View receipt">${icons.receipt} Receipt</button>` : ''}
               ${actions ? `<button type="button" class="action-btn" data-edit-tx="${t.transaction_id}" title="Edit">${icons.edit}</button>
                            <button type="button" class="action-btn danger" data-delete-tx="${t.transaction_id}" aria-label="Delete transaction" title="Delete">${icons.trash}</button>` : ''}
             </span>`
          : ''
      }
    </div>`;
}

function spendBars(summary) {
  const b = summary.budget || {};
  const base = Math.max(b.planned_budget || 0, summary.expenses || 0, 1);
  const rows = summary.category_spending || [];
  return rows.length
    ? rows
        .slice(0, 6)
        .map(
          (s, i) => `
          <div class="budget-row">
            <div class="progress-labels">
              <b>${esc(s.name)}</b>
              <strong>${money(s.amount)} <span class="muted tiny">(${summary.expenses ? Math.round((s.amount / summary.expenses) * 100) : 0}%)</span></strong>
            </div>
            <div class="progress ${i % 3 === 1 ? 'purple' : ''}">
              <span style="width:${Math.min(100, (s.amount / base) * 100)}%"></span>
            </div>
          </div>`
        )
        .join('')
    : empty('Add expenses to see your spending breakdown.');
}

/* ---------------- PAGES ---------------- */

function dashboardUI() {
  const s = state.data.summary || {};
  const f = s.forecast || {};
  const b = s.budget || {};
  const ch = s.active_challenge;
  const progress = b.planned_budget ? Math.round((s.expenses / b.planned_budget) * 100) : 0;
  const goal = b.liquidity_pool_target ? Math.min(100, (s.balance / b.liquidity_pool_target) * 100) : 0;
  const greeting = new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening';

  return `
    <div class="page-head">
      <div>
        <h2>Good ${greeting}, ${esc(state.user.name.split(' ')[0])} <span class="positive">✦</span></h2>
        <p>Your money at a glance. Track live cash flow, runway, and goals.</p>
      </div>
      <div class="quick-actions">
        ${btn(`${icons.plus} Add transaction`, 'transaction', 'primary')}
        ${btn(`${icons.ai} Budget audit`, 'go-ai-audit', 'secondary')}
      </div>
    </div>

    ${
      s.low_liquidity
        ? `<div class="info-banner warn">
             <span>⚠ <strong>Low Liquidity Alert:</strong> Your wallet (${money(s.balance)}) is below your ${money(b.liquidity_pool_min_threshold)} safety threshold.</span>
             <button type="button" class="button small" data-page="budgets">Adjust threshold</button>
           </div>`
        : ''
    }

    <div class="dashboard-grid">
      <div class="stack">
        <section class="card hero">
          <div class="hero-top">
            <span class="hero-kicker">Available wallet balance</span>
            <div class="hero-pills">
              ${s.income > 0 ? `<span class="tag ${s.savings_rate >= 0 ? 'green' : 'red'}">${s.savings_rate >= 0 ? '+' : ''}${s.savings_rate}% savings rate</span>` : ''}
              <span class="trend-pill"><span class="pulse-dot"></span> LIVE LEDGER</span>
            </div>
          </div>
          <h2>${money(s.balance)}</h2>
          <div class="tiny muted">Synced in real time from verified income, expenses & allocations</div>
          <svg class="balance-art" viewBox="0 0 300 110" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="aurora-fill" x1="0" y1="0" x2="0" y2="1">
                <stop stop-color="#06dda5" stop-opacity=".28"/>
                <stop offset="1" stop-color="#06dda5" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <path d="M0 78Q35 44 65 55T130 36T205 33T300 6V110H0Z" fill="url(#aurora-fill)"/>
            <path d="M0 78Q35 44 65 55T130 36T205 33T300 6" fill="none" stroke="#06dda5" stroke-width="3"/>
          </svg>
          <div class="stat-grid">
            <div class="stat-card">
              <small><span class="positive">${icons.upRight}</span> Monthly income</small>
              <strong class="positive">${money(s.income)}</strong>
            </div>
            <div class="stat-card">
              <small><span class="negative">${icons.downLeft}</span> Monthly spending</small>
              <strong class="negative">${money(s.expenses)}</strong>
            </div>
          </div>
        </section>

        ${card(
          'Cash flow runway',
          `<div class="chart-wrap"><canvas id="runwayChart" aria-label="Projected balance line chart"></canvas></div>
           <div class="metrics-grid">
             <div class="metric"><div class="metric-label">Projected month-end</div><div class="metric-value ${f.projected_month_end >= 0 ? 'positive' : 'negative'}" style="font-size:17px">${money(f.projected_month_end)}</div></div>
             <div class="metric"><div class="metric-label">Daily net burn</div><div class="metric-value" style="font-size:17px">${money(f.daily_burn_rate)}</div></div>
             <div class="metric"><div class="metric-label">Forecast basis</div><div class="metric-value" style="font-size:16px">${f.is_provisional ? 'Provisional' : '30-Day History'}</div></div>
           </div>
           <p class="tiny muted" style="margin:12px 0 0">${esc(f.method || 'Deterministic projection')} · ${s.recurring_count || 0} active scheduled bill(s).</p>`,
          `<span class="tag ${f.is_provisional ? 'purple' : 'green'}">${f.is_provisional ? 'PROVISIONAL' : 'MODEL ACTIVE'}</span>`
        )}

        ${card(
          'Recent transactions',
          (s.recent || []).length ? s.recent.map((t) => txRow(t)).join('') : empty('No transactions yet. Add your first entry.'),
          `<button type="button" class="text-button" data-page="ledger">View all ↗</button>`
        )}
      </div>

      <div class="stack">
        ${card(
          'Spending breakdown',
          `<div class="spending-row">
             <div class="chart-wrap sm">
               <canvas id="spendingChart" aria-label="Spending category chart"></canvas>
               <div class="chart-center-label"><small>Total</small><strong>${money(s.expenses)}</strong></div>
             </div>
             <div class="legend-list">
               ${
                 (s.category_spending || [])
                   .slice(0, 5)
                   .map(
                     (a, i) => `
                     <div class="legend-item">
                       <span><i class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(a.name)}</span>
                       <b>${s.expenses ? Math.round((a.amount / s.expenses) * 100) : 0}%</b>
                     </div>`
                   )
                   .join('') || '<span class="muted tiny">No category data yet</span>'
               }
             </div>
           </div>`,
          `<span class="chip">THIS MONTH</span>`
        )}

        ${card(
          'Monthly budget',
          `<div class="progress-labels"><span>Used ${money(s.expenses)}</span><strong>${progress}%</strong></div>
           <div class="progress ${progress > 100 ? 'red' : progress >= 80 ? 'yellow' : ''}">
             <span style="width:${Math.min(progress, 100)}%"></span>
           </div>
           <div class="progress-labels"><span>Planned budget</span><strong>${money(b.planned_budget)}</strong></div>
           <div style="margin-top:14px">${btn('Manage budget', 'go-budgets', 'secondary')}</div>`
        )}

        ${card(
          'Emergency fund target',
          `<div class="metric-value positive" style="font-size:24px">${money(s.balance)}</div>
           <div class="progress-labels"><span>Target ${money(b.liquidity_pool_target)}</span><strong>${Math.max(0, Math.round(goal))}%</strong></div>
           <div class="progress purple"><span style="width:${Math.max(0, goal)}%"></span></div>`,
          `<span class="tag green">LIQUIDITY</span>`
        )}

        ${
          ch
            ? `<section class="challenge-card">
                 <div class="card-head"><h3>${icons.flame} Active Streak</h3><span class="tag green">DAY ${ch.current_streak}/${ch.duration}</span></div>
                 <p class="tiny muted" style="margin-bottom:10px">Avoiding: ${esc((ch.categories || []).join(', ') || 'Selected categories')}</p>
                 <div class="progress"><span style="width:${Math.min(100, (ch.current_streak / ch.duration) * 100)}%"></span></div>
                 <div style="margin-top:12px">${btn('View quest', 'go-challenges', 'green small')}</div>
               </section>`
            : card(
                'Smart actions',
                `<div class="quick-actions">
                   ${btn(`${icons.calendar} Calendar`, 'go-calendar', 'secondary small')}
                   ${btn(`${icons.challenge} Start challenge`, 'go-challenges', 'secondary small')}
                   ${btn(`${icons.wealth} Allocate`, 'allocation', 'green small')}
                 </div>`
              )
        }
      </div>
    </div>`;
}

function ledgerUI() {
  const list = state.data.transactions || { items: [], total: 0, page: 1, filtered_inflow: 0, filtered_outflow: 0 };
  const cats = state.data.categories || [];
  const filteredCats = state.filter === 'inflow'
    ? cats.filter((c) => c.type === 'income')
    : state.filter === 'outflow'
    ? cats.filter((c) => c.type === 'expense')
    : cats.filter((c) => c.type === 'income' || c.type === 'expense');
  const net = (list.filtered_inflow || 0) - (list.filtered_outflow || 0);
  const exportUrl = `/api/v1/transactions/export?${ledgerQuery()}`;

  return `
    <div class="page-head">
      <div>
        <h2>Every rupee, accounted for.</h2>
        <p>Search, filter, attach receipts, and export your verified ledger.</p>
      </div>
      <div class="quick-actions">
        <a class="button secondary" href="${exportUrl}">${icons.download} Export CSV</a>
        ${btn(`${icons.plus} New transaction`, 'transaction', 'primary')}
      </div>
    </div>

    <div class="ledger-summary-strip">
      <div class="metric"><div class="metric-label">Filtered inflow</div><div class="metric-value positive">+${money(list.filtered_inflow)}</div></div>
      <div class="metric"><div class="metric-label">Filtered outflow</div><div class="metric-value negative">−${money(list.filtered_outflow)}</div></div>
      <div class="metric"><div class="metric-label">Net cash flow</div><div class="metric-value ${net >= 0 ? 'positive' : 'negative'}">${net >= 0 ? '+' : '−'}${money(Math.abs(net))}</div></div>
    </div>

    ${card(
      'Transaction history',
      `<div class="filter-bar">
         <div class="seg-tabs" role="tablist" aria-label="Transaction type filter">
           <button type="button" class="seg-tab ${state.filter === 'all' ? 'active' : ''}" data-tx-type="all">All</button>
           <button type="button" class="seg-tab inflow ${state.filter === 'inflow' ? 'active' : ''}" data-tx-type="inflow">Income</button>
           <button type="button" class="seg-tab outflow ${state.filter === 'outflow' ? 'active' : ''}" data-tx-type="outflow">Expenses</button>
         </div>
         <div class="search-box">
           ${icons.search}
           <input id="tx-search" type="search" value="${esc(state.search)}" placeholder="Search notes (e.g., cafe, rent, salary)…" aria-label="Search transaction notes">
         </div>
         <select id="tx-cat-filter" aria-label="Filter by category">
           <option value="">All categories</option>
           ${filteredCats.map((c) => `<option value="${c.category_id}" ${String(state.categoryFilter) === String(c.category_id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
         </select>
         <input type="date" id="tx-start" value="${esc(state.startDate)}" title="Start date" aria-label="Start date">
         <input type="date" id="tx-end" value="${esc(state.endDate)}" title="End date" aria-label="End date">
         ${state.search || state.categoryFilter || state.startDate || state.endDate || state.filter !== 'all' ? `<button type="button" class="button small" data-action="reset-filters">Clear</button>` : ''}
       </div>

       ${list.items.length ? list.items.map((t) => txRow(t, true)).join('') : empty('No matching transactions found. Try adjusting filters or add a new entry.')}

       <div class="pagination">
         <span>Page ${list.page} · ${list.total} matching record(s)</span>
         <div class="quick-actions">
           <button type="button" class="button small" data-action="prev-tx" ${state.pageNumber <= 1 ? 'disabled' : ''}>Previous</button>
           <button type="button" class="button small" data-action="next-tx" ${state.pageNumber * 20 >= list.total ? 'disabled' : ''}>Next</button>
         </div>
       </div>`,
      `<span class="tag purple">${list.total} RECORDS</span>`
    )}`;
}

function budgetsUI() {
  const s = state.data.summary || {};
  const b = state.data.budget || {};
  const spent = s.expenses || 0;
  const pct = b.planned_budget ? (spent / b.planned_budget) * 100 : 0;
  const spentByCat = b.spent_by_category || {};
  const allocs = b.allocations || [];
  const today = new Date();
  const daysLeft = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate();

  return `
    <div class="page-head">
      <div>
        <h2>Give your goals a plan.</h2>
        <p>Set monthly limits, track live category caps, and guard your safety net.</p>
      </div>
      <span class="tag purple">${esc(b.month || state.month)} · ${daysLeft} DAYS LEFT</span>
    </div>

    <div class="metrics-grid section-spacing" style="margin-top:0">
      <div class="metric"><div class="metric-label">Monthly budget</div><div class="metric-value">${money(b.planned_budget)}</div></div>
      <div class="metric"><div class="metric-label">Recorded spending</div><div class="metric-value negative">${money(spent)}</div></div>
      <div class="metric"><div class="metric-label">Budget remaining</div><div class="metric-value ${(b.planned_budget || 0) - spent >= 0 ? 'positive' : 'negative'}">${money((b.planned_budget || 0) - spent)}</div></div>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Budget planner</h3><span class="tag purple">EDITABLE</span></div>
        <form id="form-budget">
          ${labelInput('Month', 'month', 'month', b.month || state.month, 'required')}
          ${labelInput('Planned monthly spending (₹)', 'planned_budget', 'number', b.planned_budget, 'required min="0" step="0.01"')}
          <div class="field-row">
            ${labelInput('Emergency fund target (₹)', 'liquidity_pool_target', 'number', b.liquidity_pool_target, 'min="0" step="0.01"')}
            ${labelInput('Low-wallet warning (₹)', 'liquidity_pool_min_threshold', 'number', b.liquidity_pool_min_threshold, 'min="0" step="0.01"')}
          </div>
          <div class="small-section-head"><h3>Category caps (₹)</h3><span class="muted tiny">Optional per-category limits</span></div>
          ${byType('expense')
            .map((c) => {
              const a = allocs.find((x) => x.category_id === c.category_id);
              return `<div class="field-row"><div class="field" style="justify-content:center;font-weight:600">${esc(c.name)}</div>${labelInput('Limit ₹', 'cat_' + c.category_id, 'number', a?.allocated_amount || 0, 'min="0" step="0.01"')}</div>`;
            })
            .join('')}
          <button class="button primary full" type="submit">Save budget plan</button>
        </form>
      </section>

      <div class="stack">
        ${card(
          'Overall budget usage',
          `<div style="font-size:36px;font-weight:800" class="num ${pct > 100 ? 'negative' : ''}">${Math.round(pct)}%</div>
           <div class="progress ${pct > 100 ? 'red' : pct >= 80 ? 'yellow' : ''}" style="height:12px;margin:12px 0">
             <span style="width:${Math.min(100, pct)}%"></span>
           </div>
           <p class="muted">${pct > 100 ? 'You have exceeded your planned monthly budget.' : 'This month’s spending relative to your configured budget.'}</p>`
        )}

        ${card(
          'Live category caps',
          (() => {
            const capped = byType('expense')
              .map((c) => {
                const cap = allocs.find((a) => a.category_id === c.category_id)?.allocated_amount || 0;
                const used = spentByCat[c.category_id] || 0;
                return { name: c.name, cap, used };
              })
              .filter((r) => r.cap > 0 || r.used > 0);
            if (!capped.length) return empty('Set category limits or add expenses to monitor caps.');
            return capped
              .map((r) => {
                const ratio = r.cap > 0 ? (r.used / r.cap) * 100 : 0;
                const cls = ratio >= 100 ? 'red' : ratio >= 75 ? 'yellow' : '';
                const badge = r.cap === 0 ? 'NO CAP' : ratio >= 100 ? 'OVER CAP' : ratio >= 75 ? 'NEARING' : 'ON TRACK';
                const tagCls = r.cap === 0 ? '' : ratio >= 100 ? 'red' : ratio >= 75 ? 'yellow' : 'green';
                return `
                  <div class="budget-row">
                    <div class="progress-labels">
                      <b>${esc(r.name)} <span class="tag ${tagCls}" style="margin-left:6px">${badge}</span></b>
                      <strong>${money(r.used)} ${r.cap > 0 ? `/ ${money(r.cap)}` : ''}</strong>
                    </div>
                    <div class="progress ${cls}"><span style="width:${r.cap > 0 ? Math.min(100, ratio) : 100}%"></span></div>
                  </div>`;
              })
              .join('');
          })()
        )}

        ${card(
          'Emergency fund',
          `<div class="metric-value positive" style="font-size:24px">${money(s.balance)}</div>
           <p class="muted tiny">Tracked wallet balance relative to your safety goal</p>
           <div class="progress purple"><span style="width:${Math.max(0, Math.min(100, (s.balance / Math.max(1, b.liquidity_pool_target)) * 100))}%"></span></div>
           <div class="progress-labels"><span>Safety minimum ${money(b.liquidity_pool_min_threshold)}</span><strong>Goal ${money(b.liquidity_pool_target)}</strong></div>`
        )}
      </div>
    </div>`;
}

function calendarUI() {
  const r = state.data.calendar || { days: [] };
  const byday = Object.fromEntries(r.days.map((d) => [d.date, d]));
  const [y, m] = state.month.split('-').map(Number);
  const max = new Date(y, m, 0).getDate();
  const first = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < first; i++) cells.push('<div class="calendar-day off"></div>');
  for (let d = 1; d <= max; d++) {
    const dt = `${state.month}-${String(d).padStart(2, '0')}`;
    const info = byday[dt] || {};
    cells.push(`
      <button type="button" class="calendar-day ${dt === localDay() ? 'is-today' : ''} ${state.selectedDay === dt ? 'selected' : ''}" data-cal-day="${dt}" title="Click to view ${dt}">
        <span class="day-number">${d}</span>
        ${info.inflow ? `<div class="day-amount positive">+${money(info.inflow)}</div>` : ''}
        ${info.outflow ? `<div class="day-amount negative">−${money(info.outflow)}</div>` : ''}
        ${info.scheduled ? `<div class="day-amount warning">◷ ${money(info.scheduled)}</div>` : ''}
      </button>`);
  }

  const f = r.forecast || {};
  const selectedInfo = state.selectedDay ? byday[state.selectedDay] : null;

  return `
    <div class="page-head">
      <div>
        <h2>Plan beyond today.</h2>
        <p>Click any date to inspect cash flow or schedule recurring bills.</p>
      </div>
      ${btn(`${icons.plus} Schedule a bill`, 'recurring', 'primary')}
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-head">
          <h3>Financial calendar</h3>
          <div class="cal-controls">
            <button type="button" class="icon-button" data-cal-shift="-1" aria-label="Previous month">${icons.chevLeft}</button>
            <input type="month" class="input" style="max-width:150px" id="calendar-month" value="${state.month}" aria-label="Calendar month">
            <button type="button" class="icon-button" data-cal-shift="1" aria-label="Next month">${icons.chevRight}</button>
          </div>
        </div>
        <div class="calendar-grid">
          ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="cal-weekday">${d}</div>`).join('')}
          ${cells.join('')}
        </div>
        <div class="quick-actions" style="margin-top:16px">
          <span class="tag green">● Inflow</span>
          <span class="tag red">● Outflow</span>
          <span class="tag yellow">◷ Scheduled bill</span>
        </div>
      </section>

      <div class="stack">
        ${
          state.selectedDay
            ? card(
                `Activity on ${fmtDate(state.selectedDay)}`,
                `${
                  selectedInfo?.items?.length
                    ? selectedInfo.items
                        .map(
                          (it) => `
                        <div class="list-item">
                          <span class="tx-icon ${it.kind}">${it.kind === 'inflow' ? icons.upRight : it.kind === 'scheduled' ? icons.calendar : icons.downLeft}</span>
                          <span class="list-item-main">
                            <b>${esc(it.title)}</b>
                            <small>${esc(it.category)}${it.pattern ? ' · ' + esc(it.pattern) : ''}</small>
                          </span>
                          <span class="amount ${it.kind === 'inflow' ? 'positive' : it.kind === 'scheduled' ? 'warning' : 'negative'}">${it.kind === 'inflow' ? '+' : '−'} ${money(it.amount)}</span>
                        </div>`
                        )
                        .join('')
                    : empty('No transactions or bills scheduled for this date.')
                }
                <div class="quick-actions" style="margin-top:14px">
                  <button type="button" class="button small primary" data-add-on-date="${state.selectedDay}">${icons.plus} Log transaction</button>
                  <button type="button" class="button small secondary" data-bill-on-date="${state.selectedDay}">${icons.calendar} Schedule bill</button>
                </div>`
              )
            : ''
        }

        ${card(
          'Your cash runway',
          f.projected_month_end !== undefined
            ? `<div class="metric-label muted">Estimated month-end balance</div>
               <div class="metric-value ${f.projected_month_end >= 0 ? 'positive' : 'negative'}" style="font-size:30px;margin:6px 0">${money(f.projected_month_end)}</div>
               <div class="label-line">
                 <span class="tag ${f.is_provisional ? 'purple' : 'green'}">${f.is_provisional ? 'PROVISIONAL' : 'HISTORY-BASED'}</span>
                 <span class="num">Daily burn ${money(f.daily_burn_rate)}</span>
               </div>
               <p class="muted tiny" style="margin:14px 0 0">${esc(f.method || '')} · Forecasts are deterministic estimates.</p>`
            : empty('Switch back to the current month to view live runway projections.')
        )}

        ${card(
          'Scheduled expenses',
          (state.data.recurring || []).length
            ? state.data.recurring
                .map(
                  (rec) => `
                  <div class="list-item">
                    <span class="tx-icon scheduled">${icons.calendar}</span>
                    <span class="list-item-main">
                      <b>${esc(rec.note || rec.category)}</b>
                      <small>${fmtDate(rec.due_date)} · ${esc(rec.recurrence_pattern)} · <span class="${rec.is_active ? 'positive' : 'muted'}">${rec.is_active ? 'Active' : 'Paused'}</span></small>
                    </span>
                    <b class="negative num">${money(rec.amount)}</b>
                    <span class="tx-actions">
                      <button type="button" class="action-btn" data-edit-recurring="${rec.recurring_id}">Edit</button>
                    </span>
                  </div>`
                )
                .join('')
            : empty('Add a subscription, rent payment, or upcoming bill.')
        )}
      </div>
    </div>`;
}

function allocationsUI() {
  const summary = state.data.allocationSummary || { totals: {}, count: 0 };
  const items = state.data.allocations || [];
  const totalAllocated = Object.values(summary.totals).reduce((a, b) => a + b, 0);
  const labels = [
    ['charity', icons.wealth, 'Charity', 'Recurring community support'],
    ['donation', icons.wealth, 'Donation', 'One-time giving'],
    ['investment', icons.insights, 'Investment', 'Micro-investment log'],
  ];

  return `
    <div class="page-head">
      <div>
        <h2>Money with meaning.</h2>
        <p>Track mindful contributions and investments against your wallet safely.</p>
      </div>
      ${btn(`${icons.plus} New allocation`, 'allocation', 'primary')}
    </div>

    <div class="grid-3 section-spacing">
      ${labels
        .map(
          ([key, ic, name, desc]) => `
          <section class="card">
            <div class="card-head"><h3><span class="positive">${ic}</span> ${name}</h3></div>
            <div class="metric-value num" style="font-size:27px">${money(summary.totals[key])}</div>
            <div class="muted tiny" style="margin-top:4px">${desc}</div>
          </section>`
        )
        .join('')}
    </div>

    <div class="grid-2">
      ${card(
        'Allocation impact',
        `<div class="spending-row">
           <div class="chart-wrap sm">
             <canvas id="allocChart" aria-label="Allocation split chart"></canvas>
             <div class="chart-center-label"><small>Allocated</small><strong>${money(totalAllocated)}</strong></div>
           </div>
           <div style="display:grid;gap:12px">
             ${labels
               .map(([key, , name]) => {
                 const pct = totalAllocated ? (summary.totals[key] / totalAllocated) * 100 : 0;
                 return `<div class="budget-row"><div class="progress-labels"><span>${name}</span><strong>${Math.round(pct)}%</strong></div><div class="progress ${key === 'donation' ? 'purple' : key === 'investment' ? '' : 'yellow'}"><span style="width:${pct}%"></span></div></div>`;
               })
               .join('')}
           </div>
         </div>
         <p class="tiny muted" style="margin:16px 0 0">Allocations are protected by an atomic wallet-balance guard so you never over-allocate.</p>`
      )}

      ${card(
        'Allocation history',
        items.length
          ? items
              .map(
                (a) => `
                <div class="list-item">
                  <span class="tx-icon">${a.type === 'investment' ? icons.insights : icons.wealth}</span>
                  <span class="list-item-main">
                    <b>${esc(a.type[0].toUpperCase() + a.type.slice(1))}${a.platform_instrument ? ' · ' + esc(a.platform_instrument) : ''}</b>
                    <small>${fmtDate(a.date)}${a.note ? ' · ' + esc(a.note) : ''}</small>
                  </span>
                  <b class="negative num">${money(a.amount)}</b>
                  <button type="button" class="action-btn danger" data-delete-allocation="${a.allocation_id}" title="Delete & refund to wallet">${icons.trash}</button>
                </div>`
              )
              .join('')
          : empty('No allocations recorded yet.')
      )}
    </div>`;
}

function challengesUI() {
  const ch = state.data.challenges || [];
  const awards = state.data.milestones || [];
  const active = ch.find((x) => x.status === 'active');
  const exp = byType('expense');
  const awardMap = new Map(awards.map((a) => [a.threshold, a]));
  const tiers = [
    [3, '3-Day Discipline', 'First 72 hours clean'],
    [7, '7-Day Discipline', 'One full week streak'],
    [14, '14-Day Discipline', 'Two weeks of focus'],
    [30, '30-Day Discipline', 'Monthly mastery'],
  ];

  return `
    <div class="page-head">
      <div>
        <h2>Build habits that last.</h2>
        <p>Start a no-spend challenge, defend your streak, and unlock discipline badges.</p>
      </div>
      <span class="tag green">✦ GAMIFIED</span>
    </div>

    <div class="grid-2">
      <div class="stack">
        ${
          active
            ? `<section class="challenge-card">
                 <div class="card-head">
                   <h3>${icons.flame} Active No-Spend Challenge</h3>
                   <span class="tag green">ACTIVE</span>
                 </div>
                 <div class="metric-value positive num" style="font-size:38px">${active.current_streak} <span class="muted" style="font-size:15px">of ${active.duration} days</span></div>
                 <p class="muted" style="margin:6px 0 12px">Avoid spending in: <strong>${esc((active.restricted_categories || []).map((c) => c.name).join(', ') || 'Selected categories')}</strong> through ${fmtDate(active.end_date)}.</p>
                 <div class="progress" style="height:11px"><span style="width:${Math.min(100, (active.current_streak / active.duration) * 100)}%"></span></div>
                 <div class="progress-labels"><span>${active.current_streak}/${active.duration} days complete</span><strong>${Math.round((active.current_streak / active.duration) * 100)}%</strong></div>
                 <div style="margin-top:14px">
                   <button type="button" class="button small danger" data-end-challenge="${active.challenge_id}">End challenge</button>
                 </div>
               </section>`
            : card(
                'Start your next challenge',
                `<p class="muted">Select discretionary spending categories to avoid. Logged purchases in those categories will break the challenge.</p>
                 <form id="form-challenge">
                   <div class="field-row">
                     ${labelInput('Starting date', 'start_date', 'date', localDay(), 'required')}
                     ${selectInput('Duration', 'duration', [[3, '3 days'], [7, '7 days'], [14, '14 days'], [21, '21 days'], [30, '30 days']], 7)}
                   </div>
                   <div class="field">
                     <label>Categories to avoid</label>
                     <div class="pill-list">
                       ${exp.map((c) => `<label class="pill-check"><input type="checkbox" name="restricted_category" value="${c.category_id}">${esc(c.name)}</label>`).join('')}
                     </div>
                   </div>
                   <button class="button primary full" type="submit">Begin my challenge</button>
                 </form>`
              )
        }

        ${card(
          'Challenge history',
          ch.length
            ? ch
                .map(
                  (c) => `
                  <div class="list-item">
                    <span class="tx-icon ${c.status === 'failed' ? 'outflow' : 'inflow'}">${icons.challenge}</span>
                    <span class="list-item-main">
                      <b>${c.duration}-day No-Spend Challenge</b>
                      <small>${fmtDate(c.start_date)} – ${fmtDate(c.end_date)} · ${(c.restricted_categories || []).map((x) => esc(x.name)).join(', ')}</small>
                    </span>
                    <span class="tag ${c.status === 'failed' ? 'red' : c.status === 'active' ? 'green' : c.status === 'ended' ? 'yellow' : 'purple'}">${esc(c.status.toUpperCase())}</span>
                  </div>`
                )
                .join('')
            : empty('Your challenge history will appear here.')
        )}
      </div>

      <div class="stack">
        ${card(
          'Milestone showcase',
          `<div class="badge-grid">
             ${tiers
               .map(([days, title, desc]) => {
                 const unlocked = awardMap.get(days);
                 return `
                   <div class="badge-card ${unlocked ? '' : 'locked'}">
                     <span class="badge-icon">${unlocked ? icons.check : days + 'd'}</span>
                     <div>
                       <b style="display:block;font-size:13px">${esc(title)}</b>
                       <small class="muted">${unlocked ? 'Unlocked ' + fmtDate(unlocked.achieved_at.slice(0, 10)) : esc(desc)}</small>
                     </div>
                   </div>`;
               })
               .join('')}
           </div>`
        )}

        ${card(
          'How the rules work',
          `<div class="mini-list">
             <div class="list-item"><span class="tx-icon">1</span><div><b>Choose what to avoid</b><div class="muted tiny">Pick Shopping, Entertainment, Food, or any discretionary category.</div></div></div>
             <div class="list-item"><span class="tx-icon">2</span><div><b>Log spending as normal</b><div class="muted tiny">Aurora automatically verifies every expense against active rules.</div></div></div>
             <div class="list-item"><span class="tx-icon">3</span><div><b>Earn streak badges</b><div class="muted tiny">Hit 3, 7, 14, and 30 clean days to unlock achievements.</div></div></div>
           </div>`
        )}
      </div>
    </div>`;
}

function insightsUI() {
  const s = state.data.summary || {};
  const f = s.forecast || {};
  const total = s.expenses || 0;
  const allocs = s.budget?.allocations || [];
  const cats = state.data.categories || [];
  const catIdByName = Object.fromEntries(cats.map((c) => [c.name, c.category_id]));

  return `
    <div class="page-head">
      <div>
        <h2>Understand every pattern.</h2>
        <p>Live speedometer gauges, category ranking, and monthly efficiency metrics.</p>
      </div>
      ${btn(`${icons.ai} Ask Aurora`, 'go-ai', 'secondary')}
    </div>

    <div class="gauges section-spacing">
      ${
        (s.category_spending || []).length
          ? s.category_spending
              .slice(0, 4)
              .map((c, i) => {
                const cid = catIdByName[c.name];
                const cap = allocs.find((a) => a.category_id === cid)?.allocated_amount || 0;
                const pct = cap > 0 ? Math.round((c.amount / cap) * 100) : Math.round((c.amount / Math.max(1, total)) * 100);
                const ringColor = cap > 0 ? (pct >= 100 ? 'var(--red)' : pct >= 75 ? 'var(--yellow)' : 'var(--teal)') : PALETTE[i % PALETTE.length];
                return `
                  <div class="gauge">
                    <div class="ring" data-label="${pct}%" style="--pct:${Math.min(100, pct)};--ring:${ringColor}"></div>
                    <b>${esc(c.name)}</b><br>
                    <small class="num">${money(c.amount)}${cap > 0 ? ` / ${money(cap)}` : ' of spend'}</small>
                  </div>`;
              })
              .join('')
          : `<div class="card" style="grid-column:1/-1">${empty('Add expenses this month to activate your spending gauges.')}</div>`
      }
    </div>

    <div class="grid-2">
      ${card(
        'Spending distribution',
        `<div class="spending-row">
           <div class="chart-wrap sm">
             <canvas id="spendingChart"></canvas>
             <div class="chart-center-label"><small>Spent</small><strong>${money(total)}</strong></div>
           </div>
           <div class="legend-list">
             ${
               (s.category_spending || [])
                 .map(
                   (c, i) => `
                   <div class="legend-item">
                     <span><i class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(c.name)}</span>
                     <b>${total ? Math.round((c.amount / total) * 100) : 0}%</b>
                   </div>`
                 )
                 .join('') || '<span class="muted tiny">No expense categories yet</span>'
             }
           </div>
         </div>`
      )}

      ${card(
        'Cash flow projection',
        `<div class="chart-wrap"><canvas id="runwayChart"></canvas></div>
         <div class="progress-labels"><span>Projected month end</span><strong class="${f.projected_month_end >= 0 ? 'positive' : 'negative'}">${money(f.projected_month_end)}</strong></div>`
      )}

      ${card('Expense category ranking', spendBars(s))}

      ${card(
        'Monthly efficiency',
        `<div class="metrics-grid">
           <div class="metric"><div class="metric-label">Income</div><div class="metric-value positive" style="font-size:17px">${money(s.income)}</div></div>
           <div class="metric"><div class="metric-label">Expenses</div><div class="metric-value negative" style="font-size:17px">${money(s.expenses)}</div></div>
           <div class="metric"><div class="metric-label">Savings rate</div><div class="metric-value ${s.savings_rate >= 0 ? 'positive' : 'negative'}" style="font-size:17px">${s.savings_rate || 0}%</div></div>
         </div>
         <p class="muted tiny" style="margin:18px 0 0">Derived strictly from your verified transactions in the local/MySQL database.</p>`
      )}
    </div>`;
}

function aiUI() {
  const status = state.data.aiStatus || {};
  const sess = state.data.sessions || [];
  const msgs = state.chatMessages;

  return `
    <div class="page-head">
      <div>
        <h2>Your intelligent finance companion.</h2>
        <p>Chat naturally, say hello, or ask about your budget, cash runway, and spending habits.</p>
      </div>
      <span class="tag ${status.ready ? 'green' : 'purple'}">● ${status.ready ? 'LOCAL AI READY' : 'VERIFIED FALLBACK'}</span>
    </div>

    <div class="chat-layout">
      <div class="chat-sidebar">
        <button type="button" class="button primary full" data-action="new-chat">${icons.plus} New conversation</button>
        <div class="chat-sessions">
          ${sess
            .map(
              (s) => `
              <div class="session-row">
                <button type="button" class="session-item ${s.session_id === state.chatSession ? 'active' : ''}" data-session="${esc(s.session_id)}">◌ ${esc(s.preview)}</button>
                <button type="button" class="session-del" data-delete-session="${esc(s.session_id)}" title="Delete conversation" aria-label="Delete conversation">${icons.trash}</button>
              </div>`
            )
            .join('')}
        </div>
      </div>

      <section class="card chat-window">
        <div class="chat-toolbar">
          <div>
            <b>${icons.ai} Aurora AI Coach</b>
            <div class="tiny muted">${esc(status.message || 'Personal finance & conversational assistant')}</div>
          </div>
          <button type="button" class="button secondary small" data-action="audit">✦ Budget audit</button>
        </div>

        <div class="chat-scroll" id="chat-scroll">
          ${
            msgs.length
              ? msgs
                  .map((m) => {
                    if (m.mode === 'loading') {
                      return `<div class="chat-message assistant"><div class="typing-dots"><span></span><span></span><span></span></div><small>Aurora is reviewing your ledger…</small></div>`;
                    }
                    const label =
                      m.sender === 'user'
                        ? 'You'
                        : m.mode === 'local-slm'
                        ? 'Aurora · Local SLM'
                        : m.mode === 'conversational'
                        ? 'Aurora · Chat'
                        : m.mode === 'blocked'
                        ? 'Aurora · Finance Guardrail'
                        : 'Aurora · Verified Insights';
                    return `<div class="chat-message ${m.sender === 'user' ? 'user' : 'assistant'}">${m.sender === 'user' ? esc(m.message) : formatChatMarkdown(m.message)}<small>${label}</small></div>`;
                  })
                  .join('')
              : `<div style="text-align:center;margin:auto;max-width:440px;padding:16px">
                   <div class="auth-logo" style="margin:0 auto 14px">${icons.ai}</div>
                   <h2 style="font-size:22px;margin:0 0 8px">Hey ${esc(state.user.name.split(' ')[0])}! ✦</h2>
                   <p class="muted">Say hello, ask what I can do, or dive straight into your budget, spending categories, and month-end cash runway.</p>
                   <div class="pill-list" style="justify-content:center;margin-top:16px">
                     <button type="button" class="button small" data-suggest="Hey Aurora!">Hey Aurora!</button>
                     <button type="button" class="button small" data-suggest="How is my budget this month?">Budget status</button>
                     <button type="button" class="button small" data-suggest="What are my top spending categories?">Top expenses</button>
                     <button type="button" class="button small" data-suggest="How is my month-end forecast?">Cash runway</button>
                   </div>
                 </div>`
          }
        </div>

        <div class="chat-quick-bar">
          <button type="button" class="chip-btn" data-suggest="What can you do?">What can you do?</button>
          <button type="button" class="chip-btn" data-suggest="Can I afford a ₹500 purchase right now?">Affordability check</button>
          <button type="button" class="chip-btn" data-suggest="How is my no-spend challenge streak?">Challenge streak</button>
        </div>

        <form id="form-chat" class="chat-form">
          <input name="message" placeholder="Say hello or ask Aurora about your money…" required maxlength="700" autocomplete="off">
          <button class="button primary" type="submit">${icons.send} Send</button>
        </form>
      </section>
    </div>`;
}

function profileUI() {
  const u = state.data.profile || state.user;
  const ns = state.data.notifications || [];
  const customCats = (state.data.categories || []).filter((c) => !c.is_system_default);

  return `
    <div class="page-head">
      <div>
        <h2>Your financial identity.</h2>
        <p>Manage your persona, custom categories, notifications, and theme.</p>
      </div>
      <span class="tag purple">ACCOUNT SETTINGS</span>
    </div>

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h3>Personal profile</h3><span class="tag green">PRIVATE</span></div>
        <form id="form-profile">
          ${labelInput('Full name', 'name', 'text', u.name, 'required')}
          ${labelInput('Email (read-only)', 'email', 'email', u.email, 'disabled')}
          ${selectInput('Persona', 'role', [['Student', 'Student'], ['Employee', 'Employee']], u.role)}
          ${selectInput('Income type', 'income_type', [['Allowance', 'Allowance'], ['Salary', 'Salary'], ['Stipend', 'Stipend'], ['Freelance', 'Freelance'], ['Part-time', 'Part-time'], ['Other', 'Other']], u.income_type)}
          ${labelInput('Primary income source', 'primary_income_source', 'text', u.primary_income_source || '')}
          <button class="button primary full" type="submit">Save profile changes</button>
        </form>
        <hr style="border:0;border-top:1px solid var(--line);margin:24px 0">
        <div class="small-section-head"><h3>Appearance</h3></div>
        <button type="button" class="button secondary" data-action="theme">${icons.sun} Toggle light / dark theme</button>
      </section>

      <div class="stack">
        ${card(
          'Custom categories',
          `<form id="form-category">
             <div class="field-row">
               ${labelInput('Category name', 'name', 'text', '', 'required placeholder="e.g., Freelance Gear"')}
               ${selectInput('Category type', 'type', [['expense', 'Expense'], ['income', 'Income'], ['charity', 'Charity'], ['donation', 'Donation'], ['investment', 'Investment']])}
             </div>
             <button class="button small primary" type="submit">Add category</button>
           </form>
           <div class="mini-list" style="margin-top:12px">
             ${
               customCats.length
                 ? customCats
                     .map(
                       (c) => `
                       <div class="list-item">
                         <span class="list-item-main"><b>${esc(c.name)}</b><small>${esc(c.type)}</small></span>
                         <button type="button" class="action-btn danger" data-delete-category="${c.category_id}">Delete</button>
                       </div>`
                     )
                     .join('')
                 : '<p class="muted tiny">You have not created custom categories yet.</p>'
             }
           </div>`
        )}

        ${card(
          'In-app notifications',
          `<div class="quick-actions" style="justify-content:flex-end;margin-bottom:8px">
             <button type="button" class="button small" data-action="mark-read">Mark all read</button>
           </div>
           ${
             ns.length
               ? ns
                   .slice(0, 10)
                   .map(
                     (n) => `
                     <div class="list-item">
                       <span class="tx-icon ${n.is_read ? '' : 'inflow'}">${n.is_read ? icons.check : icons.bell}</span>
                       <div class="list-item-main">
                         <b>${esc(n.message)}</b>
                         <small>${new Date(n.created_at + 'Z').toLocaleString('en-IN')}</small>
                       </div>
                     </div>`
                   )
                   .join('')
               : empty('You are all caught up.')
           }`
        )}

        ${card(
          'Account security',
          `<p class="muted">Passwords are salted & scrypt-hashed. Sessions use signed HttpOnly cookies with CSRF protection and per-user data isolation.</p>
           <button type="button" class="button danger" data-action="logout">${icons.logout} Sign out</button>`
        )}
      </div>
    </div>`;
}

/* ---------------- CHARTS ---------------- */

function chartFallback(canvas, values, color) {
  const box = canvas.getBoundingClientRect();
  const w = Math.max(200, box.width);
  const h = Math.max(100, box.height);
  canvas.width = w * devicePixelRatio;
  canvas.height = h * devicePixelRatio;
  const ctx = canvas.getContext('2d');
  ctx.scale(devicePixelRatio, devicePixelRatio);
  ctx.strokeStyle = '#334053';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 12 + (i * (h - 24)) / 3);
    ctx.lineTo(w, 12 + (i * (h - 24)) / 3);
    ctx.stroke();
  }
  if (!values.length) return;
  const low = Math.min(...values) - 5;
  const range = Math.max(1, Math.max(...values) - low);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((v, i) => {
    const x = 10 + ((w - 20) * i) / Math.max(1, values.length - 1);
    const y = h - 10 - ((v - low) / range) * (h - 25);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke();
}

function drawCharts() {
  const s = state.data.summary || {};
  const runway = $('runwayChart');
  const spend = $('spendingChart');
  const alloc = $('allocChart');

  if (runway) {
    const pts = s.forecast?.points || [];
    const vals = [s.balance || 0, ...pts.map((p) => p.projected_balance)];
    if (window.Chart) {
      const chart = new window.Chart(runway, {
        type: 'line',
        data: {
          labels: ['Today', ...pts.map((p) => p.date.slice(5))],
          datasets: [
            {
              label: 'Projected balance',
              data: vals,
              borderColor: '#06dda5',
              backgroundColor: 'rgba(6, 221, 165, 0.14)',
              fill: true,
              tension: 0.35,
              pointRadius: 0,
              pointHoverRadius: 5,
              borderWidth: 2.6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: (c) => ' ' + money(c.parsed.y) } },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: '#77849b', maxTicksLimit: 6 } },
            y: { grid: { color: 'rgba(120, 134, 165, 0.16)' }, ticks: { color: '#77849b', maxTicksLimit: 5 } },
          },
        },
      });
      state.charts.push(chart);
    } else {
      chartFallback(runway, vals, '#06dda5');
    }
  }

  if (spend) {
    const cats = s.category_spending || [];
    const data = cats.length ? cats.map((v) => v.amount) : [1];
    const names = cats.length ? cats.map((v) => v.name) : ['No spending'];
    if (window.Chart) {
      const chart = new window.Chart(spend, {
        type: 'doughnut',
        data: {
          labels: names,
          datasets: [
            {
              data,
              backgroundColor: cats.length ? cats.map((_, i) => PALETTE[i % PALETTE.length]) : ['#2f374d'],
              borderWidth: 0,
              hoverOffset: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '73%',
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: (c) => cats.length ? ` ${c.label}: ${money(c.parsed)}` : ' No spending yet' } },
          },
        },
      });
      state.charts.push(chart);
    } else {
      spend.replaceWith(Object.assign(document.createElement('div'), { className: 'donut-placeholder' }));
    }
  }

  if (alloc && window.Chart) {
    const totals = state.data.allocationSummary?.totals || {};
    const vals = [totals.charity || 0, totals.donation || 0, totals.investment || 0];
    const hasAny = vals.some((v) => v > 0);
    const chart = new window.Chart(alloc, {
      type: 'doughnut',
      data: {
        labels: ['Charity', 'Donation', 'Investment'],
        datasets: [
          {
            data: hasAny ? vals : [1],
            backgroundColor: hasAny ? ['#ffbb56', '#9457ff', '#06dda5'] : ['#2f374d'],
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '73%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => hasAny ? ` ${c.label}: ${money(c.parsed)}` : ' No allocations yet' } },
        },
      },
    });
    state.charts.push(chart);
  }
}

/* ---------------- MODALS ---------------- */

async function transactionModal(id = null, presetDate = null) {
  try {
    state.data.categories = await api('/categories');
    const t = id ? await api('/transactions/' + id) : null;
    const type = t?.type || 'outflow';
    modal(
      id ? 'Edit transaction' : 'New transaction',
      `<form id="form-transaction">
         <input type="hidden" name="tx_id" value="${t?.transaction_id || ''}">
         <input type="hidden" name="type" id="tx-type-hidden" value="${type}">
         <div class="seg-tabs" style="width:100%;margin-bottom:16px">
           <button type="button" class="seg-tab outflow ${type === 'outflow' ? 'active' : ''}" style="flex:1" data-modal-tx-type="outflow">↙ Expense</button>
           <button type="button" class="seg-tab inflow ${type === 'inflow' ? 'active' : ''}" style="flex:1" data-modal-tx-type="inflow">↗ Income</button>
         </div>
         <div class="field">
           <label for="f_amount">Amount (₹)</label>
           <input id="f_amount" class="amount-hero-input" type="number" name="amount" value="${esc(t?.amount || '')}" required min="0.01" step="0.01" placeholder="0.00">
           <div class="pill-list" style="justify-content:center;margin-top:8px">
             ${[100, 500, 1000, 2500].map((v) => `<button type="button" class="chip-btn" data-bump-amt="${v}">+₹${v}</button>`).join('')}
           </div>
         </div>
         <div id="tx-category-slot">${catSelect(type === 'inflow' ? 'income' : 'expense', t?.category_id)}</div>
         ${labelInput('Transaction date', 'date', 'date', t?.date || presetDate || localDay(), 'required')}
         <div class="field">
           <label for="note">Note (optional)</label>
           <textarea id="note" name="note" placeholder="What was this for?">${esc(t?.note || '')}</textarea>
         </div>
         <div class="field">
           <label for="receipt-file">Receipt image (optional, PNG/JPG/WebP up to 5 MB)</label>
           <input type="file" id="receipt-file" name="receipt" accept="image/png,image/jpeg,image/webp">
         </div>
         <button class="button primary full" type="submit">${id ? 'Save transaction changes' : 'Add transaction'}</button>
       </form>`
    );
  } catch (e) {
    formError(e);
  }
}

async function recurringModal(id = null, presetDate = null) {
  try {
    if (!state.data.categories) state.data.categories = await api('/categories');
    const r = id ? (state.data.recurring || []).find((v) => v.recurring_id === id) : null;
    modal(
      id ? 'Edit scheduled bill' : 'Schedule future expense',
      `<form id="form-recurring">
         <input type="hidden" name="recurring_id" value="${r?.recurring_id || ''}">
         ${catSelect('expense', r?.category_id)}
         ${labelInput('Amount (₹)', 'amount', 'number', r?.amount || '', 'required min="0.01" step="0.01" placeholder="0.00"')}
         ${labelInput('First due date', 'due_date', 'date', r?.due_date || presetDate || localDay(), 'required')}
         ${selectInput('Frequency', 'recurrence_pattern', [['once', 'One-time'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly']], r?.recurrence_pattern || 'monthly')}
         ${labelInput('Description', 'note', 'text', r?.note || '', 'placeholder="Rent, electricity, subscription…"')}
         ${r ? selectInput('Status', 'is_active', [['true', 'Active'], ['false', 'Paused']], String(r.is_active)) : ''}
         <button class="button primary full" type="submit">${id ? 'Save recurring bill' : 'Add scheduled bill'}</button>
       </form>`
    );
  } catch (e) {
    formError(e);
  }
}

function allocationModal() {
  modal(
    'Record wealth allocation',
    `<form id="form-allocation">
       ${selectInput('Allocation type', 'type', [['charity', 'Charity (Recurring)'], ['donation', 'One-time Donation'], ['investment', 'Micro-investment']])}
       ${labelInput('Amount (₹)', 'amount', 'number', '', 'required min="0.01" step="0.01" placeholder="0.00"')}
       ${labelInput('Date', 'date', 'date', localDay(), 'required')}
       ${labelInput('Platform or instrument (investments only)', 'platform_instrument', 'text', '', 'placeholder="Mutual fund, ETF, etc."')}
       ${labelInput('Description', 'note', 'text', '', 'placeholder="A note for your records"')}
       <div class="info-banner">Allocations deduct from your tracked wallet balance and cannot exceed it.</div>
       <button class="button primary full" type="submit">Record allocation</button>
     </form>`
  );
}

async function notificationsModal() {
  try {
    const ns = await api('/notifications');
    updateBellCount(ns.filter((n) => !n.is_read).length);
    modal(
      'Notifications',
      `<div>
         ${
           ns.length
             ? `<div class="quick-actions" style="justify-content:flex-end;margin-bottom:12px">
                  <button type="button" class="button small secondary" data-action="mark-read-modal">Mark all read</button>
                </div>
                <div class="mini-list">
                  ${ns
                    .slice(0, 12)
                    .map(
                      (n) => `
                      <div class="list-item">
                        <span class="tx-icon ${n.is_read ? '' : 'inflow'}">${n.is_read ? icons.check : icons.bell}</span>
                        <div class="list-item-main">
                          <b>${esc(n.message)}</b>
                          <small>${new Date(n.created_at + 'Z').toLocaleString('en-IN')}</small>
                        </div>
                      </div>`
                    )
                    .join('')}
                </div>`
             : empty('You are all caught up.')
         }
       </div>`
    );
  } catch (e) {
    formError(e);
  }
}

function receiptModal(txId) {
  const url = `/api/v1/transactions/${txId}/receipt`;
  modal(
    'Transaction receipt',
    `<div style="text-align:center">
       <img class="receipt-preview-img" src="${url}" alt="Uploaded receipt">
       <div class="quick-actions" style="justify-content:center;margin-top:14px">
         <a class="button small secondary" href="${url}" target="_blank" rel="noopener noreferrer">Open original ↗</a>
         <button type="button" class="button small" data-action="close-modal">Close</button>
       </div>
     </div>`
  );
}

/* ---------------- ACTIONS & EVENTS ---------------- */

function handleAction(action) {
  if (action === 'close-modal') closeModal();
  else if (action === 'transaction') transactionModal();
  else if (action === 'recurring') recurringModal();
  else if (action === 'allocation') allocationModal();
  else if (action === 'notifications') notificationsModal();
  else if (action === 'theme') {
    document.documentElement.classList.toggle('light');
    localStorage.setItem('aurora-theme', document.documentElement.classList.contains('light') ? 'light' : 'dark');
    updateThemeButton();
  } else if (action === 'menu') $('shell').classList.toggle('menu-open');
  else if (action === 'close-menu') $('shell').classList.remove('menu-open');
  else if (action === 'retry') navigate(state.page);
  else if (action === 'go-ai-audit') {
    navigate('ai').then(() => sendChat('Please audit my budget and spending and explain what I should watch this month.', true));
  } else if (action.startsWith('go-')) navigate(action.slice(3));
  else if (action === 'prev-tx') {
    state.pageNumber = Math.max(1, state.pageNumber - 1);
    navigate('ledger');
  } else if (action === 'next-tx') {
    state.pageNumber++;
    navigate('ledger');
  } else if (action === 'reset-filters') {
    state.filter = 'all';
    state.categoryFilter = '';
    state.search = '';
    state.startDate = '';
    state.endDate = '';
    state.pageNumber = 1;
    navigate('ledger');
  } else if (action === 'new-chat') {
    state.chatSession = newId();
    state.chatMessages = [];
    renderPage();
  } else if (action === 'audit') {
    sendChat('Please audit my budget and spending and explain what I should watch this month.', true);
  } else if (action === 'logout') {
    api('/auth/logout', { method: 'POST' })
      .then(() => {
        state.data = {};
        state.chatMessages = [];
        state.page = 'dashboard';
        showAuth();
        toast('Signed out successfully.');
      })
      .catch(formError);
  } else if (action === 'mark-read') {
    api('/notifications/read', { method: 'POST' })
      .then(() => {
        updateBellCount(0);
        navigate('profile');
      })
      .catch(formError);
  } else if (action === 'mark-read-modal') {
    api('/notifications/read', { method: 'POST' })
      .then(() => {
        updateBellCount(0);
        toast('All notifications marked read.');
        notificationsModal();
      })
      .catch(formError);
  }
}

document.addEventListener('click', async (e) => {
  const pwBtn = e.target.closest('[data-pw-toggle]');
  if (pwBtn) {
    const inp = $(pwBtn.dataset.pwToggle);
    if (inp) {
      const showing = inp.type === 'text';
      inp.type = showing ? 'password' : 'text';
      pwBtn.innerHTML = showing ? icons.eye : icons.eyeOff;
    }
    return;
  }

  const demoBtn = e.target.closest('[data-demo]');
  if (demoBtn) {
    demoBtn.disabled = true;
    try {
      const result = await api('/auth/login', {
        method: 'POST',
        body: { email: demoBtn.dataset.demo, password: 'Demo@12345' },
      });
      state.user = result.user;
      setCsrf(result.csrf_token);
      toast(`Signed in as ${result.user.name}!`);
      showApp();
    } catch (err) {
      formError(err);
    } finally {
      demoBtn.disabled = false;
    }
    return;
  }

  const modalTxType = e.target.closest('[data-modal-tx-type]');
  if (modalTxType) {
    const nextType = modalTxType.dataset.modalTxType;
    const hidden = $('tx-type-hidden');
    if (hidden) hidden.value = nextType;
    modalTxType
      .closest('.seg-tabs')
      .querySelectorAll('.seg-tab')
      .forEach((b) => b.classList.toggle('active', b.dataset.modalTxType === nextType));
    $('tx-category-slot').innerHTML = catSelect(nextType === 'inflow' ? 'income' : 'expense');
    return;
  }

  const bump = e.target.closest('[data-bump-amt]');
  if (bump) {
    const inp = $('f_amount');
    if (inp) inp.value = (Number(inp.value || 0) + Number(bump.dataset.bumpAmt)).toFixed(2);
    return;
  }

  const txTab = e.target.closest('[data-tx-type]');
  if (txTab) {
    state.filter = txTab.dataset.txType;
    state.categoryFilter = '';
    state.pageNumber = 1;
    navigate('ledger');
    return;
  }

  const calDay = e.target.closest('[data-cal-day]');
  if (calDay) {
    state.selectedDay = state.selectedDay === calDay.dataset.calDay ? null : calDay.dataset.calDay;
    renderPage();
    return;
  }

  const calShift = e.target.closest('[data-cal-shift]');
  if (calShift) {
    const [yy, mm] = state.month.split('-').map(Number);
    const d = new Date(yy, mm - 1 + Number(calShift.dataset.calShift), 1);
    state.month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    state.selectedDay = null;
    navigate('calendar');
    return;
  }

  const addOnDate = e.target.closest('[data-add-on-date]');
  if (addOnDate) {
    transactionModal(null, addOnDate.dataset.addOnDate);
    return;
  }

  const billOnDate = e.target.closest('[data-bill-on-date]');
  if (billOnDate) {
    recurringModal(null, billOnDate.dataset.billOnDate);
    return;
  }

  const pageEl = e.target.closest('[data-page]');
  if (pageEl) {
    navigate(pageEl.dataset.page);
    return;
  }

  const actionEl = e.target.closest('[data-action]');
  if (actionEl) {
    handleAction(actionEl.dataset.action);
    return;
  }

  const authEl = e.target.closest('[data-auth]');
  if (authEl) {
    state.mode = authEl.dataset.auth;
    authUI();
    return;
  }

  const personaEl = e.target.closest('[data-persona]');
  if (personaEl) {
    state.persona = personaEl.dataset.persona;
    authUI();
    return;
  }

  const viewRec = e.target.closest('[data-view-receipt]');
  if (viewRec) {
    receiptModal(Number(viewRec.dataset.viewReceipt));
    return;
  }

  const editTx = e.target.closest('[data-edit-tx]');
  if (editTx) {
    transactionModal(Number(editTx.dataset.editTx));
    return;
  }

  const delTx = e.target.closest('[data-delete-tx]');
  if (delTx) {
    const id = Number(delTx.dataset.deleteTx);
    if (confirm('Delete this transaction? Your wallet balance and forecast will be updated.')) {
      try {
        await api('/transactions/' + id, { method: 'DELETE' });
        toast('Transaction deleted.');
        navigate('ledger');
      } catch (err) {
        formError(err);
      }
    }
    return;
  }

  const editR = e.target.closest('[data-edit-recurring]');
  if (editR) {
    recurringModal(Number(editR.dataset.editRecurring));
    return;
  }

  const delAlloc = e.target.closest('[data-delete-allocation]');
  if (delAlloc) {
    if (confirm('Delete this allocation and refund its amount back to your wallet?')) {
      try {
        await api('/allocations/' + delAlloc.dataset.deleteAllocation, { method: 'DELETE' });
        toast('Allocation removed and refunded to wallet.');
        navigate('allocations');
      } catch (err) {
        formError(err);
      }
    }
    return;
  }

  const endCh = e.target.closest('[data-end-challenge]');
  if (endCh) {
    if (confirm('End your active No-Spend Challenge early?')) {
      try {
        await api('/challenges/' + endCh.dataset.endChallenge + '/end', { method: 'POST' });
        toast('Challenge ended.');
        navigate('challenges');
      } catch (err) {
        formError(err);
      }
    }
    return;
  }

  const delCat = e.target.closest('[data-delete-category]');
  if (delCat) {
    if (confirm('Delete this custom category? Categories with linked records cannot be deleted.')) {
      try {
        await api('/categories/' + delCat.dataset.deleteCategory, { method: 'DELETE' });
        toast('Category deleted.');
        navigate('profile');
      } catch (err) {
        formError(err);
      }
    }
    return;
  }

  const delSess = e.target.closest('[data-delete-session]');
  if (delSess) {
    const sid = delSess.dataset.deleteSession;
    try {
      await api('/ai/sessions/' + sid, { method: 'DELETE' });
      if (state.chatSession === sid) {
        state.chatSession = newId();
        state.chatMessages = [];
      }
      state.data.sessions = await api('/ai/sessions');
      renderPage();
    } catch (err) {
      formError(err);
    }
    return;
  }

  const sess = e.target.closest('[data-session]');
  if (sess) {
    try {
      state.chatSession = sess.dataset.session;
      state.chatMessages = (await api('/ai/sessions/' + state.chatSession + '/messages')).map((m) => ({
        ...m,
        mode: m.topic_flag,
      }));
      renderPage();
    } catch (err) {
      formError(err);
    }
    return;
  }

  const suggest = e.target.closest('[data-suggest]');
  if (suggest) {
    sendChat(suggest.dataset.suggest);
    return;
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'tx-search') {
    state.search = e.target.value;
    state.pageNumber = 1;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => navigate('ledger'), 260);
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'tx-cat-filter') {
    state.categoryFilter = e.target.value;
    state.pageNumber = 1;
    navigate('ledger');
  } else if (e.target.id === 'tx-start') {
    state.startDate = e.target.value;
    state.pageNumber = 1;
    navigate('ledger');
  } else if (e.target.id === 'tx-end') {
    state.endDate = e.target.value;
    state.pageNumber = 1;
    navigate('ledger');
  } else if (e.target.id === 'calendar-month') {
    state.month = e.target.value;
    state.selectedDay = null;
    navigate('calendar');
  }
});

async function sendChat(message, audit = false) {
  if (!message.trim()) return;
  state.chatMessages.push({ sender: 'user', message });
  state.chatMessages.push({ sender: 'assistant', message: '', mode: 'loading' });
  renderPage();
  try {
    const result = await api(audit ? '/ai/budget-audit' : '/ai/sessions/' + state.chatSession + '/messages', {
      method: 'POST',
      body: audit ? { session_id: state.chatSession } : { message },
    });
    state.chatMessages[state.chatMessages.length - 1] = {
      sender: 'assistant',
      message: result.reply,
      mode: result.mode,
    };
    if (audit) state.chatSession = result.session_id;
    state.data.sessions = await api('/ai/sessions');
    renderPage();
  } catch (e) {
    state.chatMessages[state.chatMessages.length - 1] = {
      sender: 'assistant',
      message: e.message,
      mode: 'error',
    };
    renderPage();
    formError(e);
  }
}

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!f.id.startsWith('form-')) return;
  e.preventDefault();
  const kind = f.id.slice(5);
  const submit = f.querySelector('button[type=submit],button:not([type])');
  if (submit) submit.disabled = true;

  try {
    if (kind === 'login' || kind === 'register') {
      const data = { email: val(f, 'email'), password: val(f, 'password') };
      if (kind === 'register') {
        Object.assign(data, {
          name: val(f, 'name'),
          role: state.persona,
          income_type: val(f, 'income_type'),
          primary_income_source: val(f, 'primary_income_source'),
        });
      }
      const result = await api('/auth/' + (kind === 'login' ? 'login' : 'register'), { method: 'POST', body: data });
      state.user = result.user;
      setCsrf(result.csrf_token);
      toast('Welcome to Aurora Finance!');
      showApp();
    } else if (kind === 'forgot') {
      const result = await api('/auth/forgot-password', { method: 'POST', body: { email: val(f, 'email') } });
      toast(result.message);
      state.mode = 'login';
      authUI();
    } else if (kind === 'reset') {
      await api('/auth/reset-password', {
        method: 'POST',
        body: { token: new URLSearchParams(location.search).get('reset'), password: val(f, 'password') },
      });
      history.replaceState({}, '', location.pathname);
      state.mode = 'login';
      authUI();
      toast('Password updated. Please sign in.');
    } else if (kind === 'transaction') {
      const id = val(f, 'tx_id');
      const payload = {
        type: val(f, 'type'),
        amount: val(f, 'amount'),
        category_id: Number(val(f, 'category_id')),
        date: val(f, 'date'),
        note: val(f, 'note'),
      };
      const result = await api('/transactions' + (id ? '/' + id : ''), {
        method: id ? 'PUT' : 'POST',
        body: payload,
      });
      const txId = id || result.transaction.transaction_id;
      const upload = f.querySelector('input[name=receipt]')?.files?.[0];
      if (upload) {
        const fd = new FormData();
        fd.append('file', upload);
        try {
          await api('/transactions/' + txId + '/receipt', { method: 'POST', formData: fd });
        } catch (err) {
          toast('Transaction saved, but receipt failed: ' + err.message, true);
        }
      }
      toast(id ? 'Transaction updated.' : 'Transaction recorded.');
      closeModal();
      navigate(state.page);
    } else if (kind === 'budget') {
      const allocations = byType('expense').map((c) => ({
        category_id: c.category_id,
        allocated_amount: val(f, 'cat_' + c.category_id) || 0,
      }));
      await api('/budgets', {
        method: 'PUT',
        body: {
          month: val(f, 'month'),
          planned_budget: val(f, 'planned_budget'),
          liquidity_pool_target: val(f, 'liquidity_pool_target'),
          liquidity_pool_min_threshold: val(f, 'liquidity_pool_min_threshold'),
          allocations,
        },
      });
      toast('Budget saved. Forecast updated.');
      navigate('budgets');
    } else if (kind === 'recurring') {
      const id = val(f, 'recurring_id');
      await api('/recurring-expenses' + (id ? '/' + id : ''), {
        method: id ? 'PUT' : 'POST',
        body: {
          category_id: Number(val(f, 'category_id')),
          amount: val(f, 'amount'),
          due_date: val(f, 'due_date'),
          recurrence_pattern: val(f, 'recurrence_pattern'),
          note: val(f, 'note'),
          ...(id ? { is_active: val(f, 'is_active') === 'true' } : {}),
        },
      });
      toast('Scheduled expense saved.');
      closeModal();
      navigate('calendar');
    } else if (kind === 'allocation') {
      await api('/allocations', {
        method: 'POST',
        body: {
          type: val(f, 'type'),
          amount: val(f, 'amount'),
          date: val(f, 'date'),
          platform_instrument: val(f, 'platform_instrument'),
          note: val(f, 'note'),
        },
      });
      toast('Allocation recorded.');
      closeModal();
      navigate('allocations');
    } else if (kind === 'challenge') {
      const category_ids = [...f.querySelectorAll('input[name=restricted_category]:checked')].map((x) => Number(x.value));
      await api('/challenges', {
        method: 'POST',
        body: { start_date: val(f, 'start_date'), duration: Number(val(f, 'duration')), category_ids },
      });
      toast('No-spend challenge started!');
      navigate('challenges');
    } else if (kind === 'profile') {
      const user = await api('/profile', {
        method: 'PUT',
        body: {
          name: val(f, 'name'),
          role: val(f, 'role'),
          income_type: val(f, 'income_type'),
          primary_income_source: val(f, 'primary_income_source'),
        },
      });
      state.user = user;
      toast('Profile saved.');
      navigate('profile');
    } else if (kind === 'category') {
      await api('/categories', { method: 'POST', body: { name: val(f, 'name'), type: val(f, 'type') } });
      toast('Category created.');
      navigate('profile');
    } else if (kind === 'chat') {
      const text = val(f, 'message');
      f.reset();
      await sendChat(text);
    }
  } catch (err) {
    formError(err);
  } finally {
    if (submit) submit.disabled = false;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal').classList.contains('hidden')) closeModal();
});

async function start() {
  if (localStorage.getItem('aurora-theme') === 'light') {
    document.documentElement.classList.add('light');
  }
  state.mode = new URLSearchParams(location.search).has('reset') ? 'reset' : 'login';
  authUI();
  try {
    await initCsrf();
    const result = await api('/auth/me');
    state.user = result.user;
    setCsrf(result.csrf_token);
    showApp();
  } catch {
    showAuth();
  }
}

start();
