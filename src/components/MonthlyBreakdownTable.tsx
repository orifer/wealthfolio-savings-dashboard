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
import type { MonthlySavingsRow } from "../types/savings";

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
  // Show newest month at top for fast scanning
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
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Income</TableHead>
                <TableHead className="text-right">Actual Expenses</TableHead>
                <TableHead className="text-right">Monthly Savings</TableHead>
                <TableHead className="text-right">Savings Rate</TableHead>
                <TableHead className="w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {descending.map((row) => (
                <TableRow
                  key={row.monthKey}
                  onClick={() => onSelectMonth(row)}
                  className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                    row.isIncomplete ? "bg-muted/25" : ""
                  }`}
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      <span>{formatMonthLabel(row.monthKey)}</span>
                      {row.isIncomplete && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          In progress
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatCurrency(row.income)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    <div>{formatCurrency(row.expenses)}</div>
                    {row.refunds > 0 && (
                      <div className="text-[11px] text-muted-foreground">
                        incl. −{formatCurrency(row.refunds)} refund
                      </div>
                    )}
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
                  <TableCell className="text-right font-mono tabular-nums">
                    <Badge
                      variant={
                        row.savingsRate === null
                          ? "outline"
                          : row.savingsRate >= 0
                            ? "secondary"
                            : "destructive"
                      }
                      className="font-mono text-xs"
                    >
                      {formatRate(row.savingsRate)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    <ChevronRight className="h-4 w-4 inline-block" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
