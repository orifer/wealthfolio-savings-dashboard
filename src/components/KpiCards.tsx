import { Badge, Card, CardContent, CardHeader, CardTitle } from "@wealthfolio/ui";
import { ArrowDownRight, ArrowUpRight, CalendarClock, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { formatMonthLabel } from "../lib/dates";
import type { MonthlySavingsRow, SavingsSummary } from "../types/savings";

const EMERALD = "#10b981";
const ROSE = "#f43f5e";
const AMBER = "#f59e0b";
const BLUE = "#3b82f6";

interface KpiCardsProps {
  summary: SavingsSummary;
  months: MonthlySavingsRow[];
  formatCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  includeCurrentInAverages: boolean;
}

/** Mini SVG circular gauge for savings rate */
function SavingsRateRing({ rate }: { rate: number | null }) {
  const pct = rate === null ? 0 : Math.max(0, Math.min(100, rate * 100));
  const isNeg = rate !== null && rate < 0;
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;
  const strokeColor = isNeg ? ROSE : EMERALD;

  return (
    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle
        cx="22"
        cy="22"
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.14}
        strokeWidth="4.5"
      />
      <circle
        cx="22"
        cy="22"
        r={radius}
        fill="none"
        stroke={strokeColor}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={isNeg ? 0 : dashOffset}
        transform="rotate(-90 22 22)"
      />
      <text
        x="22"
        y="22"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="10"
        fontWeight="700"
        fill={strokeColor}
      >
        {rate === null ? "—" : `${Math.round(rate * 100)}%`}
      </text>
    </svg>
  );
}

/** Mini SVG sparkline of completed months' savings */
function SavingsSparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const width = 92;
  const height = 32;
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const range = max - min || 1;
  const stepX = width / (values.length - 1);

  const points = values.map((v, i) => {
    const x = i * stepX;
    const y = height - 4 - ((v - min) / range) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const last = values[values.length - 1];
  const color = last >= 0 ? EMERALD : ROSE;

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{ flexShrink: 0 }}>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(" ")}
      />
      {points.length > 0 && (() => {
        const [lx, ly] = points[points.length - 1].split(",");
        return <circle cx={lx} cy={ly} r="2.8" fill={color} />;
      })()}
    </svg>
  );
}

export function KpiCards({
  summary,
  months,
  formatCurrency,
  formatRate,
  includeCurrentInAverages,
}: KpiCardsProps) {
  const latest = summary.latestCompletedMonth;
  const current = summary.currentMonth;
  const completedValues = months.filter((m) => !m.isIncomplete).map((m) => m.savings);

  const totalKeepPct =
    summary.totalIncome > 0
      ? Math.max(0, Math.min(100, (summary.totalSavings / summary.totalIncome) * 100))
      : 0;

  const currentKeepPct =
    current && current.income > 0
      ? Math.max(0, Math.min(100, (current.savings / current.income) * 100))
      : 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Latest Completed Month */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Last Completed Month
          </CardTitle>
          <PiggyBank className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          {latest ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div
                  className="text-2xl font-bold tabular-nums"
                  style={{ color: latest.savings >= 0 ? EMERALD : ROSE }}
                >
                  {formatCurrency(latest.savings)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {formatMonthLabel(latest.monthKey)} • {formatRate(latest.savingsRate)} saved
                </div>
              </div>
              <SavingsRateRing rate={latest.savingsRate} />
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No completed months in range</div>
          )}
        </CardContent>
      </Card>

      {/* 2. Current Month (In Progress) */}
      <Card style={{ borderStyle: "dashed" }}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Current Month
          </CardTitle>
          <CalendarClock className="h-4 w-4" style={{ color: AMBER }} />
        </CardHeader>
        <CardContent>
          {current ? (
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <div
                  className="text-2xl font-bold tabular-nums"
                  style={{ color: current.savings >= 0 ? EMERALD : ROSE }}
                >
                  {formatCurrency(current.savings)}
                </div>
                <span className="text-xs font-mono font-semibold" style={{ color: AMBER }}>
                  {formatRate(current.savingsRate)}
                </span>
              </div>
              {/* Mini kept vs spent progress bar */}
              <div
                className="mt-2.5 w-full rounded-full overflow-hidden"
                style={{ height: 6, backgroundColor: "rgba(244, 63, 94, 0.25)" }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${currentKeepPct}%`,
                    backgroundColor: EMERALD,
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{formatMonthLabel(current.monthKey)}</span>
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0"
                  style={{ borderColor: "rgba(245, 158, 11, 0.45)", color: AMBER }}
                >
                  In progress
                </Badge>
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Not in selected range</div>
          )}
        </CardContent>
      </Card>

      {/* 3. Average Monthly Savings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Average Monthly Savings
          </CardTitle>
          <TrendingUp className="h-4 w-4" style={{ color: BLUE }} />
        </CardHeader>
        <CardContent>
          {summary.averageMonthlySavings !== null ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div
                  className="text-2xl font-bold tabular-nums"
                  style={{
                    color: summary.averageMonthlySavings >= 0 ? EMERALD : ROSE,
                  }}
                >
                  {formatCurrency(summary.averageMonthlySavings)}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span>
                    {summary.monthsIncludedInAverages}{" "}
                    {includeCurrentInAverages ? "mo." : "completed"}
                  </span>
                  <span>•</span>
                  <span className="font-mono font-medium" style={{ color: BLUE }}>
                    {formatRate(summary.averageSavingsRate)}
                  </span>
                </div>
              </div>
              <SavingsSparkline values={completedValues} />
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Not enough completed months</div>
          )}
        </CardContent>
      </Card>

      {/* 4. Total Saved in Selected Range */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total Saved (Period)
          </CardTitle>
          <Wallet className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ color: summary.totalSavings >= 0 ? EMERALD : ROSE }}
          >
            {formatCurrency(summary.totalSavings)}
          </div>
          <div
            className="mt-2.5 w-full rounded-full overflow-hidden flex"
            style={{ height: 6, backgroundColor: "rgba(244, 63, 94, 0.35)" }}
          >
            <div
              className="h-full"
              style={{
                width: `${totalKeepPct}%`,
                backgroundColor: EMERALD,
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-0.5">
              <ArrowUpRight className="h-3 w-3" style={{ color: EMERALD }} />
              {formatCurrency(summary.totalIncome)}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <ArrowDownRight className="h-3 w-3" style={{ color: ROSE }} />
              {formatCurrency(summary.totalExpenses)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
