# Cash-flow forecast design

The specification requests one daily projected balance for every remaining day of the current calendar month, a separate month-end forecast entry, and a provisional fallback with fewer than 14 days of history.

## Deterministic formula

Let `B0 = User.wallet_balance`, a cached running total stored as `DECIMAL(14,2)`. A month-end forecast is **not** the balance in a bank account; it is the projection based on self-recorded data.

1. Read transactions dated on or before today, within a 30-day look-back period.
2. Let `N = (today - oldest date in selected history) + 1`. This implementation considers historical estimates valid when `N >= 14` (the span of observed data is at least 14 days).
3. When `N >= 14`: net burn rate `r = (sum(outflows) - sum(inflows)) / N`, expressed in ₹ per day. Negative `r` means net income exceeded spending.
4. When `N < 14`: provisional burn rate `r = monthly_planned_budget / number_of_days_in_current_month`. If no budget exists, the provisional baseline is zero and is labeled as limited-data.
5. For each remaining future date `d`: `B(d) = B(d-1) - r - scheduled_expenses(d)`. Scheduled expenses are generated from active one-time, weekly, monthly, quarterly or yearly bill rules. Bill occurrences are forecasts, not ledger transactions. Known future inflows are not modeled.
6. Persist each daily point in `cash_flow_forecasts` with `scope=daily` and one month-end row with `scope=month_end`. Update after transaction/budget/recurring modifications.

All money uses `Decimal` until serialization. The core computation lives in `backend/forecast.py` and runs independently of Ollama/AI chat.

## Limitations

- A scheduled bill already represented in historical transactions can have part of its effect counted twice (baseline plus explicit scheduled amount). This is documented rather than hidden; production forecasting should classify and de-duplicate recurring history.
- Net income may make average burn negative, and projected balances may be negative. These are possible projections, not guaranteed outcomes.
- The 14-day rule uses the span of history present, not necessarily 14 distinct days with entries. It is a useful lab demonstration approximation, not a statistical confidence interval.
- Today's manually entered transactions already affect the wallet balance. Tomorrow onward is projected; future-dated ledger transactions currently affect wallet balance at entry time, so scheduled bills are the preferred method for future costs.
- Changing historical entries triggers forecast regeneration. For heavy production workloads, background queuing or incremental computation would be appropriate.
