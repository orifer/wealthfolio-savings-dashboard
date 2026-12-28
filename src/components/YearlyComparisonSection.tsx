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
import { tint, WF_COLORS } from "../lib/theme";
import type { MonthlySavingsRow, YearlySavingsRow } from "../types/savings";

const EMERALD = WF_COLORS.gain;
const ROSE = WF_COLORS.loss;
const AMBER = WF_COLORS.warning;

interface YearlyComparisonSectionProps {
  years: YearlySavingsRow[];
  months: MonthlySavingsRow[];
  formatCurrency: (value: number) => string;
  formatCompactCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
}

const YEAR_LINE_COLORS = WF_COLORS.charts;

export function YearlyComparisonSection({
  years,
  months,
  formatCurrency,
  formatCompactCurrency,
  formatRate,
}: YearlyComparisonSectionProps) {
  if (years.length === 0) return null;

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
    <div
      style={
        chartYears.length > 1
          ? {
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
              gap: "1rem",
            }
          : undefined
      }
    >
      {/* Yearly Summary Table */}
      <Card>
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
                  <TableHead style={{ textAlign: "left" }}>Year</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Income</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Expenses</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Total Saved</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Avg / Mo</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Rate</TableHead>
                  <TableHead style={{ textAlign: "right" }}>YoY</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {years.map((row) => (
                  <TableRow key={row.year}>
                    <TableCell className="font-medium" style={{ textAlign: "left" }}>
                      <div className="flex items-center gap-2">
                        <span>{row.year}</span>
                        {row.isIncomplete && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0"
                            style={{ borderColor: tint(AMBER, 45), color: AMBER }}
                          >
                            YTD
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                      {formatCurrency(row.income)}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                      {formatCurrency(row.expenses)}
                    </TableCell>
                    <TableCell
                      className="font-mono font-semibold tabular-nums"
                      style={{ textAlign: "right", color: row.savings >= 0 ? EMERALD : ROSE }}
                    >
                      {formatCurrency(row.savings)}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums text-muted-foreground" style={{ textAlign: "right" }}>
                      {formatCurrency(row.avgMonthlySavings)}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                      {formatRate(row.savingsRate)}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                      {row.yoySavingsChangePct !== null ? (
                        <span
                          style={{
                            color: row.yoySavingsChangePct >= 0 ? EMERALD : ROSE,
                          }}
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
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Seasonality by Year</CardTitle>
            <CardDescription>
              Monthly savings overlaid Jan–Dec across years.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div style={{ width: "100%", height: 270 }}>
              <ResponsiveContainer width="100%" height={270}>
                <LineChart data={overlayData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                  />
                  <XAxis
                    dataKey="monthLabel"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "currentColor", opacity: 0.65 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val: number) => formatCompactCurrency(val)}
                    width={64}
                    tick={{ fontSize: 11, fill: "currentColor", opacity: 0.65 }}
                  />
                  <ReferenceLine y={0} stroke="currentColor" strokeOpacity={0.25} />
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
                      dot={{ r: 3 }}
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
