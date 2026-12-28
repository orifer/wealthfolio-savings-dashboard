# Changelog

All notable changes to the **Savings Dashboard** addon will be documented in this file.

## [1.0.0] - 2026-12-28

### Added
- True monthly savings calculation engine (`Monthly Savings = Total Income - Actual Expenses`).
- Exclusion of internal transfers (checking, savings, investment), savings withdrawals, trades, and asset valuations.
- Category-aware refund and reimbursement handling (offsetting expenses instead of inflating income).
- Multi-currency conversion to Wealthfolio's base currency using historical FX rates with spot-rate fallback and missing-FX warnings.
- KPI cards, historical monthly savings chart (with Net Savings / Income vs. Expenses modes, striped incomplete-month bar, and rolling average overlay), yearly comparison table & seasonality chart, monthly breakdown table, and clickable transaction audit drawer.
- Configurable date ranges (`6M`, `1Y`, `2Y`, `YTD`, `All`, `Custom`) and persistent addon settings via `ctx.api.storage`.
- Automated Vitest test suite covering core financial invariants.
