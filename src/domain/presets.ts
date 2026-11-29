// Presets (LLD 3.1, AC-6): "Pays monthly" and "Matures within 1 year" set one filter on empty
// filters; selecting the active preset clears it, and any other filter change deactivates it.
import { emptyFilters, type ScreenerFilters } from './filters';

/** PRESETS are the preset identifiers, in the order the header shows them. */
export const PRESETS = ['paysMonthly', 'maturesWithinOneYear'] as const;

/** Preset is one preset. */
export type Preset = (typeof PRESETS)[number];

/** PRESET_LABELS are the presets' button labels. */
export const PRESET_LABELS: Readonly<Record<Preset, string>> = {
  paysMonthly: 'Pays monthly',
  maturesWithinOneYear: 'Matures within 1 year',
};

/** PresetState is the filters together with the preset that produced them, if it is still active. */
export interface PresetState {
  readonly filters: ScreenerFilters;
  readonly activePreset: Preset | null;
}

/** presetFilters returns a preset's filters: empty filters with the preset's one filter set. */
export function presetFilters(preset: Preset): ScreenerFilters {
  const empty = emptyFilters();
  return preset === 'paysMonthly'
    ? { ...empty, interestFrequencies: ['MONTHLY'] }
    : { ...empty, maturityYears: ['0', '1'] };
}

/**
 * applyPreset returns the state after a click on a preset. The active preset again gives empty
 * filters and no active preset; any other preset replaces the current filters with its own.
 */
export function applyPreset(preset: Preset, activePreset: Preset | null): PresetState {
  if (preset === activePreset) {
    return { filters: emptyFilters(), activePreset: null };
  }
  return { filters: presetFilters(preset), activePreset: preset };
}

/**
 * changeFilters returns the state after any filter change that is not a preset click (a chip, a
 * range, a removed tag, Clear all): the new filters, with no active preset.
 */
export function changeFilters(filters: ScreenerFilters): PresetState {
  return { filters, activePreset: null };
}
