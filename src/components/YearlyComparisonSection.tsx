import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@wealthfolio/ui";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "@wealthfolio/ui/chart";
import { formatShortMonthName } from "../lib/dates";
import type { MonthlySavingsRow, YearlySavingsRow } from "../types/savings";

interface YearlyComparisonSectionProps {
  years: YearlySavingsRow[];
  months: MonthlySavingsRow[];
  formatCurrency: (value: number) => string;
  formatCompactCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
}

const YEAR_LINE_COLORS = [
  "var(--color-emerald-500, #10b981)",
  "var(--color-blue-500, #3b82f6)",
  "var(--color-amber-500, #f59e0b)",
  "var(--color-violet-500, #8b5cf6)",
  "var(--color-pink-500, #ec4899)",
];

export function YearlyComparisonSection({
  years,
  months,
  formatCurrency,
  formatCompactCurrency,
  formatRate,
}: YearlyComparisonSectionProps) {
  if (years.length === 0) return null;

  // Build Jan..Dec overlay dataset for up to the 5 most recent years in range
  const chartYears = years.slice(0, 5).map((y) => y.year);
  const byYearMonth = new Map<string, MonthlySavingsRow>();
  for (const m of months) {
    byYearMonth.set(`${m.year}-${m.month}`, m);
  }

  const overlayData = Array.from({ length: 12 }, (_, idx) => {
    const monthNum = idx + 1;
    const point: Record<string, string | number | null> = {
      monthLabel: formatShortMonthName(monthNum),
    };
    for (const yr of chartYears) {
      const row = byYearMonth.get(`${yr}-${monthNum}`);
      point[String(yr)] = row ? Number(row.savings.toFixed(2)) : null;
    }
    return point;
  });

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Yearly Summary Table */}
      <Card className={chartYears.length > 1 ? "lg:col-span-7" : "lg:col-span-12"}>
        <CardHeader>
          <CardTitle className="text-base">Yearly Comparison</CardTitle>
          <CardDescription>
            Annual totals, average monthly savings (completed months), and savings rate.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Year</TableHead>
                  <TableHead className="text-right">Income</TableHead>
                  <TableHead className="text-right">Expenses</TableHead>
                  <TableHead className="text-right">Total Saved</TableHead>
                  <TableHead className="text-right">Avg / Mo</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead className="text-right">YoY</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {years.map((row) => (
                  <TableRow key={row.year}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span>{row.year}</span>
                        {row.isIncomplete && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            YTD
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatCurrency(row.income)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatCurrency(row.expenses)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono font-semibold tabular-nums ${
                        row.savings >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {formatCurrency(row.savings)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-muted-foreground">
                      {formatCurrency(row.avgMonthlySavings)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatRate(row.savingsRate)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {row.yoySavingsChangePct !== null ? (
                        <span
                          className={
                            row.yoySavingsChangePct >= 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }
                        >
                          {row.yoySavingsChangePct >= 0 ? "+" : ""}
                          {(row.yoySavingsChangePct * 100).toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Month-by-Month Multi-Year Overlay Chart */}
      {chartYears.length > 1 && (
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Seasonality by Year</CardTitle>
            <CardDescription>
              Monthly savings overlaid Jan–Dec across years.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={overlayData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/60" />
                  <XAxis
                    dataKey="monthLabel"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11 }}
                    className="fill-muted-foreground"
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val: number) => formatCompactCurrency(val)}
                    width={64}
                    tick={{ fontSize: 11 }}
                    className="fill-muted-foreground"
                  />
                  <ReferenceLine y={0} className="stroke-border" />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      typeof value === "number" ? formatCurrency(value) : "—",
                      String(name),
                    ]}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      borderRadius: "0.5rem",
                      fontSize: "0.75rem",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {chartYears.map((yr, idx) => (
                    <Line
                      key={yr}
                      type="monotone"
                      dataKey={String(yr)}
                      name={String(yr)}
                      stroke={YEAR_LINE_COLORS[idx % YEAR_LINE_COLORS.length]}
                      strokeWidth={idx === 0 ? 2.5 : 1.75}
                      dot={{ r: 2.5 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
