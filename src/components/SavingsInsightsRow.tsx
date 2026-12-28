import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@wealthfolio/ui";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "@wealthfolio/ui/chart";
import { Award, Flame, TrendingDown } from "lucide-react";
import { computePeriodCategoryBreakdown } from "../lib/aggregator";
import { formatMonthLabel } from "../lib/dates";
import { tint, WF_COLORS } from "../lib/theme";
import type { MonthlySavingsRow, SavingsSummary } from "../types/savings";

interface SavingsInsightsRowProps {
  summary: SavingsSummary;
  months: MonthlySavingsRow[];
  formatCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  onSelectMonth: (month: MonthlySavingsRow) => void;
}

interface AllocationSlice {
  name: string;
  value: number;
  pctOfIncome: number | null;
  color: string;
  isSavings?: boolean;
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

  // Build multi-category allocation slices: Saved + Top 5 Expense Categories + Other
  const allocationSlices: AllocationSlice[] = useMemo(() => {
    const categories = computePeriodCategoryBreakdown(months).filter((c) => c.netAmount > 0);
    const hasNamedCategories =
      categories.length > 1 ||
      (categories.length === 1 && categories[0].categoryName !== "Uncategorized");

    const slices: AllocationSlice[] = [];
    const totalIncome = summary.totalIncome;

    if (summary.totalSavings > 0) {
      slices.push({
        name: "Saved",
        value: Number(summary.totalSavings.toFixed(2)),
        pctOfIncome: totalIncome > 0 ? summary.totalSavings / totalIncome : null,
        color: WF_COLORS.gain,
        isSavings: true,
      });
    }

    if (hasNamedCategories) {
      const top = categories.slice(0, 5);
      const rest = categories.slice(5);
      top.forEach((cat, idx) => {
        slices.push({
          name: cat.categoryName,
          value: Number(cat.netAmount.toFixed(2)),
          pctOfIncome: totalIncome > 0 ? cat.netAmount / totalIncome : null,
          color: WF_COLORS.charts[idx % WF_COLORS.charts.length],
        });
      });
      const restSum = rest.reduce((acc, c) => acc + c.netAmount, 0);
      if (restSum > 0) {
        slices.push({
          name: `Other (${rest.length} categories)`,
          value: Number(restSum.toFixed(2)),
          pctOfIncome: totalIncome > 0 ? restSum / totalIncome : null,
          color: WF_COLORS.muted,
        });
      }
    } else if (summary.totalExpenses > 0) {
      slices.push({
        name: "Actual Expenses",
        value: Number(summary.totalExpenses.toFixed(2)),
        pctOfIncome: totalIncome > 0 ? summary.totalExpenses / totalIncome : null,
        color: WF_COLORS.loss,
      });
    }

    return slices;
  }, [months, summary.totalIncome, summary.totalSavings, summary.totalExpenses]);

