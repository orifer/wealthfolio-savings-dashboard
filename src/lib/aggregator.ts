import type {
  CategorySpendRow,
  ClassifiedTransaction,
  CustomDateRange,
  DateRangePreset,
  MonthlySavingsRow,
  SavingsReport,
  SavingsSettings,
  SavingsSummary,
  YearlySavingsRow,
} from "../types/savings";
import {
  enumerateMonths,
  getCurrentMonthKey,
  parseMonthKey,
  resolveMonthWindow,
} from "./dates";

export interface AggregationOptions {
  baseCurrency: string;
  preset: DateRangePreset;
  customRange?: CustomDateRange | null;
  settings: SavingsSettings;
  /** Override current month (YYYY-MM) for deterministic testing */
  currentMonthKey?: string;
  timezone?: string;
}

/**
 * Aggregate classified transactions into monthly rows, yearly comparisons,
 * rolling averages, and summary KPIs for the selected date window.
 */
export function buildSavingsReport(
  classified: ClassifiedTransaction[],
  options: AggregationOptions,
): SavingsReport {
  const currentMonthKey =
    options.currentMonthKey ?? getCurrentMonthKey(new Date(), options.timezone);

  // Collect all months that contain at least one transaction
  const monthSet = new Set<string>();
  const txByMonth = new Map<string, ClassifiedTransaction[]>();

  for (const tx of classified) {
    if (!tx.monthKey || tx.monthKey.length !== 7) continue;
    monthSet.add(tx.monthKey);
    const list = txByMonth.get(tx.monthKey);
    if (list) {
      list.push(tx);
    } else {
      txByMonth.set(tx.monthKey, [tx]);
    }
  }

  const allAvailableMonths = Array.from(monthSet).sort();
  const window = resolveMonthWindow(
    options.preset,
    allAvailableMonths,
    currentMonthKey,
    options.customRange,
  );

  if (!window) {
    return {
      summary: emptySummary(options.baseCurrency),
      months: [],
      years: [],
      allAvailableMonths: [],
      currentMonthKey,
    };
  }

  const monthKeysInRange = enumerateMonths(window.startMonth, window.endMonth);
  const months: MonthlySavingsRow[] = [];

  for (const monthKey of monthKeysInRange) {
    const { year, month } = parseMonthKey(monthKey);
    const txs = (txByMonth.get(monthKey) ?? []).slice().sort((a, b) =>
      b.date.localeCompare(a.date),
    );

    let income = 0;
    let grossExpenses = 0;
    let refunds = 0;
    let activeCount = 0;

    for (const tx of txs) {
      if (tx.bucket === "income") {
        income += tx.baseAmount;
        activeCount += 1;
      } else if (tx.bucket === "expense") {
        grossExpenses += tx.baseAmount;
        activeCount += 1;
      } else if (tx.bucket === "refund") {
        refunds += tx.baseAmount;
        activeCount += 1;
      }
    }

    const expenses = grossExpenses - refunds;
    const savings = income - expenses;
    const savingsRate = income > 0 ? savings / income : null;

    months.push({
      monthKey,
      year,
      month,
      isIncomplete: monthKey >= currentMonthKey,
      income,
      grossExpenses,
      refunds,
      expenses,
      savings,
      savingsRate,
      rollingAvgSavings: null,
      transactionCount: activeCount,
      transactions: txs,
    });
  }

  // Compute trailing N-month rolling average savings over completed months
  const windowSize = options.settings.rollingAverageMonths;
  if (windowSize > 0) {
    const completedSavingsHistory: number[] = [];
    for (const row of months) {
      if (row.isIncomplete) {
        row.rollingAvgSavings = null;
        continue;
      }
      completedSavingsHistory.push(row.savings);
      if (completedSavingsHistory.length >= windowSize) {
        const slice = completedSavingsHistory.slice(-windowSize);
        const sum = slice.reduce((acc, v) => acc + v, 0);
        row.rollingAvgSavings = sum / windowSize;
      }
    }
  }

  // Yearly comparisons
  const years = buildYearlyComparisons(months);

  // Summary KPIs
  const summary = buildSummary(months, options.baseCurrency, options.settings);

  return {
    summary,
    months,
    years,
    allAvailableMonths,
    currentMonthKey,
  };
}

