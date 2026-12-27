// U-WEB-08: active tags, removeTag and Clear all (LLD 3.1, AC-9).
import { describe, expect, it } from 'vitest';
import { emptyFilters, MAX_ISSUERS, type ScreenerFilters } from './filters';
import {
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  BACKINGS,
  RATING_AGENCIES,
  RATING_GRADES,
  REPAYMENT_PRIORITIES,
  STRUCTURES,
} from './enums';
import { activeTags, clearAll, removeTag, toggleValue } from './tags';

/** EVERYTHING sets every filter, each list with one or two values. */
const EVERYTHING: ScreenerFilters = {
  q: '  hdfc   bank ',
  issuers: ['Tata Capital Limited', 'Muthoot Finance Limited'],
  ratingGrades: ['AA', 'BELOW_BBB'],
  ratingAgencies: ['INDIA_RATINGS'],
  coupon: ['9', '16'],
  maturityYears: ['0', '1'],
  includeMatured: true,
  issuerTypes: ['GOVERNMENT_PSU'],
  security: ['SECURED'],
  seniority: ['SUBORDINATED'],
  interestFrequencies: ['MONTHLY'],
  structures: ['ZERO_COUPON'],
  hideDefaults: true,
  price: ['', ''],
  creditEnhanced: false,
  industries: [],
  industryNotKnown: false,
  taxTreatments: [],
  sharesListed: [],
};

/** labels returns the tags' labels of filters. */
function labels(filters: ScreenerFilters): readonly string[] {
  return activeTags(filters).map((tag) => tag.label);
}

