import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  AddonContext,
  CashActivity,
  ExchangeRate,
  ExchangeRateDateQuery,
  SpendCategory,
} from "@wealthfolio/addon-sdk";
import { buildSavingsReport } from "../lib/aggregator";
import { classifyActivities } from "../lib/classifier";
import { extractCalendarDate } from "../lib/dates";
import { makeHistoricalFxKey } from "../lib/fx";
import type {
  CustomDateRange,
  DateRangePreset,
  SavingsDataset,
  SavingsReport,
  SavingsSettings,
} from "../types/savings";

export const SAVINGS_DATA_QUERY_KEY = ["savings-dashboard", "dataset"] as const;

const CASH_ACTIVITY_PAGE_SIZE = 500;
const FX_BATCH_SIZE = 200;

async function fetchAllCashActivities(ctx: AddonContext): Promise<Map<string, CashActivity>> {
  const byId = new Map<string, CashActivity>();
  let offset = 0;

  while (true) {
    const response = await ctx.api.spending.searchCashActivities({
      limit: CASH_ACTIVITY_PAGE_SIZE,
      offset,
      sortBy: "date",
      sortDir: "desc",
    });

    for (const item of response.items) {
      byId.set(item.id, item);
    }

    offset += response.items.length;
    if (response.items.length < CASH_ACTIVITY_PAGE_SIZE || offset >= response.totalCount) {
      break;
    }
  }

  return byId;
}

async function fetchSavingsDataset(ctx: AddonContext): Promise<SavingsDataset> {
  const [appSettings, accounts, activities] = await Promise.all([
    ctx.api.settings.get(),
    ctx.api.accounts.getAll(),
    ctx.api.activities.getAll(),
  ]);

  const baseCurrency = (appSettings?.baseCurrency || "USD").toUpperCase();
  const timezone = appSettings?.timezone || undefined;

  let spendingEnabled = false;
  let categoriesById = new Map<string, SpendCategory>();
  let cashActivitiesById = new Map<string, CashActivity>();

  try {
    spendingEnabled = await ctx.api.spending.isEnabled();
  } catch (err) {
    ctx.api.logger.warn(`Spending availability check failed: ${String(err)}`);
  }

  if (spendingEnabled) {
    const [categoriesResult, cashResult] = await Promise.allSettled([
      ctx.api.spending.getCategories(),
      fetchAllCashActivities(ctx),
    ]);

    if (categoriesResult.status === "fulfilled") {
      categoriesById = new Map(categoriesResult.value.map((c) => [c.categoryId, c]));
    } else {
      ctx.api.logger.warn(`Failed to load spend categories: ${String(categoriesResult.reason)}`);
    }

    if (cashResult.status === "fulfilled") {
      cashActivitiesById = cashResult.value;
    } else {
      ctx.api.logger.warn(`Failed to load cash activities: ${String(cashResult.reason)}`);
    }
  }

  // Collect unique foreign-currency (fromCurrency, baseCurrency, date) pairs that
  // are not already converted by Wealthfolio's CashActivity.netAmountBase.
  const fxPairsMap = new Map<string, ExchangeRateDateQuery>();
  for (const activity of activities) {
    if (activity.status === "VOID" || activity.status === "DRAFT") continue;
    const cashAct = cashActivitiesById.get(activity.id);
    if (cashAct?.netAmountBase !== null && cashAct?.netAmountBase !== undefined) {
      continue;
    }
    const ccy = (activity.currency || activity.accountCurrency || baseCurrency).toUpperCase();
    if (ccy === baseCurrency) continue;
    const calendarDate = extractCalendarDate(activity.date, timezone);
    const key = makeHistoricalFxKey(ccy, baseCurrency, calendarDate);
    if (!fxPairsMap.has(key)) {
      fxPairsMap.set(key, {
        fromCurrency: ccy,
        toCurrency: baseCurrency,
        date: calendarDate,
      });
    }
  }

  const historicalFxMap = new Map<string, number>();
  const fxPairs = Array.from(fxPairsMap.values());

  if (fxPairs.length > 0) {
    for (let i = 0; i < fxPairs.length; i += FX_BATCH_SIZE) {
      const batch = fxPairs.slice(i, i + FX_BATCH_SIZE);
      try {
        const results = await ctx.api.exchangeRates.getRatesForDates(batch);
        for (const res of results) {
          if (res.rate !== null && Number.isFinite(res.rate) && res.rate > 0) {
            const key = makeHistoricalFxKey(res.fromCurrency, res.toCurrency, res.date);
            historicalFxMap.set(key, res.rate);
          }
        }
      } catch (err) {
        ctx.api.logger.warn(`Historical FX batch lookup failed: ${String(err)}`);
      }
    }
  }

  let latestExchangeRates: ExchangeRate[] = [];
  if (fxPairs.length > 0) {
    try {
      latestExchangeRates = await ctx.api.exchangeRates.getAll();
    } catch (err) {
      ctx.api.logger.warn(`Latest FX lookup failed: ${String(err)}`);
    }
  }

  return {
    baseCurrency,
    timezone,
    accounts,
    activities,
    cashActivitiesById,
    categoriesById,
    historicalFxMap,
    latestExchangeRates,
    spendingEnabled,
  };
}

export function useSavingsData(
  ctx: AddonContext,
  settings: SavingsSettings,
  preset: DateRangePreset,
  customRange: CustomDateRange | null,
) {
  const query = useQuery({
    queryKey: SAVINGS_DATA_QUERY_KEY,
    queryFn: () => fetchSavingsDataset(ctx),
    staleTime: 60_000,
  });

  const report: SavingsReport | null = useMemo(() => {
    if (!query.data) return null;
    const dataset = query.data;
    const classified = classifyActivities(dataset.activities, {
      baseCurrency: dataset.baseCurrency,
      timezone: dataset.timezone,
      settings,
      cashActivitiesById: dataset.cashActivitiesById,
      categoriesById: dataset.categoriesById,
      historicalFxMap: dataset.historicalFxMap,
      latestExchangeRates: dataset.latestExchangeRates,
    });

    return buildSavingsReport(classified, {
      baseCurrency: dataset.baseCurrency,
      preset,
      customRange,
      settings,
      timezone: dataset.timezone,
    });
  }, [query.data, settings, preset, customRange]);

  return {
    dataset: query.data ?? null,
    report,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
}