function buildYearlyComparisons(months: MonthlySavingsRow[]): YearlySavingsRow[] {
  const byYear = new Map<number, MonthlySavingsRow[]>();
  for (const row of months) {
    const list = byYear.get(row.year);
    if (list) {
      list.push(row);
    } else {
      byYear.set(row.year, [row]);
    }
  }

  const sortedYearsAsc = Array.from(byYear.keys()).sort((a, b) => a - b);
  const rowsAsc: YearlySavingsRow[] = [];

  for (const year of sortedYearsAsc) {
    const yearMonths = byYear.get(year)!;
    const completed = yearMonths.filter((m) => !m.isIncomplete);
    const isIncomplete = yearMonths.some((m) => m.isIncomplete);

    let income = 0;
    let grossExpenses = 0;
    let refunds = 0;
    for (const m of yearMonths) {
      income += m.income;
      grossExpenses += m.grossExpenses;
      refunds += m.refunds;
    }

    const expenses = grossExpenses - refunds;
    const savings = income - expenses;
    const savingsRate = income > 0 ? savings / income : null;

    // Average monthly savings for the year uses completed months when available
    // so an incomplete current month does not distort the monthly run-rate.
    let avgMonthlySavings = 0;
    if (completed.length > 0) {
      const completedSavings = completed.reduce((acc, m) => acc + m.savings, 0);
      avgMonthlySavings = completedSavings / completed.length;
    } else if (yearMonths.length > 0) {
      avgMonthlySavings = savings / yearMonths.length;
    }

    const prevYear = rowsAsc.length > 0 ? rowsAsc[rowsAsc.length - 1] : null;
    let yoySavingsChangePct: number | null = null;
    if (prevYear && prevYear.year === year - 1 && Math.abs(prevYear.savings) > 1e-6) {
      yoySavingsChangePct = (savings - prevYear.savings) / Math.abs(prevYear.savings);
    }

    rowsAsc.push({
      year,
      monthsCount: yearMonths.length,
      completedMonthsCount: completed.length,
      isIncomplete,
      income,
      grossExpenses,
      refunds,
      expenses,
      savings,
      avgMonthlySavings,
      savingsRate,
      yoySavingsChangePct,
    });
  }

  // Return newest year first for table presentation
  return rowsAsc.reverse();
}

function buildSummary(
  months: MonthlySavingsRow[],
  baseCurrency: string,
  settings: SavingsSettings,
): SavingsSummary {
  const completedMonths = months.filter((m) => !m.isIncomplete);
  const currentMonth = months.find((m) => m.isIncomplete) ?? null;
  const latestCompletedMonth =
    completedMonths.length > 0 ? completedMonths[completedMonths.length - 1] : null;

  const monthsForAverages = settings.includeCurrentMonthInAverages ? months : completedMonths;

  let avgIncome = 0;
  let avgSavings = 0;
  for (const m of monthsForAverages) {
    avgIncome += m.income;
    avgSavings += m.savings;
  }

  const averageMonthlySavings =
    monthsForAverages.length > 0 ? avgSavings / monthsForAverages.length : null;
  const averageSavingsRate = avgIncome > 0 ? avgSavings / avgIncome : null;
  const annualizedSavingsPace =
    averageMonthlySavings !== null ? averageMonthlySavings * 12 : null;
  const latestVsAverageDelta =
    latestCompletedMonth !== null && averageMonthlySavings !== null
      ? latestCompletedMonth.savings - averageMonthlySavings
      : null;

  let positiveStreakMonths = 0;
  for (let i = completedMonths.length - 1; i >= 0; i--) {
    if (completedMonths[i].savings >= 0) {
      positiveStreakMonths += 1;
    } else {
      break;
    }
  }

  let totalIncome = 0;
  let totalExpenses = 0;
  let totalRefunds = 0;
  let missingFxCount = 0;
  let usedFallbackSpotFxCount = 0;
  const missingFxCurrencySet = new Set<string>();

  for (const m of months) {
    totalIncome += m.income;
    totalExpenses += m.expenses;
    totalRefunds += m.refunds;
    for (const tx of m.transactions) {
      if (tx.exclusionReason === "missing_fx") {
        missingFxCount += 1;
        missingFxCurrencySet.add(tx.originalCurrency);
      } else if (tx.bucket !== "excluded" && tx.fxSource === "latest_fx") {
        usedFallbackSpotFxCount += 1;
      }
    }
  }

  return {
    baseCurrency,
    latestCompletedMonth,
    currentMonth,
    averageMonthlySavings,
    averageSavingsRate,
    annualizedSavingsPace,
    latestVsAverageDelta,
    positiveStreakMonths,
    totalIncome,
    totalExpenses,
    totalRefunds,
    totalSavings: totalIncome - totalExpenses,
    monthsIncludedInAverages: monthsForAverages.length,
    missingFxCount,
    missingFxCurrencies: Array.from(missingFxCurrencySet).sort(),
    usedFallbackSpotFxCount,
  };
}

