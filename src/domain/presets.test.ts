// U-WEB-07: presets (LLD 3.1, AC-6).
import { describe, expect, it } from 'vitest';
import { emptyFilters, filterParams } from './filters';
import { canonicalQuery } from './canonicalQuery';
import { PRESET_LABELS, PRESETS, applyPreset, changeFilters, presetFilters } from './presets';

describe('U-WEB-07 presets', () => {
  it('labels the two presets as the header shows them', () => {
    expect(PRESETS.map((preset) => PRESET_LABELS[preset])).toEqual([
      'Pays monthly',
      'Matures within 1 year',
    ]);
  });

  it('Pays monthly sets interestFrequency MONTHLY on empty filters', () => {
    expect(presetFilters('paysMonthly')).toEqual({
      ...emptyFilters(),
      interestFrequencies: ['MONTHLY'],
    });
    expect(canonicalQuery(filterParams(presetFilters('paysMonthly')))).toBe(
      'interestFrequency=MONTHLY',
    );
  });

  it('Matures within 1 year sets maturity 0 to 1 years on empty filters', () => {
    expect(presetFilters('maturesWithinOneYear')).toEqual({
      ...emptyFilters(),
      maturityYears: ['0', '1'],
    });
    expect(canonicalQuery(filterParams(presetFilters('maturesWithinOneYear')))).toBe(
      'maturityMaxYears=1&maturityMinYears=0',
    );
  });

  it('selecting an inactive preset makes it active with its filters', () => {
    expect(applyPreset('paysMonthly', null)).toEqual({
      filters: presetFilters('paysMonthly'),
      activePreset: 'paysMonthly',
    });
  });

  it('selecting the other preset replaces the active one and its filters', () => {
    expect(applyPreset('maturesWithinOneYear', 'paysMonthly')).toEqual({
      filters: presetFilters('maturesWithinOneYear'),
      activePreset: 'maturesWithinOneYear',
    });
  });

  it('selecting the active preset again clears the filters and the preset', () => {
    for (const preset of PRESETS) {
      expect(applyPreset(preset, preset)).toEqual({ filters: emptyFilters(), activePreset: null });
    }
  });

  it('any other filter change deactivates the preset and keeps the new filters', () => {
    const active = applyPreset('paysMonthly', null);
    const next = { ...active.filters, ratingGrades: ['AAA'] as const };

    expect(changeFilters(next)).toEqual({ filters: next, activePreset: null });
  });
});
