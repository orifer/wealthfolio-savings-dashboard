import { describe, expect, it } from "vitest";
import type {
  ActivityDetails,
  ActivityType,
  CashActivity,
  ExchangeRate,
  SpendCategory,
} from "@wealthfolio/addon-sdk";
import {
  buildSavingsReport,
  computeMonthCategoryBreakdown,
  computePeriodCategoryBreakdown,
} from "../src/lib/aggregator";
import { classifyActivities, type ClassificationContext } from "../src/lib/classifier";
import { extractCalendarDate, resolveMonthWindow } from "../src/lib/dates";
import { buildMonthlySavingsCsv } from "../src/lib/exportCsv";
import { convertToBaseCurrency, makeHistoricalFxKey } from "../src/lib/fx";
import { DEFAULT_SAVINGS_SETTINGS, type SavingsSettings } from "../src/types/savings";

function makeActivity(overrides: Partial<ActivityDetails> & { id: string }): ActivityDetails {
  return {
    activityType: "DEPOSIT" as ActivityType,
    status: "POSTED",
    date: "2026-03-15T10:00:00Z",
    quantity: null,
    unitPrice: null,
    amount: "0",
    fee: null,
    tax: null,
    currency: "EUR",
    needsReview: false,
    createdAt: "2026-03-15T10:00:00Z",
    updatedAt: "2026-03-15T10:00:00Z",
    assetId: "asset-eur",
    accountId: "acc-checking",
    accountName: "Main Checking",
    accountCurrency: "EUR",
    assetSymbol: "EUR",
    ...overrides,
  };
}

function makeCashActivity(
  id: string,
  overrides: Partial<CashActivity> = {},
): CashActivity {
  return {
    id,
    accountId: "acc-checking",
    activityType: "DEPOSIT",
    status: "POSTED",
    activityDate: "2026-03-15T10:00:00Z",
    currency: "EUR",
    isUserModified: false,
    needsReview: false,
    createdAt: "2026-03-15T10:00:00Z",
    updatedAt: "2026-03-15T10:00:00Z",
    cashFlowBucket: "income",
    assignments: [],
    splits: [],
    netAmount: 0,
    ...overrides,
  };
}

function makeCtx(overrides: Partial<ClassificationContext> = {}): ClassificationContext {
  return {
    baseCurrency: "EUR",
    timezone: "UTC",
    settings: { ...DEFAULT_SAVINGS_SETTINGS },
    cashActivitiesById: new Map(),
    categoriesById: new Map(),
    historicalFxMap: new Map(),
    latestExchangeRates: [],
    ...overrides,
  };
}