describe('U-WEB-08 activeTags', () => {
  it('gives no tag for empty filters', () => {
    expect(activeTags(emptyFilters())).toEqual([]);
  });

  it('gives one tag per selected value and active range, with its label', () => {
    expect(labels(EVERYTHING)).toEqual([
      'Tata Capital Limited',
      'Muthoot Finance Limited',
      'Rating AA',
      'Rating below BBB',
      'Rated by India Ratings',
      'Government/PSU',
      'Secured',
      'Subordinated',
      'Pays monthly',
      'Zero coupon',
      'Coupon ≥ 9%',
      'Maturity 0 to 1 yrs',
      'Including matured',
      'No default on record',
      'Search: hdfc bank',
    ]);
  });

  it('gives tags unique ids', () => {
    const ids = activeTags(EVERYTHING).map((tag) => tag.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('labels every enum value of every list filter', () => {
    const filters: ScreenerFilters = {
      ...emptyFilters(),
      ratingGrades: RATING_GRADES,
      ratingAgencies: RATING_AGENCIES,
      issuerTypes: ISSUER_TYPES,
      security: BACKINGS,
      seniority: REPAYMENT_PRIORITIES,
      interestFrequencies: INTEREST_FREQUENCIES,
      structures: STRUCTURES,
    };
    expect(labels(filters)).toEqual([
      'Rating AAA',
      'Rating AA',
      'Rating A',
      'Rating BBB',
      'Rating below BBB',
      'Rating D',
      'Rating not rated',
      'Rated by CRISIL',
      'Rated by ICRA',
      'Rated by India Ratings',
      'Rated by CARE',
      'Rated by other agencies',
      'Government/PSU',
      'Non-PSU',
      'Issuer type not known',
      'Secured',
      'Unsecured',
      'Security not known',
      'Senior',
      'Subordinated',
      'Seniority not known',
      'Pays monthly',
      'Pays quarterly',
      'Pays half-yearly',
      'Pays yearly',
      'Pays at maturity',
      'Other payout',
      'Regular',
      'Zero coupon',
      'Part repayment',
      'Structure not known',
    ]);
  });

  it.each<[ScreenerFilters['coupon'], ScreenerFilters['maturityYears'], readonly string[]]>([
    [
      ['8.50', '10'],
      ['2.25', '10'],
      ['Coupon 8.5% to 10%', 'Maturity ≥ 2.25 yrs'],
    ],
    [
      ['0', '9.75'],
      ['5', '7.5'],
      ['Coupon 0% to 9.75%', 'Maturity 5 to 7.5 yrs'],
    ],
    [['0', '16.00'], ['0', '10'], []],
    [['10', '9'], ['0.3', '1'], []],
  ])(
    'labels coupon %j and maturity %j from canonical bounds',
    (coupon, maturityYears, expected) => {
      expect(labels({ ...emptyFilters(), coupon, maturityYears })).toEqual(expected);
    },
  );

  it('gives no search tag for whitespace-only text', () => {
    expect(activeTags({ ...emptyFilters(), q: '   ' })).toEqual([]);
  });

  it('gives one tag for a value selected twice, and removing it removes both', () => {
    const twice: ScreenerFilters = { ...emptyFilters(), ratingGrades: ['AA', 'AA'] };
    const [tag] = activeTags(twice);
    if (tag === undefined) {
      throw new Error('expected a rating tag');
    }

    expect(labels(twice)).toEqual(['Rating AA']);
    expect(removeTag(twice, tag).ratingGrades).toEqual([]);
  });

  it('labels an issuer by its name, also when it looks like an enum value', () => {
    expect(labels({ ...emptyFilters(), issuers: ['AAA'] })).toEqual(['AAA']);
  });
});

describe('U-WEB-08 removeTag', () => {
  it('removes only that filter, for every tag', () => {
    for (const tag of activeTags(EVERYTHING)) {
      const after = removeTag(EVERYTHING, tag);
      const remaining = activeTags(after).map((left) => left.id);

      expect(remaining).toEqual(
        activeTags(EVERYTHING)
          .map((left) => left.id)
          .filter((id) => id !== tag.id),
      );
    }
  });

  it('resets a range to the whole range and a flag to false', () => {
    const [coupon] = activeTags(EVERYTHING).filter((tag) => tag.id === 'coupon');
    const [matured] = activeTags(EVERYTHING).filter((tag) => tag.id === 'includeMatured');
    if (coupon === undefined || matured === undefined) {
      throw new Error('expected coupon and includeMatured tags');
    }

    expect(removeTag(EVERYTHING, coupon).coupon).toEqual(['0', '16']);
    expect(removeTag(EVERYTHING, matured).includeMatured).toBe(false);
  });

  it('clears the search text and keeps the other values of a list', () => {
    const tags = activeTags(EVERYTHING);
    const search = tags.find((tag) => tag.id === 'q');
    const tata = tags.find((tag) => tag.id === 'issuers:Tata Capital Limited');
    if (search === undefined || tata === undefined) {
      throw new Error('expected search and issuer tags');
    }

    expect(removeTag(EVERYTHING, search).q).toBe('');
    expect(removeTag(EVERYTHING, tata).issuers).toEqual(['Muthoot Finance Limited']);
  });

  it('does not change the filters it is given', () => {
    const before = structuredClone(EVERYTHING);
    for (const tag of activeTags(EVERYTHING)) {
      removeTag(EVERYTHING, tag);
    }
    expect(EVERYTHING).toEqual(before);
  });
});

describe('U-WEB-24 price and credit enhancement tags', () => {
  it('labels a price range with formatted rupees, for one or both ends, and the CE flag', () => {
    const label = (price: readonly [string, string]) =>
      activeTags({ ...emptyFilters(), price }).map((tag) => tag.label);

    expect(label(['1000', '5000.5'])).toEqual(['Price ₹1,000 to ₹5,000.50']);
    expect(label(['1000', ''])).toEqual(['Price ≥ ₹1,000']);
    expect(label(['', '200'])).toEqual(['Price ≤ ₹200']);
    expect(label(['5000', '100'])).toEqual([]);
    expect(activeTags({ ...emptyFilters(), creditEnhanced: true })).toEqual([
      {
        id: 'creditEnhanced',
        label: 'Credit enhanced only',
        kind: 'flag',
        field: 'creditEnhanced',
      },
    ]);
  });

  it('removes the price range and the CE flag alone', () => {
    const filters: ScreenerFilters = {
      ...emptyFilters(),
      price: ['100', ''],
      creditEnhanced: true,
      hideDefaults: true,
    };
    const tags = activeTags(filters);
    const tag = (id: string) => {
      const found = tags.find((entry) => entry.id === id);
      if (found === undefined) {
        throw new Error(`no ${id} tag`);
      }
      return found;
    };

    expect(removeTag(filters, tag('price'))).toEqual({ ...filters, price: ['', ''] });
    expect(removeTag(filters, tag('creditEnhanced'))).toEqual({
      ...filters,
      creditEnhanced: false,
    });
  });
});

describe('U-WEB-08 clearAll', () => {
  it('empties every filter', () => {
    expect(clearAll()).toEqual(emptyFilters());
    expect(activeTags(clearAll())).toEqual([]);
  });
});

describe('U-WEB-18 toggleValue', () => {
  it('adds an unselected value at the end and removes a selected one', () => {
    const added = toggleValue(EVERYTHING, 'ratingGrades', 'AAA');
    expect(added.ratingGrades).toEqual(['AA', 'BELOW_BBB', 'AAA']);
    expect(toggleValue(added, 'ratingGrades', 'AA').ratingGrades).toEqual(['BELOW_BBB', 'AAA']);
    expect(added.issuers).toEqual(EVERYTHING.issuers);
  });

  it(`refuses an issuer past ${MAX_ISSUERS} but still removes one`, () => {
    const names = Array.from({ length: MAX_ISSUERS }, (_, i) => `Issuer ${i}`);
    const full = { ...emptyFilters(), issuers: names };

    expect(MAX_ISSUERS).toBe(20);
    expect(toggleValue(full, 'issuers', 'One more')).toBe(full);
    expect(toggleValue(full, 'issuers', 'Issuer 3').issuers).toHaveLength(MAX_ISSUERS - 1);
    expect(
      toggleValue({ ...full, issuers: names.slice(1) }, 'issuers', 'One more').issuers,
    ).toHaveLength(MAX_ISSUERS);
  });
});

describe('U-WEB-40, U-WEB-46 industry, tax treatment and listed-shares tags', () => {
  const filters: ScreenerFilters = {
    ...emptyFilters(),
    industries: ['Power Generation'],
    industryNotKnown: true,
    taxTreatments: ['TAX_FREE', 'TAXABLE', 'NOT_KNOWN'],
    sharesListed: ['LISTED', 'NOT_LISTED', 'NOT_KNOWN'],
  };

  it('labels each selected value', () => {
    expect(labels(filters)).toEqual([
      'Industry Power Generation',
      'Industry not known',
      'Tax-free',
      'Taxable',
      'Tax treatment not known',
      "Issuer's shares listed",
      "Issuer's shares not listed",
      "Issuer's shares not known",
    ]);
  });

  it('removes only the tag it is given', () => {
    const tags = activeTags(filters);
    const remaining = tags.slice(0, 2).reduce(removeTag, filters);

    expect(remaining.industries).toEqual([]);
    expect(remaining.industryNotKnown).toBe(false);
    expect(remaining.taxTreatments).toHaveLength(3);
  });

  it('refuses a 21st industry and still removes a selected one', () => {
    const full = {
      ...emptyFilters(),
      industries: Array.from({ length: 20 }, (_, i) => `I${i}`),
    };

    expect(toggleValue(full, 'industries', 'I20')).toBe(full);
    expect(toggleValue(full, 'industries', 'I0').industries).toHaveLength(19);
  });
});