function emptySummary(baseCurrency: string): SavingsSummary {
  return {
    baseCurrency,
    latestCompletedMonth: null,
    currentMonth: null,
    averageMonthlySavings: null,
    averageSavingsRate: null,
    annualizedSavingsPace: null,
    latestVsAverageDelta: null,
    positiveStreakMonths: 0,
    totalIncome: 0,
    totalExpenses: 0,
    totalRefunds: 0,
    totalSavings: 0,
    monthsIncludedInAverages: 0,
    missingFxCount: 0,
    missingFxCurrencies: [],
    usedFallbackSpotFxCount: 0,
  };
}

/**
 * Compute net expense breakdown by category for a single month.
 * Refunds assigned to a category offset that category's gross spending.
 * Sorted by net spend descending.
 */
export function computeMonthCategoryBreakdown(month: MonthlySavingsRow): CategorySpendRow[] {
  const byCategory = new Map<
    string,
    { grossAmount: number; refunds: number; transactionCount: number }
  >();

  for (const tx of month.transactions) {
    if (tx.bucket !== "expense" && tx.bucket !== "refund") continue;
    const key = tx.categoryName?.trim() || "Uncategorized";
    const existing = byCategory.get(key) ?? {
      grossAmount: 0,
      refunds: 0,
      transactionCount: 0,
    };
    if (tx.bucket === "expense") {
      existing.grossAmount += tx.baseAmount;
    } else {
      existing.refunds += tx.baseAmount;
    }
    existing.transactionCount += 1;
    byCategory.set(key, existing);
  }

  const rows: CategorySpendRow[] = [];
  for (const [categoryName, data] of byCategory.entries()) {
    const netAmount = data.grossAmount - data.refunds;
    rows.push({
      categoryName,
      grossAmount: data.grossAmount,
      refunds: data.refunds,
      netAmount,
      shareOfExpenses: month.expenses > 0 ? netAmount / month.expenses : null,
      transactionCount: data.transactionCount,
    });
  }

  return rows.sort((a, b) => b.netAmount - a.netAmount);
}

/**
 * Compute net expense breakdown by category across all months in the selected period.
 * Refunds assigned to a category offset that category's gross spending.
 */
export function computePeriodCategoryBreakdown(
  months: MonthlySavingsRow[],
): CategorySpendRow[] {
  const byCategory = new Map<
    string,
    { grossAmount: number; refunds: number; transactionCount: number }
  >();

  let totalNetExpenses = 0;
  for (const month of months) {
    totalNetExpenses += month.expenses;
    for (const tx of month.transactions) {
      if (tx.bucket !== "expense" && tx.bucket !== "refund") continue;
      const key = tx.categoryName?.trim() || "Uncategorized";
      const existing = byCategory.get(key) ?? {
        grossAmount: 0,
        refunds: 0,
        transactionCount: 0,
      };
      if (tx.bucket === "expense") {
        existing.grossAmount += tx.baseAmount;
      } else {
        existing.refunds += tx.baseAmount;
      }
      existing.transactionCount += 1;
      byCategory.set(key, existing);
    }
  }

  const rows: CategorySpendRow[] = [];
  for (const [categoryName, data] of byCategory.entries()) {
    const netAmount = data.grossAmount - data.refunds;
    rows.push({
      categoryName,
      grossAmount: data.grossAmount,
      refunds: data.refunds,
      netAmount,
      shareOfExpenses: totalNetExpenses > 0 ? netAmount / totalNetExpenses : null,
      transactionCount: data.transactionCount,
    });
  }

  return rows.sort((a, b) => b.netAmount - a.netAmount);
}
