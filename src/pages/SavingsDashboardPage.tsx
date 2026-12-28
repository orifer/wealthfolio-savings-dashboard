import { useMemo, useState } from "react";
import type { AddonContext } from "@wealthfolio/addon-sdk";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Page,
  PageContent,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@wealthfolio/ui";
import { AlertTriangle, Download, PiggyBank, RefreshCw, SlidersHorizontal } from "lucide-react";
import { KpiCards } from "../components/KpiCards";
import { MonthDetailSheet } from "../components/MonthDetailSheet";
import { MonthlyBreakdownTable } from "../components/MonthlyBreakdownTable";
import { MonthlySavingsChart } from "../components/MonthlySavingsChart";
import { SavingsInsightsRow } from "../components/SavingsInsightsRow";
import { SettingsSheet } from "../components/SettingsSheet";
import { YearlyComparisonSection } from "../components/YearlyComparisonSection";
import { useSavingsData } from "../hooks/useSavingsData";
import { useSavingsSettings } from "../hooks/useSavingsSettings";
import { formatMonthLabel } from "../lib/dates";
import { buildMonthlySavingsCsv } from "../lib/exportCsv";
import type { DateRangePreset, MonthlySavingsRow } from "../types/savings";

const RANGE_PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
  { value: "2Y", label: "2Y" },
  { value: "YTD", label: "YTD" },
  { value: "ALL", label: "All" },
  { value: "CUSTOM", label: "Custom" },
];

