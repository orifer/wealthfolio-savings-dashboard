import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@wealthfolio/ui";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "@wealthfolio/ui/chart";
import { Award, TrendingDown } from "lucide-react";
import { formatMonthLabel } from "../lib/dates";
import type { MonthlySavingsRow, SavingsSummary } from "../types/savings";

const EMERALD = "#10b981";
const ROSE = "#f43f5e";
const MUTED_SLICE = "#64748b";

interface SavingsInsightsRowProps {
  summary: SavingsSummary;
  months: MonthlySavingsRow[];
  formatCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  onSelectMonth: (month: MonthlySavingsRow) => void;
}

export function SavingsInsightsRow({
  summary,
  months,
  formatCurrency,
  formatRate,
  onSelectMonth,
}: SavingsInsightsRowProps) {
  const completed = months.filter((m) => !m.isIncomplete);
  const pool = completed.length > 0 ? completed : months;

  let bestMonth: MonthlySavingsRow | null = null;
  let lowestMonth: MonthlySavingsRow | null = null;
  let positiveCount = 0;

  for (const m of pool) {
    if (m.savings >= 0) positiveCount += 1;
    if (!bestMonth || m.savings > bestMonth.savings) bestMonth = m;
    if (!lowestMonth || m.savings < lowestMonth.savings) lowestMonth = m;
  }

  const periodRate =
    summary.totalIncome > 0 ? summary.totalSavings / summary.totalIncome : null;

  const savedSlice = Math.max(0, summary.totalSavings);
  const expenseSlice = Math.max(0, summary.totalExpenses);
  const hasPieData = savedSlice > 0 || expenseSlice > 0;

  const pieData = hasPieData
    ? [
        { name: "Saved", value: Number(savedSlice.toFixed(2)), color: EMERALD },
        { name: "Actual Expenses", value: Number(expenseSlice.toFixed(2)), color: ROSE },
      ]
    : [{ name: "No data", value: 1, color: MUTED_SLICE }];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Left: Income Allocation Donut */}
      <Card className="lg:col-span-5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Where Your Income Went</CardTitle>
          <CardDescription>
            Share of total income kept as savings vs. spent in the selected period.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div style={{ width: 190, height: 190, position: "relative", flexShrink: 0 }}>
              <ResponsiveContainer width={190} height={190}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={hasPieData ? 3 : 0}
                    strokeWidth={0}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  {hasPieData && (
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [
                        typeof val === "number" ? formatCurrency(val) : "—",
                        String(name),
                      ]}
                      contentStyle={{
                        backgroundColor: "var(--popover)",
                        borderColor: "var(--border)",
                        borderRadius: "0.5rem",
                        fontSize: "0.75rem",
                      }}
                    />
                  )}
                </PieChart>
              </ResponsiveContainer>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <span
                  className="text-xl font-bold font-mono tabular-nums"
                  style={{ color: (periodRate ?? 0) >= 0 ? EMERALD : ROSE }}
                >
                  {formatRate(periodRate)}
                </span>
                <span className="text-[11px] text-muted-foreground">saved</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 9999,
                      backgroundColor: EMERALD,
                      display: "inline-block",
                    }}
                  />
                  Total Saved
                </span>
                <span
                  className="font-mono font-semibold tabular-nums"
                  style={{ color: summary.totalSavings >= 0 ? EMERALD : ROSE }}
                >
                  {formatCurrency(summary.totalSavings)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 9999,
                      backgroundColor: ROSE,
                      display: "inline-block",
                    }}
                  />
                  Actual Expenses
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatCurrency(summary.totalExpenses)}
                </span>
              </div>

              {summary.totalRefunds > 0 && (
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-1 border-t">
                  <span>Refunds offset</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(summary.totalRefunds)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-1 border-t">
                <span>Positive savings months</span>
                <span className="font-mono font-medium text-foreground">
                  {positiveCount} / {pool.length}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Right: Period Highlights (Best & Lowest Month + Consistency Strip) */}
      <Card className="lg:col-span-7">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Period Highlights</CardTitle>
          <CardDescription>
            Standout months and monthly consistency ({completed.length > 0 ? "completed months" : "all months in range"}).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {bestMonth && (
              <button
                type="button"
                onClick={() => onSelectMonth(bestMonth!)}
                className="rounded-lg border p-4 text-left transition-colors hover:bg-muted/40 cursor-pointer"
                style={{ borderColor: "rgba(16, 185, 129, 0.3)" }}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Award className="h-3.5 w-3.5" style={{ color: EMERALD }} />
                    Best Month
                  </span>
                  <span>{formatMonthLabel(bestMonth.monthKey)}</span>
                </div>
                <div
                  className="mt-2 text-xl font-bold font-mono tabular-nums"
                  style={{ color: EMERALD }}
                >
                  {formatCurrency(bestMonth.savings)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {formatRate(bestMonth.savingsRate)} savings rate • Click to inspect
                </div>
              </button>
            )}

            {lowestMonth && (
              <button
                type="button"
                onClick={() => onSelectMonth(lowestMonth!)}
                className="rounded-lg border p-4 text-left transition-colors hover:bg-muted/40 cursor-pointer"
                style={{ borderColor: "rgba(244, 63, 94, 0.3)" }}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <TrendingDown className="h-3.5 w-3.5" style={{ color: ROSE }} />
                    Lowest Month
                  </span>
                  <span>{formatMonthLabel(lowestMonth.monthKey)}</span>
                </div>
                <div
                  className="mt-2 text-xl font-bold font-mono tabular-nums"
                  style={{ color: lowestMonth.savings >= 0 ? "inherit" : ROSE }}
                >
                  {formatCurrency(lowestMonth.savings)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {formatRate(lowestMonth.savingsRate)} savings rate • Click to inspect
                </div>
              </button>
            )}
          </div>

          {/* Visual Monthly Consistency Strip */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Monthly Savings Heatmap</span>
              <span>Click any tile to audit</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {months.map((m) => {
                const rate = m.savingsRate ?? 0;
                let bg = "rgba(16, 185, 129, 0.25)";
                if (m.savings < 0) {
                  bg = "rgba(244, 63, 94, 0.45)";
                } else if (rate >= 0.4) {
                  bg = "rgba(16, 185, 129, 0.85)";
                } else if (rate >= 0.25) {
                  bg = "rgba(16, 185, 129, 0.58)";
                } else if (rate >= 0.1) {
                  bg = "rgba(16, 185, 129, 0.35)";
                }
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => onSelectMonth(m)}
                    title={`${formatMonthLabel(m.monthKey)}: ${formatCurrency(m.savings)} (${formatRate(m.savingsRate)})`}
                    className="rounded-md px-2.5 py-1.5 text-[11px] font-mono transition-transform hover:scale-105 cursor-pointer"
                    style={{
                      backgroundColor: bg,
                      border: m.isIncomplete ? "1px dashed rgba(245, 158, 11, 0.85)" : "1px solid transparent",
                      color: rate >= 0.4 || m.savings < 0 ? "#ffffff" : "inherit",
                    }}
                  >
                    {formatMonthLabel(m.monthKey).split(" ")[0]}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
