import { Badge, Card, CardContent, CardHeader, CardTitle } from "@wealthfolio/ui";
import { ArrowDownRight, ArrowUpRight, CalendarClock, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { formatMonthLabel } from "../lib/dates";
import type { SavingsSummary } from "../types/savings";

interface KpiCardsProps {
  summary: SavingsSummary;
  formatCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  includeCurrentInAverages: boolean;
}

export function KpiCards({
  summary,
  formatCurrency,
  formatRate,
  includeCurrentInAverages,
}: KpiCardsProps) {
  const latest = summary.latestCompletedMonth;
  const current = summary.currentMonth;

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
            <>
              <div
                className={`text-2xl font-bold tabular-nums ${
                  latest.savings >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatCurrency(latest.savings)}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{formatMonthLabel(latest.monthKey)}</span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {formatRate(latest.savingsRate)} rate
                </Badge>
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground">No completed months in range</div>
          )}
        </CardContent>
      </Card>

      {/* 2. Current Month (In Progress) */}
      <Card className="border-dashed">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Current Month
          </CardTitle>
          <CalendarClock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          {current ? (
            <>
              <div
                className={`text-2xl font-bold tabular-nums ${
                  current.savings >= 0 ? "text-foreground" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatCurrency(current.savings)}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  {formatMonthLabel(current.monthKey)}
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    In progress
                  </Badge>
                </span>
                <span className="font-mono">{formatRate(current.savingsRate)}</span>
              </div>
            </>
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
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          {summary.averageMonthlySavings !== null ? (
            <>
              <div
                className={`text-2xl font-bold tabular-nums ${
                  summary.averageMonthlySavings >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatCurrency(summary.averageMonthlySavings)}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {summary.monthsIncludedInAverages}{" "}
                  {includeCurrentInAverages ? "months" : "completed mo."}
                </span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {formatRate(summary.averageSavingsRate)} avg rate
                </Badge>
              </div>
            </>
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
            className={`text-2xl font-bold tabular-nums ${
              summary.totalSavings >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {formatCurrency(summary.totalSavings)}
          </div>
          <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-0.5">
              <ArrowUpRight className="h-3 w-3 text-emerald-500" />
              {formatCurrency(summary.totalIncome)}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <ArrowDownRight className="h-3 w-3 text-rose-500" />
              {formatCurrency(summary.totalExpenses)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
