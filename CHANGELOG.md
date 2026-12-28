# Changelog

All notable changes to the **Savings Dashboard** addon will be documented in this file.

## [1.3.1] - 2026-12-28

### Fixed
- Fixed table header and cell alignment in **Monthly Breakdown** and **Yearly Comparison** using explicit inline `textAlign` styles so numeric columns align cleanly under their headers across all Wealthfolio themes.

### Docs
- Revamped `README.md` with badges, feature overview, financial rules table, and quick-install instructions.

## [1.3.0] - 2026-12-28

### Changed
- Adopted Wealthfolio's native CSS theme tokens (`--gain`, `--loss`, `--primary`, `--warning`, `--chart-1..7`, and `color-mix` tints) so every chart, badge, gauge, and heatmap matches your active Wealthfolio theme and gain/loss color preference seamlessly.
- Fixed side-by-side responsive grid layouts (`Where Your Income Went`, `Consistency & Highlights`, and `Yearly Comparison`) using native CSS grid.
- Upgraded **Where Your Income Went** from a 2-slice donut to a multi-category income allocation donut (**Saved + Top 5 Expense Categories + Other**).

### Added
- **Projected annual savings pace** (`averageMonthlySavings × 12`) on the Average Monthly Pace KPI card.
- **Delta vs. average** (`+/− vs avg`) on Last Completed Month.
- **Positive savings streak** badge (`Nm streak`) and **rate-labeled Monthly Savings Heatmap** tiles.

## [1.2.0] - 2026-12-28

### Fixed
- Fixed chart containers collapsing to 0px height in Wealthfolio's host stylesheet by using explicit inline dimensions and semantic SVG/CSS colors (all charts and emerald/rose accents now render reliably across every Wealthfolio theme).

### Added
- **Cumulative Savings** gradient area chart mode on the main historical chart.
- **Where Your Income Went** donut chart showing Saved vs. Actual Expenses with the period savings rate centered inside.
- **Period Highlights & Monthly Savings Heatmap**: clickable Best Month / Lowest Month cards and a color-coded monthly consistency heatmap.
- **Visual KPI cards**: circular savings-rate radial gauge on Last Completed Month, kept-vs-spent progress bars on Current Month and Total Saved, and a completed-months sparkline on Average Monthly Savings.
- **Inline savings-rate visual bars** in the Monthly Breakdown table.

## [1.1.0] - 2026-12-28

### Added
- **Savings Rate (%) chart mode** with an optional configurable **Savings Rate Target** reference line in Settings.
- **Expenses by Category breakdown** inside the Month Audit Drawer, netting category refunds and allowing one-click filtering of transactions by category.
- **CSV export** for the monthly savings breakdown table (`ctx.api.files.openSaveDialog` with browser download fallback).

## [1.0.0] - 2026-12-28

### Added
- True monthly savings calculation engine (`Monthly Savings = Total Income - Actual Expenses`).
- Exclusion of internal transfers (checking, savings, investment), savings withdrawals, trades, and asset valuations.
- Category-aware refund and reimbursement handling (offsetting expenses instead of inflating income).
- Multi-currency conversion to Wealthfolio's base currency using historical FX rates with spot-rate fallback and missing-FX warnings.
- KPI cards, historical monthly savings chart (with Net Savings / Income vs. Expenses modes, striped incomplete-month bar, and rolling average overlay), yearly comparison table & seasonality chart, monthly breakdown table, and clickable transaction audit drawer.
- Configurable date ranges (`6M`, `1Y`, `2Y`, `YTD`, `All`, `Custom`) and persistent addon settings via `ctx.api.storage`.
- Automated Vitest test suite covering core financial invariants.
