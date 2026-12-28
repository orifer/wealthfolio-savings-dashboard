/**
 * Native Wealthfolio CSS theme tokens so the addon inherits the user's
 * active theme (dark, light, custom palettes) and gain/loss color preference.
 */
export const WF_COLORS = {
  gain: "var(--gain, var(--success, #16a34a))",
  loss: "var(--loss, var(--destructive, #dc2626))",
  accent: "var(--primary, #eab308)",
  warning: "var(--warning, #d97706)",
  muted: "var(--muted-foreground, #71717a)",
  border: "var(--border, rgba(255, 255, 255, 0.1))",
  charts: [
    "var(--chart-1, #e09f3e)",
    "var(--chart-2, #5b8e7d)",
    "var(--chart-3, #4f6d7a)",
    "var(--chart-4, #b56576)",
    "var(--chart-5, #9b89b3)",
    "var(--chart-6, #d4a373)",
    "var(--chart-7, #6d8a96)",
  ],
} as const;

/** Produce a theme-safe translucent tint using the same color-mix pattern as @wealthfolio/ui. */
export function tint(color: string, percent: number): string {
  return `color-mix(in oklab, ${color} ${percent}%, transparent)`;
}
