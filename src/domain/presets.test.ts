// U-WEB-07: presets (LLD 3.1, AC-6). The active preset is derived from the filters.
import { describe, expect, it } from 'vitest';
import { canonicalQuery } from './canonicalQuery';
import { emptyFilters, filterParams, type ScreenerFilters } from './filters';
import { PRESET_LABELS, PRESETS, activePresetOf, applyPreset, presetFilters } from './presets';
import { activeTags, clearAll, removeTag } from './tags';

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

  it('no preset is active on empty filters', () => {
    expect(activePresetOf(emptyFilters())).toBeNull();
  });

  it('selecting a preset replaces the current filters and makes it active', () => {
    const current: ScreenerFilters = { ...emptyFilters(), ratingGrades: ['AAA'], q: 'tata' };
    const after = applyPreset('paysMonthly', current);

    expect(after).toEqual(presetFilters('paysMonthly'));
    expect(activePresetOf(after)).toBe('paysMonthly');
  });

  it('selecting the other preset replaces the active one', () => {
    const after = applyPreset('maturesWithinOneYear', presetFilters('paysMonthly'));

    expect(after).toEqual(presetFilters('maturesWithinOneYear'));
    expect(activePresetOf(after)).toBe('maturesWithinOneYear');
  });

  it('selecting the active preset again clears the filters and the preset', () => {
    for (const preset of PRESETS) {
      const after = applyPreset(preset, presetFilters(preset));

      expect(after).toEqual(emptyFilters());
      expect(activePresetOf(after)).toBeNull();
    }
  });

  it('filters read back from a link or a reload that equal a preset show it active', () => {
    const fromUrl: ScreenerFilters = {
      ...emptyFilters(),
      maturityYears: ['0.00', '1.0'],
      coupon: ['0', '16.00'],
      q: '   ',
    };

    expect(activePresetOf(fromUrl)).toBe('maturesWithinOneYear');
    expect(applyPreset('maturesWithinOneYear', fromUrl)).toEqual(emptyFilters());
  });

  it('any other filter change deactivates the preset', () => {
    const preset = presetFilters('paysMonthly');

    expect(activePresetOf({ ...preset, ratingGrades: ['AAA'] })).toBeNull();
    expect(activePresetOf({ ...preset, interestFrequencies: ['MONTHLY', 'YEARLY'] })).toBeNull();
    expect(activePresetOf({ ...preset, includeMatured: true })).toBeNull();
    expect(activePresetOf(clearAll())).toBeNull();
  });

  it('adding then removing a filter shows the preset active again', () => {
    const added: ScreenerFilters = { ...presetFilters('paysMonthly'), hideDefaults: true };
    const tag = activeTags(added).find((each) => each.id === 'hideDefaults');
    if (tag === undefined) {
      throw new Error('expected a hideDefaults tag');
    }

    expect(activePresetOf(added)).toBeNull();
    expect(activePresetOf(removeTag(added, tag))).toBe('paysMonthly');
  });

  it('selecting a preset while another filter is added activates it, not clears', () => {
    const added: ScreenerFilters = { ...presetFilters('paysMonthly'), hideDefaults: true };

    expect(applyPreset('paysMonthly', added)).toEqual(presetFilters('paysMonthly'));
  });
});
