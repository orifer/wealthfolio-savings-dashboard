# Savings Dashboard (Wealthfolio Addon)

[![CI](https://github.com/orifer/wealthfolio-savings-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/orifer/wealthfolio-savings-dashboard/actions/workflows/ci.yml)

A Wealthfolio addon that measures **true monthly savings** and how they evolve over time:

$$\text{Monthly Savings} = \text{Total Income} - \text{Actual Expenses}$$
$$\text{Savings Rate} = \frac{\text{Monthly Savings}}{\text{Total Income}}$$

Unlike Wealthfolio's built-in Spending dashboard—which tracks transfers into savings and investment accounts as a separate bucket—**Savings Dashboard** focuses strictly on real economic surplus: money coming in minus money actually spent, regardless of where you park or invest the surplus.

---

## Features

- **KPI Overview**:
  - Last completed month's savings and savings rate
  - Current in-progress month's savings (visually distinguished with an *In progress* badge)
  - Average monthly savings and weighted savings rate (excludes the incomplete current month by default, with a toggle in Settings)
  - Total saved, total income, and total expenses for the selected period
- **Historical Monthly Savings Chart**:
  - Switch between **Net Savings** (color-coded positive/negative bars with a hatched bar for the current incomplete month and an optional 3- or 6-month rolling average overlay), **Savings Rate (%)** (with an optional configurable target reference line), and **Income vs. Expenses**
  - Click any month bar to inspect the category breakdown and audit every underlying transaction
- **Yearly Comparisons**:
  - Year-by-year table of Income, Expenses, Total Saved, Average Monthly Savings, Savings Rate, and YoY change
  - Multi-year Jan–Dec overlay chart for spotting seasonal trends
- **Monthly Breakdown, Category Drill-Down & CSV Export**:
  - Sortable monthly table with click-to-inspect drill-down showing **Expenses by Category** (clickable to filter) and transactions grouped into **Income**, **Expenses**, **Refunds**, and **Excluded (Transfers & Trades)**
  - One-click **Export** to CSV for the selected date range
- **Configurable Date Ranges**: `6M`, `1Y`, `2Y`, `YTD`, `All`, or any **Custom** month-to-month range
- **Multi-Currency Support**: Automatically converts foreign-currency transactions into Wealthfolio's base currency
- **Native Theme Integration**: Built with `@wealthfolio/ui` and Wealthfolio's theme tokens (supports light and dark modes automatically)

---

## Financial Calculation Rules

1. **Income**: External inflows (`DEPOSIT`, plus `DIVIDEND` and `INTEREST` when enabled in Settings).
2. **Actual Expenses**: External outflows (`WITHDRAWAL`, plus `FEE` and `TAX` when enabled in Settings), **minus refunds**.
3. **Refunds & Reimbursements**:
   - Positive inflows assigned to an **Expense** category in Wealthfolio (when Spending is enabled), `CREDIT` activities, and refund subtypes (`FEE_REFUND`, `TAX_REFUND`, `REBATE`, `REVERSAL`) offset expenses rather than inflating income—keeping your savings rate accurate.
   - Split transactions are evaluated per split so mixed splits (e.g. part expense, part savings transfer) are handled accurately.
4. **Excluded (Zero Impact on Savings)**:
   - Internal transfers between your own accounts (`TRANSFER_IN`, `TRANSFER_OUT`, linked transfer pairs, and `saving`/`neutral` cash-flow buckets), including transfers to/from savings and investment accounts.
   - Withdrawals from savings back to checking (internal transfers do not count as income).
   - Investment trades (`BUY`, `SELL`), stock splits (`SPLIT`), adjustments (`ADJUSTMENT`), and asset price appreciation.
   - `VOID` and `DRAFT` activities.
5. **Deduplication**: Activities are deduplicated by activity ID, and both legs of internal transfers are excluded so transactions are never double-counted.
6. **Multi-Currency Conversion**:
   - Uses Wealthfolio's own base-currency conversion (`CashActivity.netAmountBase`) when available, then historical exchange rates on the transaction date via `exchangeRates.getRatesForDates()`, then activity-level `fxRate` (when the account currency matches the base currency), then latest available rates (direct, inverse, or USD-triangulated).
   - Transactions whose currency has no available exchange rate are excluded and surfaced in a warning banner rather than silently treated as 1:1.
7. **Incomplete Months**: The current calendar month is marked *In progress*, drawn with a striped bar on the chart, and excluded from historical averages by default so averages do not dip at the start of each month.

---

## Requirements

- **Wealthfolio** `3.14.0` or newer (Desktop or self-hosted Docker/Unraid)
- **Node.js** `20+` (for building from source)

---

## Build & Package

```bash
# 1. Install dependencies
npm install

# 2. Run type-check and automated tests
npm run type-check
npm test

# 3. Build and create the installable .zip bundle
npm run bundle
```

This generates `dist/savings-dashboard-1.0.0.zip`.

---

## Installation (Self-Hosted Docker / Unraid & Desktop)

1. Download the latest `savings-dashboard-<version>.zip` from the [GitHub Releases](https://github.com/orifer/wealthfolio-savings-dashboard/releases) page (or build it locally with `npm run bundle`).
2. Open your Wealthfolio web UI (e.g. `http://<unraid-ip>:8088`) or Desktop app.
3. Go to **Settings → Addons**.
4. Click **Install from File** (or drag-and-drop) and select the `.zip` file.
5. Review and approve the requested read-only permissions.
6. Click **Savings** in the left sidebar.

Because Wealthfolio stores installed addons and addon settings (`ctx.api.storage`) inside its persistent `/data` volume, the addon and your dashboard preferences automatically survive container restarts and upgrades on Unraid.

---

## Permissions Requested

All permissions are **read-only**:

| Permission | Functions | Why it is needed |
|---|---|---|
| `accounts` | `getAll` | List accounts for display and account filtering in Settings |
| `activities` | `getAll`, `searchCashActivities` | Read transaction history and enriched cash-flow/category metadata |
| `spending` | `isEnabled`, `getCategories` | Read category taxonomies (`expense`/`income`/`saving`) to detect categorized refunds |
| `currency` | `getAll`, `getRatesForDates` | Convert multi-currency transactions to your Wealthfolio base currency |
| `settings` | `get` | Read your configured base currency and timezone |
| `events` | `onUpdateComplete` | Refresh the dashboard automatically when transactions change |
| `files` | `openSaveDialog` | Export your monthly savings breakdown to a CSV file |

---

## Known Limitations

- **Uncategorized refunds**: If Wealthfolio's Spending module is disabled or a refund arrives as a plain `DEPOSIT` with no Expense category and no refund subtype, the addon cannot distinguish it from regular income. Categorizing refunds under an Expense category in Wealthfolio resolves this automatically.
- **Unlinked transfers recorded as plain `DEPOSIT`/`WITHDRAWAL`**: Transfers recorded as `TRANSFER_IN`/`TRANSFER_OUT` or linked via Wealthfolio's transfer linker are always excluded. If a transfer between two accounts was manually entered as an unlinked `DEPOSIT` and `WITHDRAWAL` (without a `saving` category), link it as a transfer in Wealthfolio so it is excluded.
- **Missing historical FX rates**: If Wealthfolio has no exchange rate configured for a foreign currency, affected transactions are excluded and flagged in a banner until the rate is added in Wealthfolio.

---

## Development

```bash
# Run unit tests in watch mode
npm run test:watch

# Run Wealthfolio addon dev server (live reload against local Wealthfolio)
npm run dev:server
```

## License

MIT
