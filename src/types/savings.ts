import type {
  Account,
  ActivityDetails,
  CashActivity,
  ExchangeRate,
  SpendCategory,
  SpendCategoryKind,
} from "@wealthfolio/addon-sdk";

export type DateRangePreset = "6M" | "1Y" | "2Y" | "YTD" | "ALL" | "CUSTOM";

export interface CustomDateRange {
  /** Inclusive start month in YYYY-MM format */
  startMonth: string;
  /** Inclusive end month in YYYY-MM format */
  endMonth: string;
}

export interface SavingsSettings {
  excludedAccountIds: string[];
  includeCurrentMonthInAverages: boolean;
  includeInvestmentIncome: boolean;
  includeInvestmentFeesAndTaxes: boolean;
  rollingAverageMonths: 0 | 3 | 6;
  /** Optional target savings rate percentage (e.g. 30 for 30%), null to hide */
  savingsRateTargetPct: number | null;
}

export const DEFAULT_SAVINGS_SETTINGS: SavingsSettings = {
  excludedAccountIds: [],
  includeCurrentMonthInAverages: false,
  includeInvestmentIncome: true,
  includeInvestmentFeesAndTaxes: true,
  rollingAverageMonths: 3,
  savingsRateTargetPct: null,
};

export interface CategorySpendRow {
  categoryName: string;
  grossAmount: number;
  refunds: number;
  netAmount: number;
  shareOfExpenses: number | null;
  transactionCount: number;
}

export type TransactionBucket = "income" | "expense" | "refund" | "excluded";

export type ExclusionReason =
  | "void_or_draft"
  | "transfer"
  | "trade"
  | "split_or_adjustment"
  | "account_excluded"
  | "investment_income_disabled"
  | "investment_charges_disabled"
  | "zero_amount"
  | "missing_fx";

export type FxSource =
  | "same_currency"
  | "host_base"
  | "historical_fx"
  | "activity_fx"
  | "latest_fx"
  | "missing";

export interface ClassifiedTransaction {
  id: string;
  /** Unique key per row (differs from id only when a CashActivity has multiple splits) */
  rowKey: string;
  date: string;
  monthKey: string;
  accountId: string;
  accountName: string;
  activityType: string;
  subtype?: string | null;
  description: string;
  payeeName?: string | null;
  categoryName?: string | null;
  categoryKind?: SpendCategoryKind | null;
  originalCurrency: string;
  originalAmount: number;
  baseCurrency: string;
  baseAmount: number;
  fxRateUsed: number;
  fxSource: FxSource;
  bucket: TransactionBucket;
  reason: string;
  exclusionReason?: ExclusionReason;
}

export interface MonthlySavingsRow {
  monthKey: string;
  year: number;
  month: number;
  isIncomplete: boolean;
  income: number;
  grossExpenses: number;
  refunds: number;
  /** Net actual expenses = grossExpenses - refunds */
  expenses: number;
  /** Monthly savings = income - expenses */
  savings: number;
  /** Savings rate = savings / income (null when income <= 0) */
  savingsRate: number | null;
  /** Trailing N-month average savings (computed over completed months) */
  rollingAvgSavings: number | null;
  transactionCount: number;
  transactions: ClassifiedTransaction[];
}

export interface YearlySavingsRow {
  year: number;
  monthsCount: number;
  completedMonthsCount: number;
  isIncomplete: boolean;
  income: number;
  grossExpenses: number;
  refunds: number;
  expenses: number;
  savings: number;
  avgMonthlySavings: number;
  savingsRate: number | null;
  /** Year-over-year percentage change in total savings vs previous year (null if unavailable) */
  yoySavingsChangePct: number | null;
}

export interface SavingsSummary {
  baseCurrency: string;
  latestCompletedMonth: MonthlySavingsRow | null;
  currentMonth: MonthlySavingsRow | null;
  averageMonthlySavings: number | null;
  /** Weighted savings rate = totalSavings / totalIncome across months included in averages */
  averageSavingsRate: number | null;
  /** Projected annual savings based on averageMonthlySavings * 12 */
  annualizedSavingsPace: number | null;
  /** Difference between latestCompletedMonth.savings and averageMonthlySavings */
  latestVsAverageDelta: number | null;
  /** Consecutive most-recent completed months with savings >= 0 */
  positiveStreakMonths: number;
  totalIncome: number;
  totalExpenses: number;
  totalRefunds: number;
  totalSavings: number;
  monthsIncludedInAverages: number;
  missingFxCount: number;
  missingFxCurrencies: string[];
  usedFallbackSpotFxCount: number;
}

export interface SavingsReport {
  summary: SavingsSummary;
  months: MonthlySavingsRow[];
  years: YearlySavingsRow[];
  allAvailableMonths: string[];
  currentMonthKey: string;
}

export interface SavingsDataset {
  baseCurrency: string;
  timezone?: string;
  accounts: Account[];
  activities: ActivityDetails[];
  cashActivitiesById: Map<string, CashActivity>;
  categoriesById: Map<string, SpendCategory>;
  historicalFxMap: Map<string, number>;
  latestExchangeRates: ExchangeRate[];
  spendingEnabled: boolean;
}
