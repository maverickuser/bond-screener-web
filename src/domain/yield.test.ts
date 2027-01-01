// U-WEB-36 to U-WEB-38 (decision 0017): the yield text. Percents are shown as the API sent them,
// every reason has its text, and nothing is worked out from `value`.
import { describe, expect, it } from 'vitest';
import {
  PRICE_BASIS_SOURCES,
  YIELD_COMPOUNDINGS,
  YIELD_REASONS,
  type YieldReason,
} from './enums';
import type { BondDetailView, BondView, YieldFigureView } from './viewTypes';
import {
  compoundingLabel,
  figureText,
  priceBasisText,
  yieldDetailRows,
  yieldPercentText,
  reasonMarkName,
  yieldReasonText,
  ytmMark,
  YIELD_COMPOUNDING_LABELS,
  YIELD_REASON_TEXT,
  YIELD_SHORT_REASONS,
  yieldShortReason,
  ytmCellText,
  ytmKeyFigure,
} from './yield';

type YieldRecord = BondDetailView['yieldToMaturity'];

/** figure builds a figure as the API sends it. */
function figure(percent: number | null, reason: YieldFigureView['reason'] = null): YieldFigureView {
  return { value: percent === null ? null : percent / 100, percent, reason };
}

const AVAILABLE: YieldRecord = {
  status: 'AVAILABLE',
  reason: null,
  priceDate: '2026-11-27',
  priceAgeDays: 1,
  settlementDate: '2026-11-30',
  cleanPrice: 1000,
  accruedInterest: 12.5,
  dirtyPrice: 1012.5,
  vwapPrice: 1001.25,
  streetYieldCompounding: 'QUARTERLY',
  priceBasis: 'CLEAN',
  priceBasisSource: 'SOURCE',
  xirr: figure(7.69),
  streetYield: figure(7.51),
  vwapYield: figure(7.62),
  calculationVersion: 1,
  computedAt: '2026-12-21T06:00:00Z',
};

const UNAVAILABLE: YieldRecord = {
  ...AVAILABLE,
  status: 'UNAVAILABLE',
  reason: 'OUT_OF_RANGE',
  settlementDate: null,
  accruedInterest: null,
  dirtyPrice: null,
  streetYieldCompounding: null,
  xirr: figure(null, 'OUT_OF_RANGE'),
  streetYield: figure(null, 'OUT_OF_RANGE'),
  vwapYield: figure(null, 'OUT_OF_RANGE'),
};

/** WORDED are the reasons the site has words for. */
const WORDED = [...YIELD_REASONS].sort();

/** SENTENCE stands for the API's `noYieldReason`. */
const SENTENCE = 'Why the service says there is no yield.';

/** detail returns the parts of the details response the yield text reads. */
function detail(
  yieldToMaturity: YieldRecord,
  priceStale: boolean | null = false,
  noYieldReason: string | null = SENTENCE,
): Parameters<typeof ytmKeyFigure>[0] {
  return { yieldToMaturity, priceStale, bond: { noYieldReason } };
}

describe('U-WEB-36 yield text', () => {
  it('shows the percent as sent with exactly two fraction digits', () => {
    expect(yieldPercentText({ percent: 7.7 })).toBe('7.70%');
    expect(yieldPercentText({ percent: 7.69 })).toBe('7.69%');
    expect(yieldPercentText({ percent: -0.5 })).toBe('\u22120.50%');
    expect(yieldPercentText({ percent: 0 })).toBe('0.00%');
    expect(yieldPercentText({ percent: 12 })).toBe('12.00%');
    expect(yieldPercentText({ percent: null })).toBeNull();
  });

  it('has a text for every reason of the API, and none for another value', () => {
    expect(Object.keys(YIELD_REASON_TEXT).sort()).toEqual(WORDED);
    for (const reason of YIELD_REASONS) {
      expect(yieldReasonText(reason), reason).toBe(YIELD_REASON_TEXT[reason]);
      expect(YIELD_REASON_TEXT[reason].length, reason).toBeGreaterThan(20);
    }
    expect(yieldReasonText('MATURED')).toBe('The bond has matured, so it has no yield.');
    expect(yieldReasonText('SOMETHING_NEW')).toBeNull();
    expect(yieldReasonText('toString')).toBeNull();
  });

  it('labels every street yield compounding, yearly never "Pays at maturity"', () => {
    expect(Object.keys(YIELD_COMPOUNDING_LABELS).sort()).toEqual([...YIELD_COMPOUNDINGS].sort());
    expect(YIELD_COMPOUNDING_LABELS).toEqual({
      MONTHLY: 'monthly',
      QUARTERLY: 'quarterly',
      HALF_YEARLY: 'half-yearly',
      YEARLY: 'yearly',
    });
    expect(compoundingLabel('YEARLY')).toBe('yearly');
    expect(compoundingLabel(null)).toBeNull();
  });

  it('gives a cell the percent or "Not applicable", never "0.00%" for a reason', () => {
    const row = (ytm: YieldFigureView): Pick<BondView, 'ytm'> => ({ ytm });
    expect(ytmCellText(row(figure(7.69)))).toBe('7.69%');
    expect(ytmCellText(row(figure(0)))).toBe('0.00%');
    expect(ytmCellText(row(figure(null, 'NOT_YET_COMPUTED')))).toBe('Not applicable');
    expect(ytmCellText(row(figure(null, 'OUT_OF_RANGE')))).toBe('Not applicable');
    expect(ytmCellText(row(figure(null)))).toBe('Not on record');
  });

  it('shows a figure without percent or reason as not on record', () => {
    expect(figureText(figure(null))).toBe('Not on record');
  });
});

