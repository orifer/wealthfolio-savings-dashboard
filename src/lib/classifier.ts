import type {
  ActivityDetails,
  CashActivity,
  ExchangeRate,
  SpendCategory,
  SpendCategoryKind,
} from "@wealthfolio/addon-sdk";
import type {
  ClassifiedTransaction,
  ExclusionReason,
  SavingsSettings,
  TransactionBucket,
} from "../types/savings";
import { extractCalendarDate, toMonthKey } from "./dates";
import { convertToBaseCurrency, parseNumeric } from "./fx";

const EXCLUDED_TRADE_TYPES = new Set(["BUY", "SELL"]);
const EXCLUDED_TRANSFER_TYPES = new Set(["TRANSFER_IN", "TRANSFER_OUT"]);
const EXCLUDED_ADJUSTMENT_TYPES = new Set(["SPLIT", "ADJUSTMENT", "UNKNOWN"]);
const REFUND_SUBTYPES = new Set(["FEE_REFUND", "TAX_REFUND", "REBATE", "REVERSAL"]);
const INVESTMENT_INCOME_TYPES = new Set(["DIVIDEND", "INTEREST"]);
const INVESTMENT_CHARGE_TYPES = new Set(["FEE", "TAX"]);

export interface ClassificationContext {
  baseCurrency: string;
  timezone?: string;
  settings: SavingsSettings;
  cashActivitiesById: Map<string, CashActivity>;
  categoriesById: Map<string, SpendCategory>;
  historicalFxMap: Map<string, number>;
  latestExchangeRates: ExchangeRate[];
}

/**
 * Deduplicate activities by ID and classify them into Income, Expense, Refund,
 * or Excluded rows. A single CashActivity with split allocations may produce
 * multiple ClassifiedTransaction rows whose amounts sum to the original transaction.
 */
export function classifyActivities(
  activities: ActivityDetails[],
  ctx: ClassificationContext,
): ClassifiedTransaction[] {
  const seenIds = new Set<string>();
  const excludedAccounts = new Set(ctx.settings.excludedAccountIds);
  const results: ClassifiedTransaction[] = [];

  for (const activity of activities) {
    if (!activity.id || seenIds.has(activity.id)) {
      continue;
    }
    seenIds.add(activity.id);

    const rows = classifySingleActivity(activity, excludedAccounts, ctx);
    for (const row of rows) {
      results.push(row);
    }
  }

  return results;
}

