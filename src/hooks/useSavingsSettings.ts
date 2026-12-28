import { useCallback, useEffect, useState } from "react";
import type { AddonContext } from "@wealthfolio/addon-sdk";
import {
  DEFAULT_SAVINGS_SETTINGS,
  type CustomDateRange,
  type DateRangePreset,
  type SavingsSettings,
} from "../types/savings";

const SETTINGS_STORAGE_KEY = "savings-dashboard.settings.v1";
const RANGE_STORAGE_KEY = "savings-dashboard.range.v1";

interface StoredRangeState {
  preset: DateRangePreset;
  customRange: CustomDateRange | null;
}

export function useSavingsSettings(ctx: AddonContext) {
  const [settings, setSettings] = useState<SavingsSettings>(DEFAULT_SAVINGS_SETTINGS);
  const [preset, setPreset] = useState<DateRangePreset>("1Y");
  const [customRange, setCustomRange] = useState<CustomDateRange | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [rawSettings, rawRange] = await Promise.all([
          ctx.api.storage.get(SETTINGS_STORAGE_KEY),
          ctx.api.storage.get(RANGE_STORAGE_KEY),
        ]);

        if (!active) return;

        if (rawSettings) {
          const parsed = JSON.parse(rawSettings) as Partial<SavingsSettings>;
          setSettings({
            ...DEFAULT_SAVINGS_SETTINGS,
            ...parsed,
            excludedAccountIds: Array.isArray(parsed.excludedAccountIds)
              ? parsed.excludedAccountIds
              : [],
          });
        }

        if (rawRange) {
          const parsed = JSON.parse(rawRange) as Partial<StoredRangeState>;
          if (parsed.preset) setPreset(parsed.preset);
          if (parsed.customRange) setCustomRange(parsed.customRange);
        }
      } catch (err) {
        ctx.api.logger.warn(`Failed to load savings settings: ${String(err)}`);
      } finally {
        if (active) setLoaded(true);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [ctx]);

  const updateSettings = useCallback(
    (updater: Partial<SavingsSettings> | ((prev: SavingsSettings) => SavingsSettings)) => {
      setSettings((prev) => {
        const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
        void ctx.api.storage
          .set(SETTINGS_STORAGE_KEY, JSON.stringify(next))
          .catch((err) => ctx.api.logger.warn(`Failed to save settings: ${String(err)}`));
        return next;
      });
    },
    [ctx],
  );

  const updateDateRange = useCallback(
    (nextPreset: DateRangePreset, nextCustom?: CustomDateRange | null) => {
      setPreset(nextPreset);
      const resolvedCustom = nextCustom !== undefined ? nextCustom : customRange;
      if (nextCustom !== undefined) {
        setCustomRange(nextCustom);
      }
      const payload: StoredRangeState = {
        preset: nextPreset,
        customRange: resolvedCustom,
      };
      void ctx.api.storage
        .set(RANGE_STORAGE_KEY, JSON.stringify(payload))
        .catch((err) => ctx.api.logger.warn(`Failed to save date range: ${String(err)}`));
    },
    [ctx, customRange],
  );

  const resetSettings = useCallback(() => {
    updateSettings(DEFAULT_SAVINGS_SETTINGS);
  }, [updateSettings]);

  return {
    settings,
    preset,
    customRange,
    loaded,
    updateSettings,
    updateDateRange,
    resetSettings,
  };
}