export function SavingsDashboardPage({ ctx }: { ctx: AddonContext }) {
  const {
    settings,
    preset,
    customRange,
    updateSettings,
    updateDateRange,
    resetSettings,
  } = useSavingsSettings(ctx);

  const { dataset, report, isLoading, isFetching, error, refetch } = useSavingsData(
    ctx,
    settings,
    preset,
    customRange,
  );

  const [selectedMonth, setSelectedMonth] = useState<MonthlySavingsRow | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const baseCurrency = report?.summary.baseCurrency ?? dataset?.baseCurrency ?? "USD";

  const formatters = useMemo(() => {
    const locale = typeof navigator !== "undefined" ? navigator.language : "en-US";
    const fullCurrency = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: baseCurrency,
      maximumFractionDigits: 0,
    });
    const exactCurrency = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: baseCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const compactCurrency = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: baseCurrency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    const rateFmt = new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });

    return {
      formatCurrency: (val: number) => fullCurrency.format(val),
      formatExactCurrency: (val: number) => exactCurrency.format(val),
      formatCompactCurrency: (val: number) => compactCurrency.format(val),
      formatAmountInCurrency: (val: number, ccy: string) => {
        try {
          return new Intl.NumberFormat(locale, {
            style: "currency",
            currency: ccy,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }).format(val);
        } catch {
          return `${val.toFixed(2)} ${ccy}`;
        }
      },
      formatRate: (val: number | null) => (val === null ? "—" : rateFmt.format(val)),
    };
  }, [baseCurrency]);

  const availableMonths = report?.allAvailableMonths ?? [];
  const effectiveCustomStart =
    customRange?.startMonth ?? (availableMonths[0] || "");
  const effectiveCustomEnd =
    customRange?.endMonth ?? (availableMonths[availableMonths.length - 1] || "");

  const handleExportCsv = async () => {
    if (!report || report.months.length === 0) return;
    const csv = buildMonthlySavingsCsv(report.months, baseCurrency);
    const filename = `savings-dashboard-${preset.toLowerCase()}.csv`;

    try {
      await ctx.api.files.openSaveDialog(csv, filename);
      ctx.api.toast.success(`Exported ${filename}`);
    } catch {
      // Fallback to standard browser download if host save dialog is unavailable
      try {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        ctx.api.toast.success(`Exported ${filename}`);
      } catch (err) {
        ctx.api.toast.error(`Failed to export CSV: ${String(err)}`);
      }
    }
  };

  return (
    <Page>
      <PageHeader
        heading="Savings Dashboard"
        text="True monthly savings: total income minus actual expenses, excluding internal transfers and investment performance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Date range presets */}
            <div className="inline-flex items-center rounded-md border bg-background p-0.5">
              {RANGE_PRESETS.map((item) => (
                <Button
                  key={item.value}
                  variant={preset === item.value ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    if (item.value === "CUSTOM" && !customRange && availableMonths.length > 0) {
                      updateDateRange("CUSTOM", {
                        startMonth: availableMonths[0],
                        endMonth: availableMonths[availableMonths.length - 1],
                      });
                    } else {
                      updateDateRange(item.value);
                    }
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              onClick={() => void handleExportCsv()}
              disabled={!report || report.months.length === 0}
              title="Export monthly breakdown to CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5"
              onClick={() => setSettingsOpen(true)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </Button>

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              title="Refresh data"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
          </div>
        }
      />

      <PageContent className="space-y-6">
        {/* Custom month range selectors */}
        {preset === "CUSTOM" && availableMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 text-sm">
            <span className="text-muted-foreground font-medium">Custom range:</span>
            <Select
              value={effectiveCustomStart}
              onValueChange={(val) => {
                if (!val) return;
                updateDateRange("CUSTOM", {
                  startMonth: val,
                  endMonth: effectiveCustomEnd || val,
                });
              }}
            >
              <SelectTrigger className="w-40 h-8">
                <SelectValue placeholder="Start month" />
              </SelectTrigger>
              <SelectContent>
                {availableMonths.map((mk) => (
                  <SelectItem key={mk} value={mk}>
                    {formatMonthLabel(mk)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">to</span>
            <Select
              value={effectiveCustomEnd}
              onValueChange={(val) => {
                if (!val) return;
                updateDateRange("CUSTOM", {
                  startMonth: effectiveCustomStart || val,
                  endMonth: val,
                });
              }}
            >
              <SelectTrigger className="w-40 h-8">
                <SelectValue placeholder="End month" />
              </SelectTrigger>
              <SelectContent>
                {availableMonths.map((mk) => (
                  <SelectItem key={mk} value={mk}>
                    {formatMonthLabel(mk)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Error state */}
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Failed to load savings data</AlertTitle>
            <AlertDescription>
              {error instanceof Error ? error.message : String(error)}
            </AlertDescription>
          </Alert>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28 w-full rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-[360px] w-full rounded-xl" />
            <Skeleton className="h-[280px] w-full rounded-xl" />
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !error && report && report.months.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 px-6 text-center">
            <PiggyBank className="h-10 w-10 text-muted-foreground mb-3" />
            <h3 className="text-base font-semibold">No transactions to analyze yet</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Add income and expense transactions in Wealthfolio (or check your excluded accounts in Settings) to see your monthly savings and savings rate here.
            </p>
          </div>
        )}

        {/* Main dashboard content */}
        {!isLoading && !error && report && report.months.length > 0 && (
          <>
            {/* FX Quality notices */}
            {report.summary.missingFxCount > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Missing exchange rates</AlertTitle>
                <AlertDescription>
                  {report.summary.missingFxCount} transaction(s) in{" "}
                  {report.summary.missingFxCurrencies.join(", ")} could not be converted to{" "}
                  {baseCurrency} and were excluded to avoid inaccurate totals. Add exchange rates in
                  Wealthfolio settings to include them.
                </AlertDescription>
              </Alert>
            )}

            <KpiCards
              summary={report.summary}
              months={report.months}
              formatCurrency={formatters.formatCurrency}
              formatCompactCurrency={formatters.formatCompactCurrency}
              formatRate={formatters.formatRate}
              includeCurrentInAverages={settings.includeCurrentMonthInAverages}
            />

            <MonthlySavingsChart
              months={report.months}
              rollingAverageMonths={settings.rollingAverageMonths}
              savingsRateTargetPct={settings.savingsRateTargetPct}
              formatCurrency={formatters.formatCurrency}
              formatCompactCurrency={formatters.formatCompactCurrency}
              formatRate={formatters.formatRate}
              onSelectMonth={(m) => setSelectedMonth(m)}
            />

            <SavingsInsightsRow
              summary={report.summary}
              months={report.months}
              formatCurrency={formatters.formatCurrency}
              formatRate={formatters.formatRate}
              onSelectMonth={(m) => setSelectedMonth(m)}
            />

            <YearlyComparisonSection
              years={report.years}
              months={report.months}
              formatCurrency={formatters.formatCurrency}
              formatCompactCurrency={formatters.formatCompactCurrency}
              formatRate={formatters.formatRate}
            />

            <MonthlyBreakdownTable
              months={report.months}
              formatCurrency={formatters.formatCurrency}
              formatRate={formatters.formatRate}
              onSelectMonth={(m) => setSelectedMonth(m)}
            />
          </>
        )}
      </PageContent>

      {/* Month audit drill-down sheet */}
      <MonthDetailSheet
        month={selectedMonth}
        open={selectedMonth !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedMonth(null);
        }}
        formatCurrency={formatters.formatExactCurrency}
        formatAmountInCurrency={formatters.formatAmountInCurrency}
        formatRate={formatters.formatRate}
      />

      {/* Settings sheet */}
      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        accounts={dataset?.accounts ?? []}
        settings={settings}
        onUpdateSettings={updateSettings}
        onResetSettings={resetSettings}
      />
    </Page>
  );
}