describe('U-WEB-49 too close to maturity (decision 0020)', () => {
  const reason = 'TOO_CLOSE_TO_MATURITY';
  // A value sent with the reason must still never show
  const withValue: YieldFigureView = { value: 0.31, percent: null, reason };

  it('has the fixed text of LLD 4.2, with no day count', () => {
    expect(yieldReasonText(reason)).toBe(
      'This bond matures within about 3 months of this price, so even a tiny price difference swings the yearly yield widely; no yield is shown.',
    );
    expect(yieldReasonText(reason)).not.toMatch(/91|day/);
  });

  it('shows "Not applicable" in the cell and key figure, never a percent', () => {
    expect(ytmCellText({ ytm: withValue })).toBe('Not applicable');
    const key = ytmKeyFigure(detail({ ...UNAVAILABLE, reason, xirr: withValue }));
    expect(key).toMatchObject({ main: 'Not applicable', mark: { text: SENTENCE } });
  });

  it('shows each figure’s own text in the details rows', () => {
    const rows = yieldDetailRows(
      detail({ ...AVAILABLE, streetYield: withValue, vwapYield: figure(null, 'NO_PRICE') }),
    );
    expect(rows.slice(0, 2).map((row) => row.value)).toEqual([
      yieldReasonText(reason),
      yieldReasonText('NO_PRICE'),
    ]);
  });
});

describe('U-WEB-60 the few words under "Not applicable" (decision 0041)', () => {
  it('has words for every reason code, short enough for a cell', () => {
    expect(Object.keys(YIELD_SHORT_REASONS).sort()).toEqual(WORDED);
    for (const reason of YIELD_REASONS) {
      expect(yieldShortReason(reason)).toBe(YIELD_SHORT_REASONS[reason]);
      expect(YIELD_SHORT_REASONS[reason].split(' ').length).toBeLessThanOrEqual(6);
    }
  });

  it('has none without a reason, or for a code this build does not know', () => {
    expect(yieldShortReason(null)).toBeNull();
    expect(yieldShortReason('SOMETHING_NEW' as never)).toBeNull();
  });
});

describe('U-WEB-61 price basis unknown (decision 0042)', () => {
  const reason: YieldReason = 'PRICE_BASIS_UNKNOWN';
  const none = figure(null, reason);
  const long =
    'We cannot tell whether this price includes the interest built up since the last payment, so no yield is shown.';

  it('words the reason in the cell, the key figure and the details rows', () => {
    expect(ytmCellText({ ytm: none })).toBe('Not applicable');
    expect(yieldShortReason(reason)).toBe('Price may include interest');
    expect(ytmMark({ ytm: none, noYieldReason: SENTENCE })?.text).toBe(SENTENCE);
    expect(ytmKeyFigure(detail({ ...UNAVAILABLE, reason, xirr: none }))).toMatchObject({
      main: 'Not applicable',
      shortReason: 'Price may include interest',
      mark: { text: SENTENCE },
    });
    const rows = yieldDetailRows(detail({ ...AVAILABLE, streetYield: none }));
    expect(rows[0]?.value).toBe(long);
  });
});

