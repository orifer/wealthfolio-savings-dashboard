import type { Account } from "@wealthfolio/addon-sdk";
import {
  Button,
  Checkbox,
  Input,
  Label,
  ScrollArea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Switch,
} from "@wealthfolio/ui";
import type { SavingsSettings } from "../types/savings";

interface SettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  settings: SavingsSettings;
  onUpdateSettings: (
    updater: Partial<SavingsSettings> | ((prev: SavingsSettings) => SavingsSettings),
  ) => void;
  onResetSettings: () => void;
}

export function SettingsSheet({
  open,
  onOpenChange,
  accounts,
  settings,
  onUpdateSettings,
  onResetSettings,
}: SettingsSheetProps) {
  const excludedSet = new Set(settings.excludedAccountIds);

  const toggleAccount = (accountId: string, included: boolean) => {
    onUpdateSettings((prev) => {
      const next = new Set(prev.excludedAccountIds);
      if (included) {
        next.delete(accountId);
      } else {
        next.add(accountId);
      }
      return { ...prev, excludedAccountIds: Array.from(next) };
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0">
        <SheetHeader className="p-6 pb-4 border-b">
          <SheetTitle>Dashboard Settings</SheetTitle>
          <SheetDescription>
            Customize how averages, investment cash flows, and accounts are included.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 px-6 py-5">
          <div className="space-y-6">
            {/* Averages */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Calculations</h3>

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="include-current-month">
                    Include current month in averages
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Off by default so incomplete months do not pull down your average.
                  </p>
                </div>
                <Switch
                  id="include-current-month"
                  checked={settings.includeCurrentMonthInAverages}
                  onCheckedChange={(checked) =>
                    onUpdateSettings({ includeCurrentMonthInAverages: Boolean(checked) })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="include-inv-income">
                    Include dividends &amp; interest
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Count dividend and interest payouts as monthly income.
                  </p>
                </div>
                <Switch
                  id="include-inv-income"
                  checked={settings.includeInvestmentIncome}
                  onCheckedChange={(checked) =>
                    onUpdateSettings({ includeInvestmentIncome: Boolean(checked) })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="include-inv-fees">
                    Include fees &amp; taxes
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Count account fees and taxes as actual expenses.
                  </p>
                </div>
                <Switch
                  id="include-inv-fees"
                  checked={settings.includeInvestmentFeesAndTaxes}
                  onCheckedChange={(checked) =>
                    onUpdateSettings({ includeInvestmentFeesAndTaxes: Boolean(checked) })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label>Rolling average overlay</Label>
                  <p className="text-xs text-muted-foreground">
                    Smooth out noisy months on the historical chart.
                  </p>
                </div>
                <Select
                  value={String(settings.rollingAverageMonths)}
                  onValueChange={(val) => {
                    if (!val) return;
                    onUpdateSettings({
                      rollingAverageMonths: Number(val) as 0 | 3 | 6,
                    });
                  }}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Off</SelectItem>
                    <SelectItem value="3">3 months</SelectItem>
                    <SelectItem value="6">6 months</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label htmlFor="savings-rate-target">Savings rate target (%)</Label>
                  <p className="text-xs text-muted-foreground">
                    Optional reference line on the Savings Rate chart (e.g. 30).
                  </p>
                </div>
                <Input
                  id="savings-rate-target"
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  placeholder="Off"
                  className="w-24 text-right font-mono"
                  value={settings.savingsRateTargetPct ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    if (!raw) {
                      onUpdateSettings({ savingsRateTargetPct: null });
                      return;
                    }
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
                      onUpdateSettings({ savingsRateTargetPct: Math.round(parsed) });
                    }
                  }}
                />
              </div>
            </div>

            <Separator />

            {/* Accounts */}
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold">Included Accounts</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  All accounts are included by default. Transfers between accounts are always excluded.
                </p>
              </div>

              {accounts.length === 0 ? (
                <p className="text-xs text-muted-foreground">No accounts found.</p>
              ) : (
                <div className="space-y-2.5">
                  {accounts.map((acc) => {
                    const isIncluded = !excludedSet.has(acc.id);
                    return (
                      <label
                        key={acc.id}
                        className="flex items-center justify-between gap-3 rounded-md border p-2.5 cursor-pointer hover:bg-muted/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Checkbox
                            checked={isIncluded}
                            onCheckedChange={(checked) =>
                              toggleAccount(acc.id, Boolean(checked))
                            }
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{acc.name}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {acc.accountType} • {acc.currency}
                            </div>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        <SheetFooter className="p-4 border-t flex justify-between">
          <Button variant="ghost" size="sm" onClick={onResetSettings}>
            Reset to defaults
          </Button>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
