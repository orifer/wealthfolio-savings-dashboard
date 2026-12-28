import type { CustomDateRange, DateRangePreset } from "../types/savings";

const BARE_DATE_RE = /^(\d{4}-\d{2}-\d{2})$/;
const MIDNIGHT_UTC_RE = /^(\d{4}-\d{2}-\d{2})T00:00:00(?:\.0+)?(?:Z|\+00:00|-00:00)$/;
const MONTH_KEY_RE = /^(\d{4})-(\d{2})$/;

/**
 * Extract a YYYY-MM-DD calendar date from a Wealthfolio activity timestamp.
 * Preserves bare dates and midnight-UTC dates verbatim so date-only bank rows
 * do not drift across day boundaries in negative-UTC timezones.
 */
export function extractCalendarDate(rawDate: string, timezone?: string): string {
  const trimmed = rawDate.trim();
  const bareMatch = BARE_DATE_RE.exec(trimmed);
  if (bareMatch) return bareMatch[1];

  const midnightMatch = MIDNIGHT_UTC_RE.exec(trimmed);
  if (midnightMatch) return midnightMatch[1];

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed.slice(0, 10);
  }

  if (timezone) {
    try {
      const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
      return formatter.format(parsed);
    } catch {
      // Fall through to UTC extraction if timezone identifier is invalid
    }
  }

  return parsed.toISOString().slice(0, 10);
}

/** Return the YYYY-MM month key for a YYYY-MM-DD calendar date. */
export function toMonthKey(calendarDate: string): string {
  return calendarDate.slice(0, 7);
}

/** Return today's YYYY-MM month key in the user's timezone (or local time). */
export function getCurrentMonthKey(now: Date = new Date(), timezone?: string): string {
  if (timezone) {
    try {
      const formatter = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
      });
      return formatter.format(now);
    } catch {
      // Fall through to local date
    }
  }
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** Parse a YYYY-MM string into { year, month (1..12) }. */
export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const match = MONTH_KEY_RE.exec(monthKey);
  if (!match) {
    throw new Error(`Invalid month key: ${monthKey}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

/** Format numeric year and 1-based month into YYYY-MM. */
export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Shift a YYYY-MM month key by `deltaMonths` (positive or negative). */
export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return formatMonthKey(nextYear, nextMonth);
}

/** Generate an inclusive, ascending list of YYYY-MM keys from startMonth to endMonth. */
export function enumerateMonths(startMonth: string, endMonth: string): string[] {
  if (startMonth > endMonth) return [];
  const result: string[] = [];
  let cursor = startMonth;
  while (cursor <= endMonth) {
    result.push(cursor);
    cursor = shiftMonthKey(cursor, 1);
  }
  return result;
}

/**
 * Resolve a DateRangePreset into an inclusive [startMonth, endMonth] window.
 * Anchors relative presets (6M, 1Y, 2Y) to `currentMonthKey`.
 */
export function resolveMonthWindow(
  preset: DateRangePreset,
  allAvailableMonths: string[],
  currentMonthKey: string,
  customRange?: CustomDateRange | null,
): { startMonth: string; endMonth: string } | null {
  if (allAvailableMonths.length === 0) return null;

  const earliest = allAvailableMonths[0];
  const latest = allAvailableMonths[allAvailableMonths.length - 1];
  const anchorEnd = latest > currentMonthKey ? latest : currentMonthKey;

  switch (preset) {
    case "ALL":
      return { startMonth: earliest, endMonth: anchorEnd };
    case "6M": {
      const start = shiftMonthKey(anchorEnd, -5);
      return { startMonth: start < earliest ? earliest : start, endMonth: anchorEnd };
    }
    case "1Y": {
      const start = shiftMonthKey(anchorEnd, -11);
      return { startMonth: start < earliest ? earliest : start, endMonth: anchorEnd };
    }
    case "2Y": {
      const start = shiftMonthKey(anchorEnd, -23);
      return { startMonth: start < earliest ? earliest : start, endMonth: anchorEnd };
    }
    case "YTD": {
      const { year } = parseMonthKey(currentMonthKey);
      const jan = formatMonthKey(year, 1);
      return { startMonth: jan, endMonth: anchorEnd };
    }
    case "CUSTOM": {
      const start = customRange?.startMonth || earliest;
      const end = customRange?.endMonth || anchorEnd;
      if (start > end) {
        return { startMonth: end, endMonth: start };
      }
      return { startMonth: start, endMonth: end };
    }
  }
}

/** Format YYYY-MM as a short human-readable label (e.g. "Mar 2026"). */
export function formatMonthLabel(monthKey: string, locale?: string): string {
  const { year, month } = parseMonthKey(monthKey);
  const date = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Format YYYY-MM as a short month-only label (e.g. "Mar"). */
export function formatShortMonthName(month: number, locale?: string): string {
  const date = new Date(Date.UTC(2026, month - 1, 15));
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  }).format(date);
}
