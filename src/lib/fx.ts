import type { ExchangeRate } from "@wealthfolio/addon-sdk";
import type { FxSource } from "../types/savings";

export interface FxResolution {
  baseAmount: number;
  fxRateUsed: number;
  fxSource: FxSource;
}

/** Canonical lookup key for historical exchange rates: `FROM:TO:YYYY-MM-DD`. */
export function makeHistoricalFxKey(
  fromCurrency: string,
  toCurrency: string,
  calendarDate: string,
): string {
  return `${fromCurrency.toUpperCase()}:${toCurrency.toUpperCase()}:${calendarDate}`;
}

/** Parse a numeric string or number safely; returns null for NaN or non-finite values. */
export function parseNumeric(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Look up a latest exchange rate from `fromCurrency` to `toCurrency` using
 * direct, inverse, or USD-triangulated paths.
 */
export function findLatestExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  rates: ExchangeRate[],
): number | null {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return 1;

  // Direct match
  const direct = rates.find(
    (r) =>
      r.fromCurrency.toUpperCase() === from &&
      r.toCurrency.toUpperCase() === to &&
      Number.isFinite(r.rate) &&
      r.rate > 0,
  );
  if (direct) return direct.rate;

  // Inverse match
  const inverse = rates.find(
    (r) =>
      r.fromCurrency.toUpperCase() === to &&
      r.toCurrency.toUpperCase() === from &&
      Number.isFinite(r.rate) &&
      r.rate > 0,
  );
  if (inverse) return 1 / inverse.rate;

  // Triangulate through USD if neither leg is USD
  if (from !== "USD" && to !== "USD") {
    const toUsd = findDirectOrInverse(from, "USD", rates);
    const usdToTarget = findDirectOrInverse("USD", to, rates);
    if (toUsd !== null && usdToTarget !== null) {
      return toUsd * usdToTarget;
    }
  }

  return null;
}

function findDirectOrInverse(
  from: string,
  to: string,
  rates: ExchangeRate[],
): number | null {
  const direct = rates.find(
    (r) =>
      r.fromCurrency.toUpperCase() === from &&
      r.toCurrency.toUpperCase() === to &&
      Number.isFinite(r.rate) &&
      r.rate > 0,
  );
  if (direct) return direct.rate;

  const inverse = rates.find(
    (r) =>
      r.fromCurrency.toUpperCase() === to &&
      r.toCurrency.toUpperCase() === from &&
      Number.isFinite(r.rate) &&
      r.rate > 0,
  );
  if (inverse) return 1 / inverse.rate;
  return null;
}

export interface ConvertAmountParams {
  originalAmount: number;
  originalCurrency: string;
  baseCurrency: string;
  calendarDate: string;
  /** Optional host-computed base amount (from CashActivity.netAmountBase) */
  hostBaseAmount?: number | null;
  /** Optional activity-level fxRate (valid only when accountCurrency === baseCurrency) */
  activityFxRate?: number | null;
  accountCurrency?: string | null;
  historicalFxMap: Map<string, number>;
  latestExchangeRates: ExchangeRate[];
}

/**
 * Convert an unsigned transaction amount into the portfolio's base currency.
 * Never invents a 1:1 rate when FX data is unavailable.
 */
export function convertToBaseCurrency(params: ConvertAmountParams): FxResolution {
  const magnitude = Math.abs(params.originalAmount);
  const from = params.originalCurrency.toUpperCase();
  const to = params.baseCurrency.toUpperCase();

  if (from === to) {
    return {
      baseAmount: magnitude,
      fxRateUsed: 1,
      fxSource: "same_currency",
    };
  }

  if (
    params.hostBaseAmount !== null &&
    params.hostBaseAmount !== undefined &&
    Number.isFinite(params.hostBaseAmount) &&
    magnitude > 0
  ) {
    const absBase = Math.abs(params.hostBaseAmount);
    return {
      baseAmount: absBase,
      fxRateUsed: absBase / magnitude,
      fxSource: "host_base",
    };
  }

  const histKey = makeHistoricalFxKey(from, to, params.calendarDate);
  const historicalRate = params.historicalFxMap.get(histKey);
  if (historicalRate !== undefined && Number.isFinite(historicalRate) && historicalRate > 0) {
    return {
      baseAmount: magnitude * historicalRate,
      fxRateUsed: historicalRate,
      fxSource: "historical_fx",
    };
  }

  // Activity.fxRate converts activity currency -> account currency.
  // Only valid as a base-currency rate when the account itself is in baseCurrency.
  if (
    params.activityFxRate !== null &&
    params.activityFxRate !== undefined &&
    Number.isFinite(params.activityFxRate) &&
    params.activityFxRate > 0 &&
    params.accountCurrency?.toUpperCase() === to
  ) {
    return {
      baseAmount: magnitude * params.activityFxRate,
      fxRateUsed: params.activityFxRate,
      fxSource: "activity_fx",
    };
  }

  const latestRate = findLatestExchangeRate(from, to, params.latestExchangeRates);
  if (latestRate !== null && Number.isFinite(latestRate) && latestRate > 0) {
    return {
      baseAmount: magnitude * latestRate,
      fxRateUsed: latestRate,
      fxSource: "latest_fx",
    };
  }

  return {
    baseAmount: 0,
    fxRateUsed: 0,
    fxSource: "missing",
  };
}
