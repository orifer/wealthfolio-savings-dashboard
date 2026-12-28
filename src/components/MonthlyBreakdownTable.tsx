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
import { ChevronRight } from "lucide-react";
import { formatMonthLabel } from "../lib/dates";
import { tint, WF_COLORS } from "../lib/theme";
import type { MonthlySavingsRow } from "../types/savings";

const EMERALD = WF_COLORS.gain;
const ROSE = WF_COLORS.loss;
const AMBER = WF_COLORS.warning;

interface MonthlyBreakdownTableProps {
  months: MonthlySavingsRow[];
  formatCurrency: (value: number) => string;
  formatRate: (value: number | null) => string;
  onSelectMonth: (month: MonthlySavingsRow) => void;
}

export function MonthlyBreakdownTable({
  months,
  formatCurrency,
  formatRate,
  onSelectMonth,
}: MonthlyBreakdownTableProps) {
  const descending = months.slice().reverse();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Monthly Breakdown</CardTitle>
        <CardDescription>
          Income, actual expenses (net of refunds), monthly savings, and savings rate. Select any row to audit transactions.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0 sm:px-6 sm:pb-6">
        <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead style={{ textAlign: "left" }}>Month</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Income</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Actual Expenses</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Monthly Savings</TableHead>
                  <TableHead style={{ textAlign: "right" }}>Savings Rate</TableHead>
                  <TableHead style={{ width: 32, textAlign: "right" }} />
                </TableRow>
              </TableHeader>
              <TableBody>
                {descending.map((row) => {
                  const ratePct =
                    row.savingsRate === null
                      ? 0
                      : Math.min(100, Math.abs(row.savingsRate * 100));
                  const isPos = row.savings >= 0;

                  return (
                    <TableRow
                      key={row.monthKey}
                      onClick={() => onSelectMonth(row)}
                      className="cursor-pointer transition-colors hover:bg-muted/50"
                      style={
                        row.isIncomplete
                          ? { backgroundColor: tint(AMBER, 6) }
                          : undefined
                      }
                    >
                      <TableCell className="font-medium" style={{ textAlign: "left" }}>
                        <div className="flex items-center gap-2">
                          <span>{formatMonthLabel(row.monthKey)}</span>
                          {row.isIncomplete && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0"
                              style={{ borderColor: tint(AMBER, 45), color: AMBER }}
                            >
                              In progress
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                        {formatCurrency(row.income)}
                      </TableCell>
                      <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                        <div>{formatCurrency(row.expenses)}</div>
                        {row.refunds > 0 && (
                          <div className="text-[11px] text-muted-foreground">
                            incl. −{formatCurrency(row.refunds)} refund
                          </div>
                        )}
                      </TableCell>
                      <TableCell
                        className="font-mono font-semibold tabular-nums"
                        style={{ textAlign: "right", color: isPos ? EMERALD : ROSE }}
                      >
                        {formatCurrency(row.savings)}
                      </TableCell>
                      <TableCell className="font-mono tabular-nums" style={{ textAlign: "right" }}>
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <div
                            className="hidden sm:block rounded-full overflow-hidden"
                            style={{
                              width: 56,
                              height: 6,
                              backgroundColor: "rgba(148, 163, 184, 0.2)",
                            }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${ratePct}%`,
                                backgroundColor: isPos ? EMERALD : ROSE,
                              }}
                            />
                          </div>
                          <span
                            className="text-xs font-semibold"
                            style={{
                              minWidth: 46,
                              textAlign: "right",
                              color:
                                row.savingsRate === null
                                  ? "var(--muted-foreground)"
                                  : isPos
                                    ? EMERALD
                                    : ROSE,
                            }}
                          >
                            {formatRate(row.savingsRate)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground" style={{ textAlign: "right" }}>
                        <ChevronRight className="h-4 w-4 inline-block" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
        </div>
      </CardContent>
    </Card>
  );
}
