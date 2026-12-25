// U-WEB-36 to U-WEB-38 (decision 0017): the yield text. Percents are shown as the API sent them,
// every reason has its short and long text, and nothing is worked out from `value`.
import { describe, expect, it } from 'vitest';
import { YIELD_COMPOUNDINGS, YIELD_REASONS } from './enums';
import type { BondDetailView, BondView, YieldFigureView } from './viewTypes';
import {
  compoundingLabel,
  figureText,
  yieldDetailRows,
  yieldPercentText,
  reasonMarkName,
  yieldReasonLong,
  yieldReasonMark,
  yieldReasonShort,
  YIELD_COMPOUNDING_LABELS,
  YIELD_REASON_TEXT,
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

/** detail returns the parts of the details response the yield text reads. */
function detail(
  yieldToMaturity: YieldRecord,
  priceStale: boolean | null = false,
): Pick<BondDetailView, 'yieldToMaturity' | 'priceStale'> {
  return { yieldToMaturity, priceStale };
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

  it('gives every reason, CALCULATION_ERROR included, a short and a long text', () => {
    expect(Object.keys(YIELD_REASON_TEXT).sort()).toEqual([...YIELD_REASONS].sort());
    for (const reason of YIELD_REASONS) {
      expect(yieldReasonShort(reason), reason).toBe(YIELD_REASON_TEXT[reason].short);
      expect(yieldReasonLong(reason), reason).toBe(YIELD_REASON_TEXT[reason].long);
      expect(YIELD_REASON_TEXT[reason].short.length, reason).toBeGreaterThan(3);
      expect(YIELD_REASON_TEXT[reason].long.length, reason).toBeGreaterThan(20);
    }
  });

  it('uses the fixed texts of LLD 4.2', () => {
    expect(yieldReasonShort('OUT_OF_RANGE')).toBe('Unusual price');
    expect(yieldReasonShort('MISSING_FUTURE_AMOUNTS')).toBe('Not yet published');
    expect(yieldReasonShort('CALCULATION_ERROR')).toBe('Not available');
    expect(yieldReasonLong('MATURED')).toBe('The bond has matured, so it has no yield.');
    expect(yieldReasonLong('NOT_YET_COMPUTED')).toBe('This yield has not been worked out yet.');
  });

  it('gives an unknown reason no text', () => {
    expect(yieldReasonShort('SOMETHING_NEW')).toBeNull();
    expect(yieldReasonLong('SOMETHING_NEW')).toBeNull();
    expect(yieldReasonShort('toString')).toBeNull();
  });

  it('keeps every short text apart from the figure-looking ones and plain', () => {
    for (const reason of YIELD_REASONS) {
      expect(YIELD_REASON_TEXT[reason].short, reason).not.toMatch(/[0-9%]/);
    }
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

  it('gives a cell the percent or the short reason, never "0.00%" for a reason', () => {
    const row = (ytm: YieldFigureView): Pick<BondView, 'ytm'> => ({ ytm });
    expect(ytmCellText(row(figure(7.69)))).toBe('7.69%');
    expect(ytmCellText(row(figure(0)))).toBe('0.00%');
    expect(ytmCellText(row(figure(null, 'NOT_YET_COMPUTED')))).toBe('Not yet worked out');
    expect(ytmCellText(row(figure(null, 'OUT_OF_RANGE')))).toBe('Unusual price');
    expect(ytmCellText(row(figure(null)))).toBe('Not on record');
  });

  it('shows a figure without percent or reason as not on record', () => {
    expect(figureText(figure(null))).toEqual({ main: 'Not on record', long: null });
  });
});

describe('U-WEB-49 too close to maturity (decision 0020)', () => {
  const reason = 'TOO_CLOSE_TO_MATURITY';
  // A value sent with the reason must still never show
  const withValue: YieldFigureView = { value: 0.31, percent: null, reason };

  it('has the fixed texts of LLD 4.2, with no day count', () => {
    expect(yieldReasonShort(reason)).toBe('Too close to maturity');
    expect(yieldReasonLong(reason)).toBe(
      'This bond matures within about 3 months of this price, so even a tiny price difference swings the yearly yield widely; no yield is shown.',
    );
    for (const text of [yieldReasonShort(reason), yieldReasonLong(reason)]) {
      expect(text).not.toMatch(/91|day/);
    }
  });

  it('shows the short text in the cell and key figure, never a percent', () => {
    expect(ytmCellText({ ytm: withValue })).toBe('Too close to maturity');
    const key = ytmKeyFigure(detail({ ...UNAVAILABLE, reason, xirr: withValue }));
    expect(key).toMatchObject({
      main: 'Too close to maturity',
      explanation: yieldReasonLong(reason),
    });
  });

  it('shows each figure’s own text in the details rows', () => {
    const rows = yieldDetailRows(
      detail({ ...AVAILABLE, streetYield: withValue, vwapYield: figure(null, 'NO_PRICE') }),
    );
    expect(rows.slice(0, 2).map((row) => [row.value, row.sub])).toEqual([
      ['Too close to maturity', yieldReasonLong(reason)],
      ['No price', yieldReasonLong('NO_PRICE')],
    ]);
  });
});

describe('U-WEB-37 YTM key figure and details rows', () => {
  it('shows the percent with the price date when the yield is available', () => {
    expect(ytmKeyFigure(detail(AVAILABLE))).toEqual({
      main: '7.69%',
      mark: null,
      sub: 'Price of 27 Nov 2026',
      emphasised: false,
      explanation: null,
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

  it('shows the short reason, with no number and the long reason for the popover, when unavailable', () => {
    expect(ytmKeyFigure(detail(UNAVAILABLE))).toEqual({
      main: 'Unusual price',
      mark: null,
      sub: null,
      emphasised: false,
      explanation: yieldReasonLong('OUT_OF_RANGE'),
    });
    for (const reason of YIELD_REASONS) {
      const key = ytmKeyFigure(detail({ ...UNAVAILABLE, reason }));
      expect(key.main, reason).toBe(YIELD_REASON_TEXT[reason].short);
      // A marked reason's long text is in its mark, and the popover keeps the topic's (decision 0022)
      const { long } = YIELD_REASON_TEXT[reason];
      expect(key.mark?.text ?? key.explanation, reason).toBe(long);
      expect(key.main, reason).not.toMatch(/[0-9]/);
    }
  });

  it('falls back to the figure’s own reason, and else to not on record, when unavailable', () => {
    expect(
      ytmKeyFigure(detail({ ...UNAVAILABLE, reason: null, xirr: figure(null, 'MATURED') })).main,
    ).toBe('Matured');
    expect(
      ytmKeyFigure(detail({ ...UNAVAILABLE, reason: null, xirr: figure(null) })),
    ).toMatchObject({ main: 'Not on record', explanation: null });
  });

  it('lists the five rows with the compounding named, in order', () => {
    expect(yieldDetailRows(detail(AVAILABLE))).toEqual([
      { label: 'Street yield (quarterly compounding)', value: '7.51%', sub: null },
      { label: "Yield on the day's average price", value: '7.62%', sub: null },
      { label: 'Settlement date', value: '30 Nov 2026', sub: null },
      { label: 'Accrued interest', value: '₹12.5', sub: null },
      { label: 'Price with accrued interest', value: '₹1,012.5', sub: null },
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
      value: 'Irregular payments',
      sub: 'The payments are not at a regular interval, so there is no street yield.',
    });
    expect(rows[1]?.value).toBe('7.62%');
  });

  it('shows a negative accrued interest as sent', () => {
    expect(yieldDetailRows(detail({ ...AVAILABLE, accruedInterest: -3.25 }))[3]?.value).toBe(
      '₹-3.25',
    );
  });

  it('shows the record’s reason in a row without a reason of its own, when unavailable', () => {
    const rows = yieldDetailRows(detail(UNAVAILABLE));
    for (const row of rows.slice(2)) {
      expect(row.value, row.label).toBe('Unusual price');
      expect(row.sub, row.label).toBe(yieldReasonLong('OUT_OF_RANGE'));
    }
    expect(rows[0]).toMatchObject({ value: 'Unusual price' });
  });

  it('shows "Not on record" in those rows when the yield is available or has no reason', () => {
    const rows = yieldDetailRows(
      detail({ ...AVAILABLE, settlementDate: null, accruedInterest: null, dirtyPrice: null }),
    );
    expect(rows.slice(2).map((row) => [row.value, row.sub])).toEqual([
      ['Not on record', null],
      ['Not on record', null],
      ['Not on record', null],
    ]);
    const noReason = yieldDetailRows(detail({ ...UNAVAILABLE, reason: null }));
    expect(noReason[2]).toMatchObject({ value: 'Not on record', sub: null });
  });

  it('shows the vwap yield’s own reason, and never a number for a reason', () => {
    const rows = yieldDetailRows(detail({ ...AVAILABLE, vwapYield: figure(null, 'NO_PRICE') }));
    expect(rows[1]).toEqual({
      label: "Yield on the day's average price",
      value: 'No price',
      sub: yieldReasonLong('NO_PRICE'),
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
    expect(rows[3]?.value).toBe('₹12.5');
    expect(rows[4]?.value).toBe('₹999');
  });

  it('chooses by status first when status disagrees with the figure’s reason', () => {
    const availableWithReason = { ...AVAILABLE, xirr: figure(null, 'MATURED') };
    expect(ytmKeyFigure(detail(availableWithReason)).main).toBe('Matured');
    const unavailableWithPercent = { ...UNAVAILABLE, xirr: figure(7.69) };
    expect(ytmKeyFigure(detail(unavailableWithPercent)).main).toBe('Unusual price');
  });
});

describe('U-WEB-54 Not applicable', () => {
  const text =
    "NSDL lists no upcoming payment schedule for this bond, so a yield can't be worked out.";

  it('marks only NO_CASH_FLOWS, with its short text as the title', () => {
    expect(yieldReasonShort('NO_CASH_FLOWS')).toBe('Not applicable');
    expect(yieldReasonLong('NO_CASH_FLOWS')).toBe(text);
    expect(YIELD_REASONS.filter((reason) => yieldReasonMark(reason) !== null)).toEqual([
      'NO_CASH_FLOWS',
    ]);
    expect(yieldReasonMark('NO_CASH_FLOWS')).toEqual({ title: 'Not applicable', text });
    expect(yieldReasonMark(null)).toBeNull();
    expect(yieldReasonMark('SOMETHING_NEW')).toBeNull();
  });

  it('names a mark after its bond', () => {
    expect(reasonMarkName('Not applicable', { issuerName: 'Acme', isin: 'X' })).toBe(
      'Not applicable: Acme, X',
    );
    expect(reasonMarkName('Not applicable', { issuerName: null, isin: 'X' })).toBe(
      'Not applicable: X',
    );
  });
});
