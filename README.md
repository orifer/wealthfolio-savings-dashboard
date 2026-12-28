<div align="center">

# Savings Dashboard for Wealthfolio

**See how much money you *actually* save every month — and how your savings rate evolves over time.**

[![CI](https://github.com/orifer/wealthfolio-savings-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/orifer/wealthfolio-savings-dashboard/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/orifer/wealthfolio-savings-dashboard?display_name=tag&color=16a34a)](https://github.com/orifer/wealthfolio-savings-dashboard/releases/latest)
[![Wealthfolio](https://img.shields.io/badge/Wealthfolio-%E2%89%A5%203.14.0-eab308)](https://github.com/wealthfolio/wealthfolio)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

</div>

---

## Why Savings Dashboard?

Wealthfolio's built-in **Spending** dashboard tracks transfers into savings and investment accounts as a separate bucket. That shows *where you moved cash*, not *your true monthly economic surplus*.

**Savings Dashboard** is built on one clean, universal invariant:

$$\text{Monthly Savings} = \text{Total Income} - \text{Actual Expenses}$$
$$\text{Savings Rate} = \frac{\text{Monthly Savings}}{\text{Total Income}}$$

> **Example:** Earn `€4,500` and spend `€2,800` → you saved **`€1,700` (`37.8%`)**, whether you left it in checking, moved `€1,000` to savings, invested `€1,500` into ETFs, or pulled `€500` back from savings.

---

## Highlights

| Area | What You Get |
|---|---|
| **KPI Cards** | Last Completed Month (with radial savings-rate gauge & delta vs. average), Current Month (*In progress* with kept-vs-spent ratio bar), Average Monthly Pace (with sparkline & **projected annual savings**), and Total Saved for the period |
| **4-Mode Historical Chart** | Switch between **Net Savings** (with optional 3M/6M rolling average), **Cumulative Savings** (gradient area snowball), **Savings Rate (%)** (with optional target reference line), and **Income vs. Expenses** |
| **Where Your Income Went** | Multi-category income allocation donut showing **Saved + Top 5 Net Expense Categories + Other** so you immediately see what drives your savings rate |
| **Consistency & Highlights** | Positive savings streak badge, clickable **Best / Lowest Month** cards, and a rate-labeled **Monthly Savings Heatmap** |
| **Yearly Comparison** | Year-over-year summary table (Income, Expenses, Total Saved, Avg/Month, Rate, YoY %) + Jan–Dec multi-year seasonality overlay chart |
| **Transaction Audit Drawer** | Click any month bar, heatmap tile, or table row to inspect its **Expenses by Category** breakdown and every transaction grouped into *Income*, *Expenses*, *Refunds*, and *Excluded* |
| **Theme-Native & Exportable** | Uses Wealthfolio's native CSS theme tokens (`--gain`, `--loss`, `--primary`, `--chart-1..7`), supports light/dark/custom themes, configurable date ranges (`6M`, `1Y`, `2Y`, `YTD`, `All`, `Custom`), and one-click **CSV Export** |

---

## Install in 30 Seconds

Works with **Wealthfolio Desktop** and **self-hosted Docker** (Unraid, Compose, etc.) on **Wealthfolio `3.14.0+`**.

1. Download the latest `savings-dashboard-<version>.zip` from [**GitHub Releases**](https://github.com/orifer/wealthfolio-savings-dashboard/releases/latest).
2. Open Wealthfolio and navigate to **Settings → Addons**.
3. Click **Install from File** and select the downloaded `.zip`.
4. Review and approve the requested permissions.
5. Open **Savings** from the left sidebar.

> Addon files and preferences (`ctx.api.storage`) are stored inside Wealthfolio's persistent `/data` directory, so they survive container restarts and upgrades automatically.

---

## Financial Calculation Rules

| Classification | What Is Included | Effect on Savings |
|---|---|---|
| **Income** | External inflows (`DEPOSIT`, plus `DIVIDEND` and `INTEREST` when enabled in Settings) | **Adds** to Income & Savings |
| **Actual Expenses** | External outflows (`WITHDRAWAL`, plus `FEE` and `TAX` when enabled in Settings), net of refunds | **Subtracts** from Savings |
| **Refunds & Reimbursements** | Positive inflows assigned to an **Expense** category, `CREDIT` activities, and refund subtypes (`FEE_REFUND`, `TAX_REFUND`, `REBATE`, `REVERSAL`) | **Reduces** Actual Expenses (never inflates Income or distorts Savings Rate) |
| **Excluded** | Internal transfers (`TRANSFER_IN`, `TRANSFER_OUT`, linked transfer pairs, `saving`/`neutral` buckets), savings withdrawals, investment trades (`BUY`, `SELL`), splits/adjustments (`SPLIT`, `ADJUSTMENT`), and `VOID`/`DRAFT` rows | **Zero effect** |

### Additional Safeguards
- **Split Transactions**: Evaluated per split allocation so mixed splits (e.g. part expense, part savings transfer) are classified accurately.
- **No Double Counting**: Deduplicated by activity ID, with both legs of internal transfers excluded.
- **Multi-Currency Conversion**: Converts foreign currencies into Wealthfolio's base currency in priority order: Wealthfolio's `netAmountBase` → historical date FX (`exchangeRates.getRatesForDates`) → activity `fxRate` (when account currency matches base currency) → latest FX rate (direct, inverse, or USD-triangulated). Transactions with missing FX rates are excluded and flagged in a banner rather than silently treated as 1:1.
- **Incomplete Current Month**: Marked *In progress*, drawn with a striped bar, and excluded from historical averages by default (configurable in Settings).

---

## Permissions

Every data permission is **read-only**; `files.openSaveDialog` is used only when you click **Export**:

| Permission | Functions | Purpose |
|---|---|---|
| `accounts` | `getAll` | Read account names, types, and currencies for display and account filtering |
| `activities` | `getAll`, `searchCashActivities` | Read transaction history and enriched cash-flow/category metadata |
| `spending` | `isEnabled`, `getCategories` | Read category taxonomies (`expense`, `income`, `saving`) for refund detection and category breakdowns |
| `currency` | `getAll`, `getRatesForDates` | Convert multi-currency transactions into your Wealthfolio base currency |
| `settings` | `get` | Read your configured base currency and timezone |
| `events` | `onUpdateComplete` | Refresh the dashboard automatically when portfolio or transaction data updates |
| `files` | `openSaveDialog` | Save exported monthly breakdown CSV files |

---

## Build from Source

Requires **Node.js `20+`**.

```bash
# Install dependencies
npm install

# Type-check & run automated financial calculation tests
npm run type-check
npm test

# Build production bundle & create installable .zip in dist/
npm run bundle
```

### Local Development

```bash
# Watch unit tests
npm run test:watch

# Run Wealthfolio addon dev server (live reload)
npm run dev:server
```

---

## Known Limitations

- **Uncategorized refunds**: If Spending is disabled or a refund arrives as a plain `DEPOSIT` with no Expense category and no refund subtype, it cannot be distinguished from income. Assigning refunds to an Expense category in Wealthfolio resolves this automatically.
- **Unlinked manual transfers**: Transfers recorded as `TRANSFER_IN`/`TRANSFER_OUT` or linked in Wealthfolio are always excluded. If a transfer was manually entered as an unlinked `DEPOSIT` + `WITHDRAWAL`, link the pair as a transfer in Wealthfolio.
- **Missing FX rates**: Foreign-currency transactions without an available exchange rate in Wealthfolio are excluded and surfaced in a warning banner until a rate is added.

---

## License

[MIT](https://opensource.org/licenses/MIT)