  const hasPieData = allocationSlices.length > 0;
  const chartSlices = hasPieData
    ? allocationSlices
    : [{ name: "No data", value: 1, pctOfIncome: null, color: WF_COLORS.muted }];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
        gap: "1rem",
      }}
    >
      {/* Left: Income Allocation by Savings + Top Expense Categories */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Where Your Income Went</CardTitle>
          <CardDescription>
            Savings alongside your top net expense categories for the selected period.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div style={{ width: 184, height: 184, position: "relative", flexShrink: 0 }}>
              <ResponsiveContainer width={184} height={184}>
                <PieChart>
                  <Pie
                    data={chartSlices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={hasPieData ? 2.5 : 0}
                    strokeWidth={0}
                  >
                    {chartSlices.map((entry) => (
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
                  style={{ color: (periodRate ?? 0) >= 0 ? WF_COLORS.gain : WF_COLORS.loss }}
                >
                  {formatRate(periodRate)}
                </span>
                <span className="text-[11px] text-muted-foreground">saved</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2 text-xs">
              {allocationSlices.map((slice) => (
                <div
                  key={slice.name}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: 9999,
                        backgroundColor: slice.color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      className={`truncate ${
                        slice.isSavings ? "font-semibold text-foreground" : "text-muted-foreground"
                      }`}
                      title={slice.name}
                    >
                      {slice.name}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums shrink-0 flex items-center gap-2">
                    <span
                      className={slice.isSavings ? "font-semibold" : "font-medium"}
                      style={slice.isSavings ? { color: WF_COLORS.gain } : undefined}
                    >
                      {formatCurrency(slice.value)}
                    </span>
                    {slice.pctOfIncome !== null && (
                      <span className="text-muted-foreground" style={{ minWidth: 34, textAlign: "right" }}>
                        {(slice.pctOfIncome * 100).toFixed(0)}%
                      </span>
                    )}
                  </span>
                </div>
              ))}
              {summary.totalRefunds > 0 && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-2 border-t">
                  <span>Refunds netted against expenses</span>
                  <span className="font-mono tabular-nums">
                    −{formatCurrency(summary.totalRefunds)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Right: Standout Months, Streak & Rate Heatmap */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Consistency &amp; Highlights</CardTitle>
              <CardDescription>
                {positiveCount} of {pool.length} {completed.length > 0 ? "completed" : ""} months positive
              </CardDescription>
            </div>
            {summary.positiveStreakMonths > 0 && (
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: tint(WF_COLORS.gain, 14),
                  color: WF_COLORS.gain,
                }}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{summary.positiveStreakMonths}m streak</span>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "0.75rem",
            }}
          >
            {bestMonth && (
              <button
                type="button"
                onClick={() => onSelectMonth(bestMonth!)}
                className="rounded-lg border p-3.5 text-left transition-colors hover:bg-muted/40 cursor-pointer"
                style={{ borderColor: tint(WF_COLORS.gain, 30) }}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Award className="h-3.5 w-3.5" style={{ color: WF_COLORS.gain }} />
                    Best
                  </span>
                  <span>{formatMonthLabel(bestMonth.monthKey)}</span>
                </div>
                <div
                  className="mt-1.5 text-lg font-bold font-mono tabular-nums"
                  style={{ color: WF_COLORS.gain }}
                >
                  {formatCurrency(bestMonth.savings)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {formatRate(bestMonth.savingsRate)} savings rate
                </div>
              </button>
            )}

            {lowestMonth && (
              <button
                type="button"
                onClick={() => onSelectMonth(lowestMonth!)}
                className="rounded-lg border p-3.5 text-left transition-colors hover:bg-muted/40 cursor-pointer"
                style={{ borderColor: tint(WF_COLORS.loss, 30) }}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <TrendingDown className="h-3.5 w-3.5" style={{ color: WF_COLORS.loss }} />
                    Lowest
                  </span>
                  <span>{formatMonthLabel(lowestMonth.monthKey)}</span>
                </div>
                <div
                  className="mt-1.5 text-lg font-bold font-mono tabular-nums"
                  style={{ color: lowestMonth.savings >= 0 ? "inherit" : WF_COLORS.loss }}
                >
                  {formatCurrency(lowestMonth.savings)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {formatRate(lowestMonth.savingsRate)} savings rate
                </div>
              </button>
            )}
          </div>

          {/* Monthly Savings Rate Heatmap */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Monthly Savings Rate Heatmap</span>
              <span>Click any tile to inspect</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {months.map((m) => {
                const rate = m.savingsRate ?? 0;
                const isNeg = m.savings < 0;
                let bg = tint(WF_COLORS.gain, 14);
                if (isNeg) {
                  bg = tint(WF_COLORS.loss, 28);
                } else if (rate >= 0.4) {
                  bg = tint(WF_COLORS.gain, 42);
                } else if (rate >= 0.25) {
                  bg = tint(WF_COLORS.gain, 28);
                } else if (rate >= 0.1) {
                  bg = tint(WF_COLORS.gain, 18);
                }
                const shortLabel = formatMonthLabel(m.monthKey).split(" ")[0];
                const rateLabel =
                  m.savingsRate === null ? "—" : `${Math.round(m.savingsRate * 100)}%`;

                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => onSelectMonth(m)}
                    title={`${formatMonthLabel(m.monthKey)}: ${formatCurrency(m.savings)} (${formatRate(m.savingsRate)})`}
                    className="rounded-md px-2.5 py-1.5 text-center transition-transform hover:scale-105 cursor-pointer"
                    style={{
                      minWidth: 52,
                      backgroundColor: bg,
                      border: m.isIncomplete
                        ? `1px dashed ${WF_COLORS.warning}`
                        : `1px solid ${tint(isNeg ? WF_COLORS.loss : WF_COLORS.gain, 25)}`,
                    }}
                  >
                    <div className="text-[10px] text-muted-foreground leading-tight">
                      {shortLabel}
                    </div>
                    <div
                      className="text-xs font-mono font-semibold leading-tight mt-0.5"
                      style={{ color: isNeg ? WF_COLORS.loss : WF_COLORS.gain }}
                    >
                      {rateLabel}
                    </div>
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
