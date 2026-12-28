import { useState } from "react";
import {
  Badge,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@wealthfolio/ui";
import { formatMonthLabel } from "../lib/dates";
import type { ClassifiedTransaction, MonthlySavingsRow, TransactionBucket } from "../types/savings";

interface MonthDetailSheetProps {
  month: MonthlySavingsRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formatCurrency: (value: number) => string;
  formatAmountInCurrency: (value: number, currency: string) => string;
  formatRate: (value: number | null) => string;
}

type BucketFilter = "all" | TransactionBucket;

export function MonthDetailSheet({
  month,
  open,
  onOpenChange,
  formatCurrency,
  formatAmountInCurrency,
  formatRate,
}: MonthDetailSheetProps) {
  const [filter, setFilter] = useState<BucketFilter>("all");

  if (!month) return null;

  const counts = {
    all: month.transactions.length,
    income: month.transactions.filter((t) => t.bucket === "income").length,
    expense: month.transactions.filter((t) => t.bucket === "expense").length,
    refund: month.transactions.filter((t) => t.bucket === "refund").length,
    excluded: month.transactions.filter((t) => t.bucket === "excluded").length,
  };

  const visible =
    filter === "all"
      ? month.transactions
      : month.transactions.filter((t) => t.bucket === filter);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl flex flex-col p-0">
        <SheetHeader className="p-6 pb-4 border-b">
          <div className="flex items-center gap-2">
            <SheetTitle>{formatMonthLabel(month.monthKey)}</SheetTitle>
            {month.isIncomplete && (
              <Badge variant="outline" className="text-xs">
                In progress
              </Badge>
            )}
          </div>
          <SheetDescription>
            Transaction breakdown showing how monthly savings was calculated.
          </SheetDescription>

          <div className="grid grid-cols-3 gap-2 pt-3 text-xs">
            <div className="rounded-md border p-2.5">
              <div className="text-muted-foreground">Income</div>
              <div className="mt-0.5 font-mono font-semibold text-sm">
                {formatCurrency(month.income)}
              </div>
            </div>
            <div className="rounded-md border p-2.5">
              <div className="text-muted-foreground">Actual Expenses</div>
              <div className="mt-0.5 font-mono font-semibold text-sm">
                {formatCurrency(month.expenses)}
              </div>
            </div>
            <div className="rounded-md border p-2.5">
              <div className="text-muted-foreground">
                Savings ({formatRate(month.savingsRate)})
              </div>
              <div
                className={`mt-0.5 font-mono font-semibold text-sm ${
                  month.savings >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {formatCurrency(month.savings)}
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="px-6 pt-3 pb-2 border-b">
          <Tabs value={filter} onValueChange={(v) => setFilter(v as BucketFilter)}>
            <TabsList className="w-full grid grid-cols-5">
              <TabsTrigger value="all" className="text-xs">
                All ({counts.all})
              </TabsTrigger>
              <TabsTrigger value="income" className="text-xs">
                In ({counts.income})
              </TabsTrigger>
              <TabsTrigger value="expense" className="text-xs">
                Out ({counts.expense})
              </TabsTrigger>
              <TabsTrigger value="refund" className="text-xs">
                Ref ({counts.refund})
              </TabsTrigger>
              <TabsTrigger value="excluded" className="text-xs">
                Excl ({counts.excluded})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <ScrollArea className="flex-1 px-6 py-4">
          {visible.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No transactions in this bucket for {formatMonthLabel(month.monthKey)}.
            </div>
          ) : (
            <div className="space-y-2.5 pb-6">
              {visible.map((tx) => (
                <TransactionAuditRow
                  key={tx.rowKey}
                  tx={tx}
                  formatCurrency={formatCurrency}
                  formatAmountInCurrency={formatAmountInCurrency}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function TransactionAuditRow({
  tx,
  formatCurrency,
  formatAmountInCurrency,
}: {
  tx: ClassifiedTransaction;
  formatCurrency: (value: number) => string;
  formatAmountInCurrency: (value: number, currency: string) => string;
}) {
  const bucketBadgeVariant =
    tx.bucket === "income"
      ? "default"
      : tx.bucket === "refund"
        ? "secondary"
        : tx.bucket === "expense"
          ? "destructive"
          : "outline";

  const bucketLabel =
    tx.bucket === "income"
      ? "Income"
      : tx.bucket === "expense"
        ? "Expense"
        : tx.bucket === "refund"
          ? "Refund"
          : "Excluded";

  const signedPrefix =
    tx.bucket === "income" || tx.bucket === "refund"
      ? "+"
      : tx.bucket === "expense"
        ? "−"
        : "";

  const isForeign = tx.originalCurrency !== tx.baseCurrency;

  return (
    <div
      className={`rounded-lg border p-3 text-xs ${
        tx.bucket === "excluded" ? "opacity-70 bg-muted/20" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-medium text-sm truncate" title={tx.description}>
            {tx.description}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
            <span>{tx.date}</span>
            <span>•</span>
            <span>{tx.accountName}</span>
            {tx.categoryName && (
              <>
                <span>•</span>
                <span>{tx.categoryName}</span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <Badge variant={bucketBadgeVariant} className="text-[10px] px-1.5 py-0">
              {bucketLabel}
            </Badge>
            <span className="text-[11px] text-muted-foreground">{tx.reason}</span>
          </div>
        </div>

        <div className="text-right shrink-0 space-y-0.5">
          <div
            className={`font-mono font-semibold text-sm tabular-nums ${
              tx.bucket === "income" || tx.bucket === "refund"
                ? "text-emerald-600 dark:text-emerald-400"
                : tx.bucket === "expense"
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-muted-foreground"
            }`}
          >
            {tx.fxSource === "missing"
              ? "—"
              : `${signedPrefix}${formatCurrency(tx.baseAmount)}`}
          </div>
          {isForeign && (
            <div className="text-[11px] font-mono text-muted-foreground tabular-nums">
              {formatAmountInCurrency(tx.originalAmount, tx.originalCurrency)}
              {tx.fxRateUsed > 0 ? ` @ ${tx.fxRateUsed.toFixed(4)}` : ""}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