function classifySingleActivity(
  activity: ActivityDetails,
  excludedAccounts: Set<string>,
  ctx: ClassificationContext,
): ClassifiedTransaction[] {
  const cashActivity = ctx.cashActivitiesById.get(activity.id);
  const calendarDate = extractCalendarDate(activity.date, ctx.timezone);
  const monthKey = toMonthKey(calendarDate);
  const activityType = (activity.activityType || "UNKNOWN").toUpperCase();
  const subtype = activity.subtype ? activity.subtype.toUpperCase() : null;
  const currency = (activity.currency || activity.accountCurrency || ctx.baseCurrency).toUpperCase();
  const description = buildDescription(activity, cashActivity);
  const payeeName = cashActivity?.payee?.name ?? cashActivity?.importedPayee ?? null;

  const primaryCategory = resolvePrimaryCategory(cashActivity, ctx.categoriesById);

  const rawMagnitude = resolveMagnitude(activity, cashActivity);

  const makeRow = (
    overrides: Partial<ClassifiedTransaction> & {
      bucket: TransactionBucket;
      reason: string;
      exclusionReason?: ExclusionReason;
    },
  ): ClassifiedTransaction => {
    const amount = overrides.originalAmount ?? rawMagnitude;
    const fx =
      overrides.bucket === "excluded" && overrides.exclusionReason !== "missing_fx"
        ? convertToBaseCurrency({
            originalAmount: amount,
            originalCurrency: currency,
            baseCurrency: ctx.baseCurrency,
            calendarDate,
            hostBaseAmount: overrides.originalAmount === undefined ? cashActivity?.netAmountBase : null,
            activityFxRate: parseNumeric(activity.fxRate),
            accountCurrency: activity.accountCurrency,
            historicalFxMap: ctx.historicalFxMap,
            latestExchangeRates: ctx.latestExchangeRates,
          })
        : convertToBaseCurrency({
            originalAmount: amount,
            originalCurrency: currency,
            baseCurrency: ctx.baseCurrency,
            calendarDate,
            hostBaseAmount: overrides.originalAmount === undefined ? cashActivity?.netAmountBase : null,
            activityFxRate: parseNumeric(activity.fxRate),
            accountCurrency: activity.accountCurrency,
            historicalFxMap: ctx.historicalFxMap,
            latestExchangeRates: ctx.latestExchangeRates,
          });

    // If a non-excluded transaction has no FX rate, exclude it explicitly so
    // we never silently pretend foreign currency equals base currency.
    if (overrides.bucket !== "excluded" && fx.fxSource === "missing") {
      return {
        id: activity.id,
        rowKey: overrides.rowKey ?? activity.id,
        date: calendarDate,
        monthKey,
        accountId: activity.accountId,
        accountName: activity.accountName || activity.accountId,
        activityType,
        subtype,
        description,
        payeeName,
        categoryName: overrides.categoryName ?? primaryCategory?.path ?? null,
        categoryKind: overrides.categoryKind ?? primaryCategory?.kind ?? null,
        originalCurrency: currency,
        originalAmount: amount,
        baseCurrency: ctx.baseCurrency,
        baseAmount: 0,
        fxRateUsed: 0,
        fxSource: "missing",
        bucket: "excluded",
        reason: `Missing FX rate (${currency} → ${ctx.baseCurrency})`,
        exclusionReason: "missing_fx",
      };
    }

    return {
      id: activity.id,
      rowKey: overrides.rowKey ?? activity.id,
      date: calendarDate,
      monthKey,
      accountId: activity.accountId,
      accountName: activity.accountName || activity.accountId,
      activityType,
      subtype,
      description,
      payeeName,
      categoryName: overrides.categoryName ?? primaryCategory?.path ?? null,
      categoryKind: overrides.categoryKind ?? primaryCategory?.kind ?? null,
      originalCurrency: currency,
      originalAmount: amount,
      baseCurrency: ctx.baseCurrency,
      baseAmount: fx.baseAmount,
      fxRateUsed: fx.fxRateUsed,
      fxSource: fx.fxSource,
      bucket: overrides.bucket,
      reason: overrides.reason,
      exclusionReason: overrides.exclusionReason,
    };
  };

  // 1. Status gate: ignore voided or draft rows
  if (activity.status === "VOID" || activity.status === "DRAFT") {
    return [
      makeRow({
        bucket: "excluded",
        reason: `Ignored (${activity.status})`,
        exclusionReason: "void_or_draft",
      }),
    ];
  }

  // 2. Account filter
  if (excludedAccounts.has(activity.accountId)) {
    return [
      makeRow({
        bucket: "excluded",
        reason: "Account excluded in settings",
        exclusionReason: "account_excluded",
      }),
    ];
  }

  // 3. Asset trades (buying/selling securities is an asset conversion, not income or spending)
  if (EXCLUDED_TRADE_TYPES.has(activityType)) {
    return [
      makeRow({
        bucket: "excluded",
        reason: `Investment trade (${activityType})`,
        exclusionReason: "trade",
      }),
    ];
  }

  // 4. Splits, FX conversions, and manual adjustments
  if (EXCLUDED_ADJUSTMENT_TYPES.has(activityType)) {
    return [
      makeRow({
        bucket: "excluded",
        reason: `Non-cashflow activity (${activityType})`,
        exclusionReason: "split_or_adjustment",
      }),
    ];
  }

  // 5. Internal transfers (checking <-> savings, checking <-> investments, credit card payments)
  if (EXCLUDED_TRANSFER_TYPES.has(activityType)) {
    return [
      makeRow({
        bucket: "excluded",
        reason: "Internal or savings/investment transfer",
        exclusionReason: "transfer",
      }),
    ];
  }

  if (cashActivity?.transferLinkStatus === "linked") {
    return [
      makeRow({
        bucket: "excluded",
        reason: "Linked internal transfer",
        exclusionReason: "transfer",
      }),
    ];
  }

  if (cashActivity?.cashFlowBucket === "saving" || cashActivity?.cashFlowBucket === "neutral") {
    return [
      makeRow({
        bucket: "excluded",
        reason:
          cashActivity.cashFlowBucket === "saving"
            ? "Savings / investment transfer"
            : "Neutral internal transfer",
        exclusionReason: "transfer",
      }),
    ];
  }

  if (primaryCategory?.kind === "saving" && (!cashActivity?.splits || cashActivity.splits.length === 0)) {
    return [
      makeRow({
        bucket: "excluded",
        reason: `Categorized as saving (${primaryCategory.name})`,
        exclusionReason: "transfer",
      }),
    ];
  }

  // 6. Zero-amount rows
  if (rawMagnitude <= 0) {
    return [
      makeRow({
        bucket: "excluded",
        reason: "Zero amount",
        exclusionReason: "zero_amount",
      }),
    ];
  }

  // 7. Split transactions: classify each split individually so mixed splits
  // (e.g. part expense, part saving transfer) are handled accurately.
  if (cashActivity?.splits && cashActivity.splits.length > 0) {
    const isInflow = isPositiveCashDirection(activityType, cashActivity.netAmount);
    return cashActivity.splits.map((split, index) => {
      const splitMag = Math.abs(parseNumeric(split.amount) ?? 0);
      const splitCategory = ctx.categoriesById.get(split.categoryId) ?? null;
      const splitRowKey = `${activity.id}:split:${split.id || index}`;

      if (splitMag <= 0) {
        return makeRow({
          rowKey: splitRowKey,
          originalAmount: 0,
          categoryName: splitCategory?.path ?? null,
          categoryKind: splitCategory?.kind ?? null,
          bucket: "excluded",
          reason: "Zero-amount split",
          exclusionReason: "zero_amount",
        });
      }

      if (splitCategory?.kind === "saving") {
        return makeRow({
          rowKey: splitRowKey,
          originalAmount: splitMag,
          categoryName: splitCategory.path,
          categoryKind: "saving",
          bucket: "excluded",
          reason: `Split categorized as saving (${splitCategory.name})`,
          exclusionReason: "transfer",
        });
      }

      if (isInflow) {
        if (splitCategory?.kind === "expense") {
          return makeRow({
            rowKey: splitRowKey,
            originalAmount: splitMag,
            categoryName: splitCategory.path,
            categoryKind: "expense",
            bucket: "refund",
            reason: `Refund in ${splitCategory.name}`,
          });
        }
        return makeRow({
          rowKey: splitRowKey,
          originalAmount: splitMag,
          categoryName: splitCategory?.path ?? null,
          categoryKind: splitCategory?.kind ?? null,
          bucket: "income",
          reason: splitCategory ? `Income (${splitCategory.name})` : "Income",
        });
      }

      return makeRow({
        rowKey: splitRowKey,
        originalAmount: splitMag,
        categoryName: splitCategory?.path ?? null,
        categoryKind: splitCategory?.kind ?? null,
        bucket: "expense",
        reason: splitCategory ? `Expense (${splitCategory.name})` : "Expense",
      });
    });
  }

  // 8. Refunds & reimbursements (reduce expenses rather than inflating income)
  const isInflow = isPositiveCashDirection(activityType, cashActivity?.netAmount);

  if (activityType === "CREDIT") {
    return [
      makeRow({
        bucket: "refund",
        reason: primaryCategory ? `Credit / refund (${primaryCategory.name})` : "Credit / refund",
      }),
    ];
  }

  if (isInflow && subtype && REFUND_SUBTYPES.has(subtype)) {
    return [
      makeRow({
        bucket: "refund",
        reason: `Refund (${subtype.toLowerCase().replace(/_/g, " ")})`,
      }),
    ];
  }

  if (isInflow && (primaryCategory?.kind === "expense" || cashActivity?.cashFlowBucket === "spending")) {
    return [
      makeRow({
        bucket: "refund",
        reason: primaryCategory
          ? `Refund / reimbursement (${primaryCategory.name})`
          : "Refund / reimbursement",
      }),
    ];
  }

  // 9. Investment income (dividends & interest)
  if (INVESTMENT_INCOME_TYPES.has(activityType)) {
    if (!ctx.settings.includeInvestmentIncome) {
      return [
        makeRow({
          bucket: "excluded",
          reason: `${activityType === "DIVIDEND" ? "Dividend" : "Interest"} excluded in settings`,
          exclusionReason: "investment_income_disabled",
        }),
      ];
    }
    return [
      makeRow({
        bucket: "income",
        reason: activityType === "DIVIDEND" ? "Dividend income" : "Interest income",
      }),
    ];
  }

  // 10. Fees & taxes
  if (INVESTMENT_CHARGE_TYPES.has(activityType)) {
    if (!ctx.settings.includeInvestmentFeesAndTaxes) {
      return [
        makeRow({
          bucket: "excluded",
          reason: `${activityType === "FEE" ? "Fee" : "Tax"} excluded in settings`,
          exclusionReason: "investment_charges_disabled",
        }),
      ];
    }
    return [
      makeRow({
        bucket: "expense",
        reason: activityType === "FEE" ? "Fee" : "Tax",
      }),
    ];
  }

  // 11. Standard external inflows and outflows
  if (activityType === "DEPOSIT" || isInflow) {
    return [
      makeRow({
        bucket: "income",
        reason: primaryCategory ? `Income (${primaryCategory.name})` : "Income",
      }),
    ];
  }

  return [
    makeRow({
      bucket: "expense",
      reason: primaryCategory ? `Expense (${primaryCategory.name})` : "Expense",
    }),
  ];
}