describe('U-WEB-37 YTM key figure and details rows', () => {
  it('shows the percent with the price date when the yield is available', () => {
    expect(ytmKeyFigure(detail(AVAILABLE))).toEqual({
      main: '7.69%',
      mark: null,
      shortReason: null,
      sub: 'Price of 27 Nov 2026',
      emphasised: false,
    });
  });

  it('names the yield’s own age, emphasised, when the details say the price is stale', () => {
    const stale = { ...AVAILABLE, priceAgeDays: 150, priceDate: '2026-07-01' };
    expect(ytmKeyFigure(detail(stale, true))).toMatchObject({
      sub: 'Price of 1 Jul 2026, 150 days ago',
      emphasised: true,
    });
    expect(ytmKeyFigure(detail({ ...stale, priceAgeDays: 0 }, true)).sub).toBe(
      'Price of 1 Jul 2026, today',
    );
    expect(ytmKeyFigure(detail({ ...stale, priceAgeDays: 1 }, true)).sub).toBe(
      'Price of 1 Jul 2026, 1 day ago',
    );
    expect(ytmKeyFigure(detail(stale, false)).emphasised).toBe(false);
    expect(ytmKeyFigure(detail(stale, null)).sub).toBe('Price of 1 Jul 2026');
  });

  it('reads the age from the yield, not from the last trade; a stale price without one is "(old)"', () => {
    const noAge = { ...AVAILABLE, priceAgeDays: null };
    expect(ytmKeyFigure(detail(noAge, true))).toMatchObject({
      sub: 'Price of 27 Nov 2026 (old)',
      emphasised: true,
    });
    expect(ytmKeyFigure(detail(noAge, false))).toMatchObject({
      sub: 'Price of 27 Nov 2026',
      emphasised: false,
    });
    expect(ytmKeyFigure(detail({ ...AVAILABLE, priceDate: null }, true))).toMatchObject({
      sub: null,
      emphasised: false,
    });
  });

  it('shows "Not applicable" with the API’s sentence and no number, whatever the reason', () => {
    for (const reason of YIELD_REASONS) {
      expect(ytmKeyFigure(detail({ ...UNAVAILABLE, reason })), reason).toEqual({
        main: 'Not applicable',
        sub: null,
        emphasised: false,
        shortReason: YIELD_SHORT_REASONS[reason],
        mark: { title: 'Not applicable', text: SENTENCE },
      });
    }
  });

  it('falls back to the figure’s own reason, and else to not on record, when unavailable', () => {
    expect(
      ytmKeyFigure(detail({ ...UNAVAILABLE, reason: null, xirr: figure(null, 'MATURED') })).main,
    ).toBe('Not applicable');
    expect(
      ytmKeyFigure(detail({ ...UNAVAILABLE, reason: null, xirr: figure(null) })),
    ).toMatchObject({ main: 'Not on record', mark: null });
  });

  it('lists the five rows with the compounding named, in order', () => {
    expect(yieldDetailRows(detail(AVAILABLE))).toEqual([
      { label: 'Street yield (quarterly compounding)', value: '7.51%' },
      { label: "Yield on the day's average price", value: '7.62%' },
      { label: 'Settlement date', value: '30 Nov 2026' },
      { label: 'Accrued interest', value: '₹12.50' },
      { label: 'Price with accrued interest', value: '₹1,012.50' },
    ]);
  });

  it('names a plain street yield without a compounding, and shows its own reason', () => {
    const rows = yieldDetailRows(
      detail({
        ...AVAILABLE,
        streetYieldCompounding: null,
        streetYield: figure(null, 'IRREGULAR_SCHEDULE'),
      }),
    );
    expect(rows[0]).toEqual({
      label: 'Street yield',
      value: 'The payments are not at a regular interval, so there is no street yield.',
    });
    expect(rows[1]?.value).toBe('7.62%');
  });

  it('shows a negative accrued interest as sent', () => {
    expect(yieldDetailRows(detail({ ...AVAILABLE, accruedInterest: -3.25 }))[3]?.value).toBe(
      '₹-3.25',
    );
  });

  it('shows "Not applicable" in the rows without a reason of their own, and for the headline’s', () => {
    const rows = yieldDetailRows(detail(UNAVAILABLE));
    expect(rows.map((row) => row.value)).toEqual(Array(5).fill('Not applicable'));
  });

  it('shows "Not on record" in those rows when the yield is available or has no reason', () => {
    const rows = yieldDetailRows(
      detail({ ...AVAILABLE, settlementDate: null, accruedInterest: null, dirtyPrice: null }),
    );
    expect(rows.slice(2).map((row) => row.value)).toEqual(Array(3).fill('Not on record'));
  });

  it('shows the vwap yield’s own reason, and never a number for a reason', () => {
    const rows = yieldDetailRows(detail({ ...AVAILABLE, vwapYield: figure(null, 'NO_PRICE') }));
    expect(rows[1]).toEqual({
      label: "Yield on the day's average price",
      value: yieldReasonText('NO_PRICE'),
    });
  });
});

