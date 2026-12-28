import { useMemo, useState } from "react";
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
import { computeMonthCategoryBreakdown } from "../lib/aggregator";
import { formatMonthLabel } from "../lib/dates";
import { WF_COLORS } from "../lib/theme";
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
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const categoryBreakdown = useMemo(
    () => (month ? computeMonthCategoryBreakdown(month) : []),
    [month],
  );

  if (!month) return null;

  const counts = {
    all: month.transactions.length,
    income: month.transactions.filter((t) => t.bucket === "income").length,
    expense: month.transactions.filter((t) => t.bucket === "expense").length,
    refund: month.transactions.filter((t) => t.bucket === "refund").length,
    excluded: month.transactions.filter((t) => t.bucket === "excluded").length,
  };

  const visible = month.transactions.filter((t) => {
    if (filter !== "all" && t.bucket !== filter) return false;
    if (selectedCategory) {
      const cat = t.categoryName?.trim() || "Uncategorized";
      if (cat !== selectedCategory) return false;
    }
    return true;
  });

  const maxCategorySpend = Math.max(
    ...categoryBreakdown.map((c) => Math.max(0, c.netAmount)),
    1,
  );

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setSelectedCategory(null);
          setFilter("all");
        }
        onOpenChange(nextOpen);
      }}
    >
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
            Category breakdown and transaction audit for this month.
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
          <div className="space-y-5 pb-6">
            {/* Expense Breakdown by Category */}
            {categoryBreakdown.length > 0 && (filter === "all" || filter === "expense" || filter === "refund") && (
              <div className="space-y-2.5 rounded-lg border p-3.5 bg-muted/20">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Expenses by Category
                  </h4>
                  {selectedCategory && (
                    <button
                      type="button"
                      className="text-[11px] text-primary hover:underline cursor-pointer"
                      onClick={() => setSelectedCategory(null)}
                    >
                      Clear filter ({selectedCategory})
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {categoryBreakdown.slice(0, 8).map((cat) => {
                    const isSelected = selectedCategory === cat.categoryName;
                    const widthPct = Math.max(
                      0,
                      Math.min(100, (Math.max(0, cat.netAmount) / maxCategorySpend) * 100),
                    );
                    return (
                      <button
                        key={cat.categoryName}
                        type="button"
                        onClick={() =>
                          setSelectedCategory(isSelected ? null : cat.categoryName)
                        }
                        className={`w-full text-left rounded-md p-1.5 transition-colors cursor-pointer ${
                          isSelected ? "bg-accent ring-1 ring-primary/40" : "hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium truncate">{cat.categoryName}</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {formatCurrency(cat.netAmount)}
                            {cat.shareOfExpenses !== null && cat.netAmount > 0 && (
                              <span className="text-muted-foreground ml-1.5">
                                ({(cat.shareOfExpenses * 100).toFixed(0)}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div
                          className="mt-1 w-full rounded-full overflow-hidden"
                          style={{ height: 6, backgroundColor: "rgba(148, 163, 184, 0.2)" }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${widthPct}%`, backgroundColor: WF_COLORS.loss }}
                          />
                        </div>
                      </button>
                    );
                  })}
                  {categoryBreakdown.length > 8 && (
                    <p className="text-[11px] text-muted-foreground pt-0.5">
                      Showing top 8 of {categoryBreakdown.length} categories. Click a category to filter transactions below.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Transactions list */}
            {visible.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No transactions match the current filter for {formatMonthLabel(month.monthKey)}.
              </div>
            ) : (
              <div className="space-y-2.5">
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
          </div>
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