function isPositiveCashDirection(activityType: string, netAmount?: number): boolean {
  if (activityType === "DEPOSIT" || activityType === "DIVIDEND" || activityType === "INTEREST" || activityType === "CREDIT") {
    return true;
  }
  if (activityType === "WITHDRAWAL" || activityType === "FEE" || activityType === "TAX") {
    return false;
  }
  if (typeof netAmount === "number" && Number.isFinite(netAmount)) {
    return netAmount > 0;
  }
  return false;
}

function resolveMagnitude(activity: ActivityDetails, cashActivity?: CashActivity): number {
  if (cashActivity && Number.isFinite(cashActivity.netAmount) && cashActivity.netAmount !== 0) {
    return Math.abs(cashActivity.netAmount);
  }
  const amount = parseNumeric(activity.amount);
  if (amount !== null && amount !== 0) {
    return Math.abs(amount);
  }
  const fee = parseNumeric(activity.fee);
  if (activity.activityType === "FEE" && fee !== null && fee !== 0) {
    return Math.abs(fee);
  }
  const tax = parseNumeric(activity.tax);
  if (activity.activityType === "TAX" && tax !== null && tax !== 0) {
    return Math.abs(tax);
  }
  const qty = parseNumeric(activity.quantity);
  const price = parseNumeric(activity.unitPrice);
  if (qty !== null && price !== null && qty !== 0 && price !== 0) {
    return Math.abs(qty * price);
  }
  return 0;
}

function resolvePrimaryCategory(
  cashActivity: CashActivity | undefined,
  categoriesById: Map<string, SpendCategory>,
): SpendCategory | null {
  if (!cashActivity?.assignments || cashActivity.assignments.length === 0) {
    return null;
  }
  for (const assignment of cashActivity.assignments) {
    const found = categoriesById.get(assignment.categoryId);
    if (found) return found;
  }
  return null;
}

function buildDescription(activity: ActivityDetails, cashActivity?: CashActivity): string {
  const parts: string[] = [];
  const payee = cashActivity?.payee?.name ?? cashActivity?.importedPayee;
  if (payee) parts.push(payee);
  if (activity.description && activity.description !== payee) {
    parts.push(activity.description);
  } else if (activity.comment && activity.comment !== payee) {
    parts.push(activity.comment);
  }
  if (parts.length === 0) {
    if (activity.assetSymbol && activity.assetSymbol !== activity.currency) {
      return `${activity.activityType} ${activity.assetSymbol}`;
    }
    return activity.activityType;
  }
  return parts.join(" — ");
}