describe('U-WEB-38 thin client for yields', () => {
  it('shows the percent as sent even when it disagrees with value', () => {
    const odd: YieldFigureView = { value: 0.5, percent: 7.69, reason: null };
    expect(yieldPercentText(odd)).toBe('7.69%');
    expect(ytmCellText({ ytm: odd })).toBe('7.69%');
    expect(ytmKeyFigure(detail({ ...AVAILABLE, xirr: odd })).main).toBe('7.69%');
  });

  it('shows a price with accrued interest as sent, even when it is not clean plus accrued', () => {
    const rows = yieldDetailRows(
      detail({ ...AVAILABLE, cleanPrice: 1000, accruedInterest: 12.5, dirtyPrice: 999 }),
    );
    expect(rows[3]?.value).toBe('₹12.50');
    expect(rows[4]?.value).toBe('₹999.00');
  });

  it('chooses by status first when status disagrees with the figure’s reason', () => {
    const availableWithReason = { ...AVAILABLE, xirr: figure(null, 'MATURED') };
    expect(ytmKeyFigure(detail(availableWithReason)).main).toBe('Not applicable');
    const unavailableWithPercent = { ...UNAVAILABLE, xirr: figure(7.69) };
    expect(ytmKeyFigure(detail(unavailableWithPercent)).main).toBe('Not applicable');
  });
});

describe('U-WEB-54 Not applicable', () => {
  it('names a mark after its bond', () => {
    expect(reasonMarkName('Not applicable', { issuerName: 'Acme', isin: 'X' })).toBe(
      'Not applicable: Acme, X',
    );
    expect(reasonMarkName('Not applicable', { issuerName: null, isin: 'X' })).toBe(
      'Not applicable: X',
    );
  });
});

describe('U-WEB-55 the reason behind "Not applicable"', () => {
  const none = (reason: YieldFigureView['reason']) => figure(null, reason);

  it('marks every reason with the API’s sentence, unchanged', () => {
    for (const reason of YIELD_REASONS) {
      expect(ytmMark({ ytm: none(reason), noYieldReason: SENTENCE }), reason).toEqual({
        title: 'Not applicable',
        text: SENTENCE,
      });
    }
  });

  it('has no mark for a shown yield, a missing reason or no sentence', () => {
    expect(ytmMark({ ytm: figure(7.69), noYieldReason: SENTENCE })).toBeNull();
    expect(ytmMark({ ytm: none(null), noYieldReason: SENTENCE })).toBeNull();
    expect(ytmMark({ ytm: none('NO_PRICE'), noYieldReason: null })).toBeNull();
    expect(ytmKeyFigure(detail(AVAILABLE)).mark).toBeNull();
  });

  it('marks an available record that sent no percent', () => {
    const key = ytmKeyFigure(detail({ ...AVAILABLE, xirr: none('CALCULATION_ERROR') }));
    expect(key).toMatchObject({ main: 'Not applicable', mark: { text: SENTENCE } });
  });
});

describe('U-WEB-47 the price basis line', () => {
  const INCLUDES = 'BSE price includes interest earned since the last payment';
  const ACCRETED = 'BSE price includes interest built up since issue (cumulative bond)';

  it('says how a price with interest was decided', () => {
    expect(priceBasisText('DIRTY', 'SOURCE')).toBe(
      `${INCLUDES} (checked against BSE's reported trades)`,
    );
    expect(priceBasisText('DIRTY', 'INFERRED')).toBe(
      `${INCLUDES} (worked out from its price history)`,
    );
  });

  it('leaves out how it was decided for a pair the API never sends', () => {
    expect(priceBasisText('DIRTY', 'DEFAULT')).toBe(INCLUDES);
    expect(priceBasisText('DIRTY', null)).toBe(INCLUDES);
  });

  it.each([...PRICE_BASIS_SOURCES, null])('ignores the source %s for other bases', (source) => {
    expect(priceBasisText('ACCRETED', source)).toBe(ACCRETED);
    expect(priceBasisText('CLEAN', source)).toBeNull();
    expect(priceBasisText(null, source)).toBeNull();
  });
});
