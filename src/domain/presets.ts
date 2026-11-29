// Presets (LLD 3.1, AC-6): "Pays monthly" and "Matures within 1 year" set one filter on empty
// filters. The active preset is derived from the filters, never stored, so a reload, a shared link
// and Back show it too; selecting the active preset clears it, and any other change deactivates it.
import { canonicalQuery } from './canonicalQuery';
import { emptyFilters, filterParams, type ScreenerFilters } from './filters';

/** PRESETS are the preset identifiers, in the order the header shows them. */
export const PRESETS = ['paysMonthly', 'maturesWithinOneYear'] as const;

/** Preset is one preset. */
export type Preset = (typeof PRESETS)[number];

/** PRESET_LABELS are the presets' button labels. */
export const PRESET_LABELS: Readonly<Record<Preset, string>> = {
  paysMonthly: 'Pays monthly',
  maturesWithinOneYear: 'Matures within 1 year',
};

/** presetFilters returns a preset's filters: empty filters with the preset's one filter set. */
export function presetFilters(preset: Preset): ScreenerFilters {
  const empty = emptyFilters();
  return preset === 'paysMonthly'
    ? { ...empty, interestFrequencies: ['MONTHLY'] }
    : { ...empty, maturityYears: ['0', '1'] };
}

/**
 * activePresetOf returns the preset whose filters send the same canonical query as `filters`, or
 * null. Filters that differ only in ways the API never sees (such as "1.50" for "1.5") still match.
 */
export function activePresetOf(filters: ScreenerFilters): Preset | null {
  const query = canonicalQuery(filterParams(filters));
  return (
    PRESETS.find((preset) => canonicalQuery(filterParams(presetFilters(preset))) === query) ?? null
  );
}

/**
 * applyPreset returns the filters after a click on a preset: empty filters when that preset is
 * already active for `filters`, otherwise the preset's filters, which replace the current ones.
 */
export function applyPreset(preset: Preset, filters: ScreenerFilters): ScreenerFilters {
  return activePresetOf(filters) === preset ? emptyFilters() : presetFilters(preset);
}