describe("Savings Dashboard financial engine", () => {
  it("calculates normal monthly income, expenses, savings, and savings rate", () => {
    const activities: ActivityDetails[] = [
      makeActivity({
        id: "sal-1",
        activityType: "DEPOSIT",
        amount: "4500",
        date: "2026-03-01",
        description: "Monthly Salary",
      }),
      makeActivity({
        id: "rent-1",
        activityType: "WITHDRAWAL",
        amount: "1600",
        date: "2026-03-02",
        description: "Rent",
      }),
      makeActivity({
        id: "groc-1",
        activityType: "WITHDRAWAL",
        amount: "1200",
        date: "2026-03-18",
        description: "Groceries & living",
      }),
    ];

    const classified = classifyActivities(activities, makeCtx());
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.income).toBeCloseTo(4500, 6);
    expect(march.expenses).toBeCloseTo(2800, 6);
    expect(march.savings).toBeCloseTo(1700, 6);
    expect(march.savingsRate).toBeCloseTo(1700 / 4500, 6);
    expect(march.isIncomplete).toBe(false);
  });

  it("excludes internal transfers to savings and investment accounts", () => {
    const savingCat: SpendCategory = {
      kind: "saving",
      taxonomyId: "tax-saving",
      categoryId: "cat-savings-xfer",
      key: "savings_transfer",
      name: "Emergency Fund",
      path: "Savings / Emergency Fund",
    };

    const activities: ActivityDetails[] = [
      makeActivity({ id: "sal-1", activityType: "DEPOSIT", amount: "4500", date: "2026-03-01" }),
      makeActivity({ id: "exp-1", activityType: "WITHDRAWAL", amount: "2800", date: "2026-03-10" }),
      // Transfer to savings account (both legs present)
      makeActivity({
        id: "xfer-sav-out",
        accountId: "acc-checking",
        activityType: "TRANSFER_OUT",
        amount: "1000",
        date: "2026-03-12",
      }),
      makeActivity({
        id: "xfer-sav-in",
        accountId: "acc-savings",
        accountName: "Savings",
        activityType: "TRANSFER_IN",
        amount: "1000",
        date: "2026-03-12",
      }),
      // Transfer to brokerage account
      makeActivity({
        id: "xfer-inv-out",
        accountId: "acc-checking",
        activityType: "TRANSFER_OUT",
        amount: "500",
        date: "2026-03-14",
      }),
      makeActivity({
        id: "xfer-inv-in",
        accountId: "acc-broker",
        accountName: "Brokerage",
        activityType: "TRANSFER_IN",
        amount: "500",
        date: "2026-03-14",
      }),
      // A withdrawal categorized as "saving" in Spending module
      makeActivity({
        id: "cat-saving-out",
        accountId: "acc-checking",
        activityType: "WITHDRAWAL",
        amount: "200",
        date: "2026-03-15",
      }),
    ];

    const cashById = new Map<string, CashActivity>([
      [
        "cat-saving-out",
        makeCashActivity("cat-saving-out", {
          activityType: "WITHDRAWAL",
          cashFlowBucket: "saving",
          netAmount: -200,
          assignments: [
            {
              id: "a1",
              activityId: "cat-saving-out",
              taxonomyId: "tax-saving",
              categoryId: "cat-savings-xfer",
              weight: 1,
              source: "manual",
              createdAt: "2026-03-15T00:00:00Z",
              updatedAt: "2026-03-15T00:00:00Z",
            },
          ],
        }),
      ],
    ]);

    const classified = classifyActivities(
      activities,
      makeCtx({
        cashActivitiesById: cashById,
        categoriesById: new Map([[savingCat.categoryId, savingCat]]),
      }),
    );

    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.income).toBeCloseTo(4500, 6);
    expect(march.expenses).toBeCloseTo(2800, 6);
    expect(march.savings).toBeCloseTo(1700, 6);
  });

  it("does not count savings withdrawals back to checking as income", () => {
    const activities: ActivityDetails[] = [
      makeActivity({ id: "sal-1", activityType: "DEPOSIT", amount: "3000", date: "2026-03-01" }),
      makeActivity({ id: "exp-1", activityType: "WITHDRAWAL", amount: "2000", date: "2026-03-05" }),
      // Pulling €800 out of savings back to checking (linked transfer)
      makeActivity({
        id: "sav-pull-out",
        accountId: "acc-savings",
        activityType: "TRANSFER_OUT",
        amount: "800",
        date: "2026-03-20",
      }),
      makeActivity({
        id: "sav-pull-in",
        accountId: "acc-checking",
        activityType: "TRANSFER_IN",
        amount: "800",
        date: "2026-03-20",
      }),
      // Even a DEPOSIT that is linked as a transfer in Spending must be excluded
      makeActivity({
        id: "linked-dep",
        accountId: "acc-checking",
        activityType: "DEPOSIT",
        amount: "400",
        date: "2026-03-21",
      }),
    ];

    const cashById = new Map<string, CashActivity>([
      [
        "linked-dep",
        makeCashActivity("linked-dep", {
          activityType: "DEPOSIT",
          cashFlowBucket: "neutral",
          transferLinkStatus: "linked",
          netAmount: 400,
        }),
      ],
    ]);

    const classified = classifyActivities(activities, makeCtx({ cashActivitiesById: cashById }));
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.income).toBeCloseTo(3000, 6);
    expect(march.expenses).toBeCloseTo(2000, 6);
    expect(march.savings).toBeCloseTo(1000, 6);
  });

  it("handles refunds and reimbursements by offsetting expenses instead of inflating income", () => {
    const shoppingCat: SpendCategory = {
      kind: "expense",
      taxonomyId: "tax-exp",
      categoryId: "cat-shopping",
      key: "shopping",
      name: "Shopping",
      path: "Shopping",
    };

    const activities: ActivityDetails[] = [
      makeActivity({ id: "sal-1", activityType: "DEPOSIT", amount: "4000", date: "2026-03-01" }),
      makeActivity({ id: "shop-1", activityType: "WITHDRAWAL", amount: "1000", date: "2026-03-05" }),
      // Categorized shop refund arriving as DEPOSIT
      makeActivity({
        id: "refund-1",
        activityType: "DEPOSIT",
        amount: "200",
        date: "2026-03-10",
        description: "Store Refund",
      }),
      // Explicit CREDIT activity
      makeActivity({
        id: "credit-1",
        activityType: "CREDIT",
        amount: "50",
        date: "2026-03-12",
        description: "Fee rebate",
      }),
    ];

    const cashById = new Map<string, CashActivity>([
      [
        "refund-1",
        makeCashActivity("refund-1", {
          activityType: "DEPOSIT",
          cashFlowBucket: "spending",
          netAmount: 200,
          assignments: [
            {
              id: "asg-1",
              activityId: "refund-1",
              taxonomyId: "tax-exp",
              categoryId: "cat-shopping",
              weight: 1,
              source: "manual",
              createdAt: "2026-03-10T00:00:00Z",
              updatedAt: "2026-03-10T00:00:00Z",
            },
          ],
        }),
      ],
    ]);

    const classified = classifyActivities(
      activities,
      makeCtx({
        cashActivitiesById: cashById,
        categoriesById: new Map([[shoppingCat.categoryId, shoppingCat]]),
      }),
    );

    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    // Income must remain €4,000 (not €4,250)
    expect(march.income).toBeCloseTo(4000, 6);
    // Gross expenses €1,000 - €250 refunds = €750 actual expenses
    expect(march.grossExpenses).toBeCloseTo(1000, 6);
    expect(march.refunds).toBeCloseTo(250, 6);
    expect(march.expenses).toBeCloseTo(750, 6);
    expect(march.savings).toBeCloseTo(3250, 6);
    expect(march.savingsRate).toBeCloseTo(3250 / 4000, 6);
  });

  it("handles negative monthly savings accurately", () => {
    const activities: ActivityDetails[] = [
      makeActivity({ id: "sal-1", activityType: "DEPOSIT", amount: "2500", date: "2026-03-01" }),
      makeActivity({ id: "exp-1", activityType: "WITHDRAWAL", amount: "3400", date: "2026-03-15" }),
    ];

    const classified = classifyActivities(activities, makeCtx());
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.savings).toBeCloseTo(-900, 6);
    expect(march.savingsRate).toBeCloseTo(-900 / 2500, 6);
  });

  it("excludes investment trades, splits, and asset appreciation from savings", () => {
    const activities: ActivityDetails[] = [
      makeActivity({ id: "sal-1", activityType: "DEPOSIT", amount: "4000", date: "2026-03-01" }),
      makeActivity({ id: "exp-1", activityType: "WITHDRAWAL", amount: "2000", date: "2026-03-05" }),
      // Buying and selling stocks/ETFs (even at a huge gain) does not alter savings
      makeActivity({
        id: "buy-1",
        accountId: "acc-broker",
        activityType: "BUY",
        amount: "1500",
        quantity: "10",
        unitPrice: "150",
        assetSymbol: "VWCE",
        date: "2026-03-08",
      }),
      makeActivity({
        id: "sell-1",
        accountId: "acc-broker",
        activityType: "SELL",
        amount: "3200",
        quantity: "10",
        unitPrice: "320",
        assetSymbol: "VWCE",
        date: "2026-03-22",
      }),
      makeActivity({
        id: "split-1",
        accountId: "acc-broker",
        activityType: "SPLIT",
        amount: "0",
        date: "2026-03-23",
      }),
      makeActivity({
        id: "adj-1",
        accountId: "acc-broker",
        activityType: "ADJUSTMENT",
        amount: "500",
        date: "2026-03-24",
      }),
    ];

    const classified = classifyActivities(activities, makeCtx());
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.income).toBeCloseTo(4000, 6);
    expect(march.expenses).toBeCloseTo(2000, 6);
    expect(march.savings).toBeCloseTo(2000, 6);
  });

  it("converts multiple currencies into base currency using historical, host, and latest FX rates", () => {
    const historicalFxMap = new Map<string, number>([
      [makeHistoricalFxKey("USD", "EUR", "2026-03-05"), 0.9],
    ]);

    const latestRates: ExchangeRate[] = [
      {
        id: "fx-gbp",
        fromCurrency: "EUR",
        toCurrency: "GBP",
        rate: 0.8, // Inverse -> 1 GBP = 1.25 EUR
        source: "YAHOO",
        timestamp: "2026-03-28T00:00:00Z",
      },
    ];

    const activities: ActivityDetails[] = [
      // EUR salary
      makeActivity({
        id: "eur-sal",
        activityType: "DEPOSIT",
        amount: "3000",
        currency: "EUR",
        date: "2026-03-01",
      }),
      // USD freelance income converted via historical rate (1000 USD * 0.90 = 900 EUR)
      makeActivity({
        id: "usd-inc",
        activityType: "DEPOSIT",
        amount: "1000",
        currency: "USD",
        accountCurrency: "USD",
        date: "2026-03-05",
      }),
      // GBP hotel expense converted via inverse latest rate (200 GBP * 1.25 = 250 EUR)
      makeActivity({
        id: "gbp-exp",
        activityType: "WITHDRAWAL",
        amount: "200",
        currency: "GBP",
        accountCurrency: "GBP",
        date: "2026-03-10",
      }),
      // CHF expense with no FX rate -> excluded & reported in missingFxCount
      makeActivity({
        id: "chf-exp",
        activityType: "WITHDRAWAL",
        amount: "100",
        currency: "CHF",
        accountCurrency: "CHF",
        date: "2026-03-12",
      }),
    ];

    const classified = classifyActivities(
      activities,
      makeCtx({
        baseCurrency: "EUR",
        historicalFxMap,
        latestExchangeRates: latestRates,
      }),
    );

    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.income).toBeCloseTo(3900, 6);
    expect(march.expenses).toBeCloseTo(250, 6);
    expect(march.savings).toBeCloseTo(3650, 6);
    expect(report.summary.missingFxCount).toBe(1);
    expect(report.summary.missingFxCurrencies).toEqual(["CHF"]);
    expect(report.summary.usedFallbackSpotFxCount).toBe(1);
  });

  it("prevents double-counting duplicate activity IDs and ignores VOID/DRAFT rows", () => {
    const dup = makeActivity({ id: "dup-1", activityType: "DEPOSIT", amount: "2000", date: "2026-03-01" });
    const activities: ActivityDetails[] = [
      dup,
      { ...dup }, // duplicate ID
      makeActivity({ id: "void-1", activityType: "WITHDRAWAL", amount: "999", status: "VOID", date: "2026-03-02" }),
      makeActivity({ id: "draft-1", activityType: "WITHDRAWAL", amount: "500", status: "DRAFT", date: "2026-03-03" }),
    ];

    const classified = classifyActivities(activities, makeCtx());
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    expect(march.income).toBeCloseTo(2000, 6);
    expect(march.expenses).toBeCloseTo(0, 6);
    expect(march.savings).toBeCloseTo(2000, 6);
  });

  it("distinguishes incomplete current month and excludes it from averages by default", () => {
    const activities: ActivityDetails[] = [
      // Jan 2026 (completed): +1000
      makeActivity({ id: "j-in", activityType: "DEPOSIT", amount: "3000", date: "2026-01-01" }),
      makeActivity({ id: "j-out", activityType: "WITHDRAWAL", amount: "2000", date: "2026-01-10" }),
      // Feb 2026 (completed): +2000
      makeActivity({ id: "f-in", activityType: "DEPOSIT", amount: "4000", date: "2026-02-01" }),
      makeActivity({ id: "f-out", activityType: "WITHDRAWAL", amount: "2000", date: "2026-02-10" }),
      // Mar 2026 (current, incomplete): -500 so far
      makeActivity({ id: "m-out", activityType: "WITHDRAWAL", amount: "500", date: "2026-03-02" }),
    ];

    const classified = classifyActivities(activities, makeCtx());

    const defaultReport = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-03",
    });

    expect(defaultReport.summary.currentMonth?.monthKey).toBe("2026-03");
    expect(defaultReport.summary.currentMonth?.isIncomplete).toBe(true);
    expect(defaultReport.summary.latestCompletedMonth?.monthKey).toBe("2026-02");
    // Average across Jan (+1000) & Feb (+2000) = +1500
    expect(defaultReport.summary.averageMonthlySavings).toBeCloseTo(1500, 6);
    expect(defaultReport.summary.monthsIncludedInAverages).toBe(2);

    // When toggled on, current month is included: (1000 + 2000 - 500) / 3 = 833.33
    const includeSettings: SavingsSettings = {
      ...DEFAULT_SAVINGS_SETTINGS,
      includeCurrentMonthInAverages: true,
    };
    const includedReport = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: includeSettings,
      currentMonthKey: "2026-03",
    });
    expect(includedReport.summary.averageMonthlySavings).toBeCloseTo(2500 / 3, 6);
    expect(includedReport.summary.monthsIncludedInAverages).toBe(3);
  });

  it("computes yearly comparisons and YoY change accurately", () => {
    const activities: ActivityDetails[] = [
      // 2025: 12,000 income, 8,000 expenses -> 4,000 saved
      makeActivity({ id: "y25-in", activityType: "DEPOSIT", amount: "12000", date: "2025-12-01" }),
      makeActivity({ id: "y25-out", activityType: "WITHDRAWAL", amount: "8000", date: "2025-12-15" }),
      // 2026: 15,000 income, 9,000 expenses -> 6,000 saved (+50% YoY)
      makeActivity({ id: "y26-in", activityType: "DEPOSIT", amount: "15000", date: "2026-01-01" }),
      makeActivity({ id: "y26-out", activityType: "WITHDRAWAL", amount: "9000", date: "2026-01-15" }),
    ];

    const classified = classifyActivities(activities, makeCtx());
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-02",
    });

    expect(report.years).toHaveLength(2);
    const y2026 = report.years[0];
    const y2025 = report.years[1];
    expect(y2025.year).toBe(2025);
    expect(y2025.savings).toBeCloseTo(4000, 6);
    expect(y2026.year).toBe(2026);
    expect(y2026.savings).toBeCloseTo(6000, 6);
    expect(y2026.yoySavingsChangePct).toBeCloseTo(0.5, 6);
  });

  it("preserves calendar dates without timezone drift and resolves date range presets", () => {
    expect(extractCalendarDate("2026-03-01", "America/New_York")).toBe("2026-03-01");
    expect(extractCalendarDate("2026-03-01T00:00:00Z", "America/New_York")).toBe("2026-03-01");

    const window = resolveMonthWindow(
      "6M",
      ["2024-01", "2025-06", "2026-03"],
      "2026-03",
    );
    expect(window).toEqual({ startMonth: "2025-10", endMonth: "2026-03" });

    const fxRes = convertToBaseCurrency({
      originalAmount: 100,
      originalCurrency: "EUR",
      baseCurrency: "EUR",
      calendarDate: "2026-03-01",
      historicalFxMap: new Map(),
      latestExchangeRates: [],
    });
    expect(fxRes.baseAmount).toBe(100);
    expect(fxRes.fxSource).toBe("same_currency");
  });

  it("computes category expense breakdown netting refunds in the same category", () => {
    const housingCat: SpendCategory = {
      kind: "expense",
      taxonomyId: "tax-exp",
      categoryId: "cat-housing",
      key: "housing",
      name: "Housing",
      path: "Housing",
    };
    const travelCat: SpendCategory = {
      kind: "expense",
      taxonomyId: "tax-exp",
      categoryId: "cat-travel",
      key: "travel",
      name: "Travel",
      path: "Travel",
    };

    const activities: ActivityDetails[] = [
      makeActivity({ id: "sal", activityType: "DEPOSIT", amount: "4000", date: "2026-03-01" }),
      makeActivity({ id: "rent", activityType: "WITHDRAWAL", amount: "1500", date: "2026-03-02" }),
      makeActivity({ id: "flight", activityType: "WITHDRAWAL", amount: "600", date: "2026-03-05" }),
      makeActivity({ id: "flight-ref", activityType: "DEPOSIT", amount: "200", date: "2026-03-09" }),
    ];

    const cashById = new Map<string, CashActivity>([
      [
        "rent",
        makeCashActivity("rent", {
          activityType: "WITHDRAWAL",
          cashFlowBucket: "spending",
          netAmount: -1500,
          assignments: [
            {
              id: "a1",
              activityId: "rent",
              taxonomyId: "tax-exp",
              categoryId: "cat-housing",
              weight: 1,
              source: "manual",
              createdAt: "2026-03-02T00:00:00Z",
              updatedAt: "2026-03-02T00:00:00Z",
            },
          ],
        }),
      ],
      [
        "flight",
        makeCashActivity("flight", {
          activityType: "WITHDRAWAL",
          cashFlowBucket: "spending",
          netAmount: -600,
          assignments: [
            {
              id: "a2",
              activityId: "flight",
              taxonomyId: "tax-exp",
              categoryId: "cat-travel",
              weight: 1,
              source: "manual",
              createdAt: "2026-03-05T00:00:00Z",
              updatedAt: "2026-03-05T00:00:00Z",
            },
          ],
        }),
      ],
      [
        "flight-ref",
        makeCashActivity("flight-ref", {
          activityType: "DEPOSIT",
          cashFlowBucket: "spending",
          netAmount: 200,
          assignments: [
            {
              id: "a3",
              activityId: "flight-ref",
              taxonomyId: "tax-exp",
              categoryId: "cat-travel",
              weight: 1,
              source: "manual",
              createdAt: "2026-03-09T00:00:00Z",
              updatedAt: "2026-03-09T00:00:00Z",
            },
          ],
        }),
      ],
    ]);

    const classified = classifyActivities(
      activities,
      makeCtx({
        cashActivitiesById: cashById,
        categoriesById: new Map([
          [housingCat.categoryId, housingCat],
          [travelCat.categoryId, travelCat],
        ]),
      }),
    );

    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    const march = report.months.find((m) => m.monthKey === "2026-03")!;
    const breakdown = computeMonthCategoryBreakdown(march);

    expect(breakdown).toHaveLength(2);
    expect(breakdown[0].categoryName).toBe("Housing");
    expect(breakdown[0].netAmount).toBeCloseTo(1500, 6);
    expect(breakdown[1].categoryName).toBe("Travel");
    expect(breakdown[1].grossAmount).toBeCloseTo(600, 6);
    expect(breakdown[1].refunds).toBeCloseTo(200, 6);
    expect(breakdown[1].netAmount).toBeCloseTo(400, 6);
    expect(breakdown[0].shareOfExpenses! + breakdown[1].shareOfExpenses!).toBeCloseTo(1, 6);
  });

  it("exports monthly savings breakdown to valid CSV newest-first", () => {
    const activities: ActivityDetails[] = [
      makeActivity({ id: "in-1", activityType: "DEPOSIT", amount: "4500", date: "2026-02-01" }),
      makeActivity({ id: "out-1", activityType: "WITHDRAWAL", amount: "2800", date: "2026-02-10" }),
      makeActivity({ id: "in-2", activityType: "DEPOSIT", amount: "5000", date: "2026-03-01" }),
    ];

    const classified = classifyActivities(activities, makeCtx());
    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-03",
    });

    const csv = buildMonthlySavingsCsv(report.months, "EUR");
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      "Month,Status,Currency,Income,Gross Expenses,Refunds,Actual Expenses,Monthly Savings,Savings Rate (%)",
    );
    expect(lines[1]).toBe("2026-03,In progress,EUR,5000.00,0.00,0.00,0.00,5000.00,100.00");
    expect(lines[2]).toBe("2026-02,Completed,EUR,4500.00,2800.00,0.00,2800.00,1700.00,37.78");
  });

  it("computes annualized savings pace, delta vs avg, positive streak, and period categories", () => {
    const foodCat: SpendCategory = {
      kind: "expense",
      taxonomyId: "tax-exp",
      categoryId: "cat-food",
      key: "food",
      name: "Food",
      path: "Food",
    };

    const activities: ActivityDetails[] = [
      // Jan: -500 (negative)
      makeActivity({ id: "j-in", activityType: "DEPOSIT", amount: "2000", date: "2026-01-01" }),
      makeActivity({ id: "j-out", activityType: "WITHDRAWAL", amount: "2500", date: "2026-01-10" }),
      // Feb: +1000
      makeActivity({ id: "f-in", activityType: "DEPOSIT", amount: "3000", date: "2026-02-01" }),
      makeActivity({ id: "f-out", activityType: "WITHDRAWAL", amount: "2000", date: "2026-02-10" }),
      // Mar: +2500
      makeActivity({ id: "m-in", activityType: "DEPOSIT", amount: "4000", date: "2026-03-01" }),
      makeActivity({ id: "m-out", activityType: "WITHDRAWAL", amount: "1500", date: "2026-03-10" }),
    ];

    const cashById = new Map<string, CashActivity>([
      [
        "f-out",
        makeCashActivity("f-out", {
          activityType: "WITHDRAWAL",
          cashFlowBucket: "spending",
          netAmount: -2000,
          assignments: [
            {
              id: "af1",
              activityId: "f-out",
              taxonomyId: "tax-exp",
              categoryId: "cat-food",
              weight: 1,
              source: "manual",
              createdAt: "2026-02-10T00:00:00Z",
              updatedAt: "2026-02-10T00:00:00Z",
            },
          ],
        }),
      ],
      [
        "m-out",
        makeCashActivity("m-out", {
          activityType: "WITHDRAWAL",
          cashFlowBucket: "spending",
          netAmount: -1500,
          assignments: [
            {
              id: "am1",
              activityId: "m-out",
              taxonomyId: "tax-exp",
              categoryId: "cat-food",
              weight: 1,
              source: "manual",
              createdAt: "2026-03-10T00:00:00Z",
              updatedAt: "2026-03-10T00:00:00Z",
            },
          ],
        }),
      ],
    ]);

    const classified = classifyActivities(
      activities,
      makeCtx({
        cashActivitiesById: cashById,
        categoriesById: new Map([[foodCat.categoryId, foodCat]]),
      }),
    );

    const report = buildSavingsReport(classified, {
      baseCurrency: "EUR",
      preset: "ALL",
      settings: DEFAULT_SAVINGS_SETTINGS,
      currentMonthKey: "2026-04",
    });

    // Avg across Jan (-500), Feb (+1000), Mar (+2500) = +1000/mo -> +12,000/yr
    expect(report.summary.averageMonthlySavings).toBeCloseTo(1000, 6);
    expect(report.summary.annualizedSavingsPace).toBeCloseTo(12000, 6);
    // Latest completed (Mar +2500) - avg (+1000) = +1500
    expect(report.summary.latestVsAverageDelta).toBeCloseTo(1500, 6);
    // Feb and Mar are positive, Jan is negative -> 2-month positive streak
    expect(report.summary.positiveStreakMonths).toBe(2);

    const periodCats = computePeriodCategoryBreakdown(report.months);
    const foodRow = periodCats.find((c) => c.categoryName === "Food")!;
    expect(foodRow.netAmount).toBeCloseTo(3500, 6);
  });
});
