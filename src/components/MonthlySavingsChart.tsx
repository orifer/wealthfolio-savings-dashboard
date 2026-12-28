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
  Area,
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
import { tint, WF_COLORS } from "../lib/theme";
import type { MonthlySavingsRow } from "../types/savings";

const EMERALD = WF_COLORS.gain;
const ROSE = WF_COLORS.loss;
const BLUE = WF_COLORS.accent;
const AMBER = WF_COLORS.warning;

interface MonthlySavingsChartProps {
  months: MonthlySavingsRow[];
  rollingAverageMonths: 0 | 3 | 6;
  savingsRateTargetPct: number | null;
  formatCurrency: (value: number) => string;
  formatCompactCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  onSelectMonth: (month: MonthlySavingsRow) => void;
}

type ChartMode = "savings" | "cumulative" | "rate" | "cashflow";

interface ChartDatum {
  monthKey: string;
  label: string;
  savings: number;
  cumulativeSavings: number;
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

  let runningTotal = 0;
  const data: ChartDatum[] = months.map((m) => {
    runningTotal += m.savings;
    return {
      monthKey: m.monthKey,
      label: formatMonthLabel(m.monthKey),
      savings: Number(m.savings.toFixed(2)),
      cumulativeSavings: Number(runningTotal.toFixed(2)),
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
    };
  });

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
            Click any month to inspect its category breakdown and underlying transactions.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === "rate" && hasTarget && (
            <Badge
              variant="secondary"
              className="text-xs font-mono"
              style={{ color: BLUE }}
            >
              Target: {savingsRateTargetPct}%
            </Badge>
          )}
          {hasIncomplete && (mode === "savings" || mode === "rate") && (
            <Badge
              variant="outline"
              className="text-xs font-normal"
              style={{ borderColor: tint(AMBER, 45), color: AMBER }}
            >
              Striped = in progress
            </Badge>
          )}
          <Tabs value={mode} onValueChange={(val) => setMode(val as ChartMode)}>
            <TabsList>
              <TabsTrigger value="savings">Net Savings</TabsTrigger>
              <TabsTrigger value="cumulative">Cumulative</TabsTrigger>
              <TabsTrigger value="rate">Savings Rate</TabsTrigger>
              <TabsTrigger value="cashflow">Income vs. Expenses</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>

      <CardContent>
        <div style={{ width: "100%", height: 340 }}>
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart
              data={data}
              margin={{ top: 14, right: 16, left: 4, bottom: 6 }}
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
                <linearGradient id="savings-bar-pos" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={EMERALD} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={EMERALD} stopOpacity={0.62} />
                </linearGradient>
                <linearGradient id="savings-bar-neg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={ROSE} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={ROSE} stopOpacity={0.62} />
                </linearGradient>
                <linearGradient id="savings-area-cum" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={EMERALD} stopOpacity={0.38} />
                  <stop offset="100%" stopColor={EMERALD} stopOpacity={0.02} />
                </linearGradient>
                <pattern
                  id="savings-incomplete-pos"
                  width="7"
                  height="7"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="7" height="7" fill={EMERALD} fillOpacity={0.22} />
                  <line x1="0" y1="0" x2="0" y2="7" stroke={EMERALD} strokeWidth="2.5" />
                </pattern>
                <pattern
                  id="savings-incomplete-neg"
                  width="7"
                  height="7"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="7" height="7" fill={ROSE} fillOpacity={0.22} />
                  <line x1="0" y1="0" x2="0" y2="7" stroke={ROSE} strokeWidth="2.5" />
                </pattern>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="currentColor"
                strokeOpacity={0.12}
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                minTickGap={16}
                tick={{ fontSize: 12, fill: "currentColor", opacity: 0.65 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(val: number) =>
                  mode === "rate" ? `${val}%` : formatCompactCurrency(val)
                }
                width={mode === "rate" ? 56 : 72}
                tick={{ fontSize: 12, fill: "currentColor", opacity: 0.65 }}
              />
              <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.25} strokeWidth={1.2} />
              {mode === "rate" && hasTarget && (
                <ReferenceLine
                  y={savingsRateTargetPct!}
                  stroke={BLUE}
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  label={{
                    value: `Target ${savingsRateTargetPct}%`,
                    position: "insideTopRight",
                    fontSize: 11,
                    fill: BLUE,
                  }}
                />
              )}
              <Tooltip
                cursor={{ fill: "currentColor", fillOpacity: 0.06 }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const datum = payload[0]?.payload as ChartDatum | undefined;
                  if (!datum) return null;
                  return (
                    <div
                      className="rounded-lg border bg-popover p-3 text-popover-foreground shadow-lg text-xs space-y-1.5"
                      style={{ minWidth: 215 }}
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-sm">
                        <span>{datum.label}</span>
                        {datum.isIncomplete && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0"
                            style={{ borderColor: "rgba(245, 158, 11, 0.5)", color: AMBER }}
                          >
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
                            className="font-mono"
                            style={{ color: datum.savings >= 0 ? EMERALD : ROSE }}
                          >
                            {formatCurrency(datum.savings)}
                          </span>
                        </div>
                        {mode === "cumulative" && (
                          <div className="flex justify-between gap-4 font-semibold">
                            <span className="text-muted-foreground">Cumulative Saved</span>
                            <span
                              className="font-mono"
                              style={{ color: datum.cumulativeSavings >= 0 ? EMERALD : ROSE }}
                            >
                              {formatCurrency(datum.cumulativeSavings)}
                            </span>
                          </div>
                        )}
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
                              className="font-mono"
                              style={{
                                color:
                                  datum.savingsRatePct >= savingsRateTargetPct!
                                    ? EMERALD
                                    : AMBER,
                              }}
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
                              <span className="font-mono" style={{ color: BLUE }}>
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
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                    style={{ cursor: "pointer" }}
                  >
                    {data.map((entry) => {
                      const fill = entry.isIncomplete
                        ? entry.savings >= 0
                          ? "url(#savings-incomplete-pos)"
                          : "url(#savings-incomplete-neg)"
                        : entry.savings >= 0
                          ? "url(#savings-bar-pos)"
                          : "url(#savings-bar-neg)";
                      return (
                        <Cell
                          key={entry.monthKey}
                          fill={fill}
                          stroke={
                            entry.isIncomplete
                              ? entry.savings >= 0
                                ? EMERALD
                                : ROSE
                              : undefined
                          }
                          strokeWidth={entry.isIncomplete ? 1.5 : 0}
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
                      stroke={BLUE}
                      strokeWidth={2.5}
                      strokeDasharray="6 4"
                      dot={{ r: 3.5, fill: BLUE, strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                      connectNulls
                    />
                  )}
                </>
              )}

              {mode === "cumulative" && (
                <Area
                  type="monotone"
                  dataKey="cumulativeSavings"
                  name="Cumulative Savings"
                  stroke={EMERALD}
                  strokeWidth={2.5}
                  fill="url(#savings-area-cum)"
                  dot={{ r: 3.5, fill: EMERALD, strokeWidth: 0 }}
                  activeDot={{ r: 5.5 }}
                />
              )}

              {mode === "rate" && (
                <Bar
                  dataKey="savingsRatePct"
                  name="Savings Rate (%)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                  style={{ cursor: "pointer" }}
                >
                  {data.map((entry) => {
                    const isPos = (entry.savingsRatePct ?? 0) >= 0;
                    const fill = entry.isIncomplete
                      ? isPos
                        ? "url(#savings-incomplete-pos)"
                        : "url(#savings-incomplete-neg)"
                      : isPos
                        ? "url(#savings-bar-pos)"
                        : "url(#savings-bar-neg)";
                    return (
                      <Cell
                        key={entry.monthKey}
                        fill={fill}
                        stroke={entry.isIncomplete ? (isPos ? EMERALD : ROSE) : undefined}
                        strokeWidth={entry.isIncomplete ? 1.5 : 0}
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
                    fill="url(#savings-bar-pos)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={30}
                    style={{ cursor: "pointer" }}
                  />
                  <Bar
                    dataKey="expenses"
                    name="Actual Expenses"
                    fill="url(#savings-bar-neg)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={30}
                    style={{ cursor: "pointer" }}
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
