import type { MonthlySavingsRow } from "../types/savings";

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize monthly savings rows into an RFC 4180 CSV string (newest month first).
 */
export function buildMonthlySavingsCsv(
  months: MonthlySavingsRow[],
  baseCurrency: string,
): string {
  const headers = [
    "Month",
    "Status",
    "Currency",
    "Income",
    "Gross Expenses",
    "Refunds",
    "Actual Expenses",
    "Monthly Savings",
    "Savings Rate (%)",
  ];

  const lines = [headers.join(",")];
  const descending = months.slice().reverse();

  for (const m of descending) {
    const row = [
      m.monthKey,
      m.isIncomplete ? "In progress" : "Completed",
      baseCurrency,
      m.income.toFixed(2),
      m.grossExpenses.toFixed(2),
      m.refunds.toFixed(2),
      m.expenses.toFixed(2),
      m.savings.toFixed(2),
      m.savingsRate !== null ? (m.savingsRate * 100).toFixed(2) : "",
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }

  return `${lines.join("\n")}\n`;
}
