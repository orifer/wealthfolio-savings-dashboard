import { useState } from "react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@wealthfolio/ui";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "@wealthfolio/ui/chart";
import { formatMonthLabel } from "../lib/dates";
import type { MonthlySavingsRow } from "../types/savings";

interface MonthlySavingsChartProps {
  months: MonthlySavingsRow[];
  rollingAverageMonths: 0 | 3 | 6;
  savingsRateTargetPct: number | null;
  formatCurrency: (value: number) => string;
  formatCompactCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  onSelectMonth: (month: MonthlySavingsRow) => void;
}

type ChartMode = "savings" | "rate" | "cashflow";

interface ChartDatum {
  monthKey: string;
  label: string;
  savings: number;
  income: number;
  expenses: number;
  refunds: number;
  savingsRate: number | null;
  savingsRatePct: number | null;
  rollingAvgSavings: number | null;
  isIncomplete: boolean;
  row: MonthlySavingsRow;
}

export function MonthlySavingsChart({
  months,
  rollingAverageMonths,
  savingsRateTargetPct,
  formatCurrency,
  formatCompactCurrency,
  formatRate,
  onSelectMonth,
}: MonthlySavingsChartProps) {
  const [mode, setMode] = useState<ChartMode>("savings");

  const data: ChartDatum[] = months.map((m) => ({
    monthKey: m.monthKey,
    label: formatMonthLabel(m.monthKey),
    savings: Number(m.savings.toFixed(2)),
    income: Number(m.income.toFixed(2)),
    expenses: Number(m.expenses.toFixed(2)),
    refunds: Number(m.refunds.toFixed(2)),
    savingsRate: m.savingsRate,
    savingsRatePct:
      m.savingsRate !== null ? Number((m.savingsRate * 100).toFixed(1)) : null,
    rollingAvgSavings:
      m.rollingAvgSavings !== null ? Number(m.rollingAvgSavings.toFixed(2)) : null,
    isIncomplete: m.isIncomplete,
    row: m,
  }));

  const hasIncomplete = months.some((m) => m.isIncomplete);
  const hasTarget =
    savingsRateTargetPct !== null &&
    Number.isFinite(savingsRateTargetPct) &&
    savingsRateTargetPct > 0;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">Historical Monthly Savings</CardTitle>
          <CardDescription>
            Click any month to inspect the category breakdown and underlying transactions.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "rate" && hasTarget && (
            <Badge variant="secondary" className="text-xs font-mono">
              Target: {savingsRateTargetPct}%
            </Badge>
          )}
          {hasIncomplete && (
            <Badge variant="outline" className="text-xs font-normal">
              Striped = in progress
            </Badge>
          )}
          <Tabs value={mode} onValueChange={(val) => setMode(val as ChartMode)}>
            <TabsList>
              <TabsTrigger value="savings">Net Savings</TabsTrigger>
              <TabsTrigger value="rate">Savings Rate</TabsTrigger>
              <TabsTrigger value="cashflow">Income vs. Expenses</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>

      <CardContent>
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
              onClick={(state) => {
                const payload = (
                  state as { activePayload?: Array<{ payload?: ChartDatum }> } | null
                )?.activePayload?.[0]?.payload;
                if (payload?.row) {
                  onSelectMonth(payload.row);
                }
              }}
            >
              <defs>
                <pattern
                  id="savings-incomplete-pos"
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="6" height="6" fill="var(--color-emerald-500, #10b981)" fillOpacity="0.28" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--color-emerald-500, #10b981)"
                    strokeWidth="2.5"
                  />
                </pattern>
                <pattern
                  id="savings-incomplete-neg"
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="6" height="6" fill="var(--color-rose-500, #f43f5e)" fillOpacity="0.28" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--color-rose-500, #f43f5e)"
                    strokeWidth="2.5"
                  />
                </pattern>
              </defs>

              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/60" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={20}
                tick={{ fontSize: 12 }}
                className="fill-muted-foreground"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(val: number) =>
                  mode === "rate" ? `${val}%` : formatCompactCurrency(val)
                }
                width={mode === "rate" ? 56 : 72}
                tick={{ fontSize: 12 }}
                className="fill-muted-foreground"
              />
              <ReferenceLine y={0} className="stroke-border" strokeWidth={1.25} />
              {mode === "rate" && hasTarget && (
                <ReferenceLine
                  y={savingsRateTargetPct!}
                  stroke="var(--primary, #3b82f6)"
                  strokeDasharray="6 4"
                  strokeWidth={1.75}
                  label={{
                    value: `Target ${savingsRateTargetPct}%`,
                    position: "insideTopRight",
                    fontSize: 11,
                    fill: "var(--primary, #3b82f6)",
                  }}
                />
              )}
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const datum = payload[0]?.payload as ChartDatum | undefined;
                  if (!datum) return null;
                  return (
                    <div className="rounded-lg border bg-popover p-3 text-popover-foreground shadow-md text-xs space-y-1.5 min-w-[205px]">
                      <div className="flex items-center justify-between gap-2 font-semibold text-sm">
                        <span>{datum.label}</span>
                        {datum.isIncomplete && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            In progress
                          </Badge>
                        )}
                      </div>
                      <div className="space-y-1 pt-1 border-t">
                        <div className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Income</span>
                          <span className="font-mono font-medium">
                            {formatCurrency(datum.income)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Actual Expenses</span>
                          <span className="font-mono font-medium">
                            {formatCurrency(datum.expenses)}
                          </span>
                        </div>
                        {datum.refunds > 0 && (
                          <div className="flex justify-between gap-4 text-[11px] text-muted-foreground">
                            <span>↳ Refunds offset</span>
                            <span className="font-mono">-{formatCurrency(datum.refunds)}</span>
                          </div>
                        )}
                        <div className="flex justify-between gap-4 pt-1 border-t font-semibold">
                          <span>Monthly Savings</span>
                          <span
                            className={`font-mono ${
                              datum.savings >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {formatCurrency(datum.savings)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Savings Rate</span>
                          <span className="font-mono font-medium">
                            {formatRate(datum.savingsRate)}
                          </span>
                        </div>
                        {mode === "rate" && hasTarget && datum.savingsRatePct !== null && (
                          <div className="flex justify-between gap-4 text-[11px] text-muted-foreground">
                            <span>vs. {savingsRateTargetPct}% target</span>
                            <span
                              className={`font-mono ${
                                datum.savingsRatePct >= savingsRateTargetPct!
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {datum.savingsRatePct >= savingsRateTargetPct! ? "+" : ""}
                              {(datum.savingsRatePct - savingsRateTargetPct!).toFixed(1)} pp
                            </span>
                          </div>
                        )}
                        {mode === "savings" &&
                          datum.rollingAvgSavings !== null &&
                          rollingAverageMonths > 0 && (
                            <div className="flex justify-between gap-4">
                              <span className="text-muted-foreground">
                                {rollingAverageMonths}M Rolling Avg
                              </span>
                              <span className="font-mono">
                                {formatCurrency(datum.rollingAvgSavings)}
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  );
                }}
              />

              {mode === "savings" && (
                <>
                  <Bar
                    dataKey="savings"
                    name="Monthly Savings"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                    className="cursor-pointer"
                  >
                    {data.map((entry) => {
                      const fill = entry.isIncomplete
                        ? entry.savings >= 0
                          ? "url(#savings-incomplete-pos)"
                          : "url(#savings-incomplete-neg)"
                        : entry.savings >= 0
                          ? "var(--color-emerald-500, #10b981)"
                          : "var(--color-rose-500, #f43f5e)";
                      return (
                        <Cell
                          key={entry.monthKey}
                          fill={fill}
                          stroke={
                            entry.isIncomplete
                              ? entry.savings >= 0
                                ? "var(--color-emerald-500, #10b981)"
                                : "var(--color-rose-500, #f43f5e)"
                              : undefined
                          }
                          strokeDasharray={entry.isIncomplete ? "4 2" : undefined}
                        />
                      );
                    })}
                  </Bar>
                  {rollingAverageMonths > 0 && (
                    <Line
                      type="monotone"
                      dataKey="rollingAvgSavings"
                      name={`${rollingAverageMonths}M Rolling Avg`}
                      stroke="var(--primary, #3b82f6)"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      connectNulls
                    />
                  )}
                </>
              )}

              {mode === "rate" && (
                <Bar
                  dataKey="savingsRatePct"
                  name="Savings Rate (%)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={42}
                  className="cursor-pointer"
                >
                  {data.map((entry) => {
                    const isPos = (entry.savingsRatePct ?? 0) >= 0;
                    const fill = entry.isIncomplete
                      ? isPos
                        ? "url(#savings-incomplete-pos)"
                        : "url(#savings-incomplete-neg)"
                      : isPos
                        ? "var(--color-emerald-500, #10b981)"
                        : "var(--color-rose-500, #f43f5e)";
                    return (
                      <Cell
                        key={entry.monthKey}
                        fill={fill}
                        stroke={
                          entry.isIncomplete
                            ? isPos
                              ? "var(--color-emerald-500, #10b981)"
                              : "var(--color-rose-500, #f43f5e)"
                            : undefined
                        }
                        strokeDasharray={entry.isIncomplete ? "4 2" : undefined}
                      />
                    );
                  })}
                </Bar>
              )}

              {mode === "cashflow" && (
                <>
                  <Bar
                    dataKey="income"
                    name="Income"
                    fill="var(--color-emerald-500, #10b981)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey="expenses"
                    name="Actual Expenses"
                    fill="var(--color-rose-500, #f43f5e)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    className="cursor-pointer"
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
