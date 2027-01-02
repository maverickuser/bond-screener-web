// U-WEB-69 and U-WEB-74 (decision 0045): the trading chart's text. Every value is shown as sent, a
// null leaves its part out or reads "–", and a hidden yield never shows a number.
import { describe, expect, it } from 'vitest';
import {
  chartPriceBasisText,
  chartTableHeads,
  chartTableRow,
  chartTiles,
  dayName,
  dayReadout,
  gapNote,
  gapPaths,
  segmentPath,
  sizeFilterText,
} from './tradingChart';
import type { ChartDayView, ChartTilesView } from './viewTypes';

/** DAY is a traded day with every value. */
const DAY: ChartDayView = {
  date: '2026-12-24',
  xPercent: 99.2,
  tooltipAlign: 'END',
  labelRow: 'TOP',
  phoneLabel: true,
  monthLabel: 'END',
  phoneMonthLabel: 'END',
  traded: true,
  units: 125000,
  barHeightPercent: 100,
  aboveCap: true,
  topRank: 1,
  outsideRange: null,
  closePrice: 1001.5,
  ytm: { percent: 7.6, reason: null },
  numberOfTrades: 12,
  turnover: 125187500,
};

/** QUIET is a day without a trade. */
const QUIET: ChartDayView = {
  ...DAY,
  traded: false,
  units: 0,
  closePrice: null,
  ytm: null,
  numberOfTrades: null,
  turnover: null,
};

/** HIDDEN is a traded day whose yield the service hides. */
const HIDDEN: ChartDayView = { ...DAY, ytm: { percent: null, reason: 'OUT_OF_RANGE' } };

/** TILES are a bond's tiles with both changes upwards. */
const TILES: ChartTilesView = {
  bondsTraded: { total: 1234567, typical: 950 },
  daysTraded: { traded: 40, marketDays: 63, lastTradedDay: '2026-12-24' },
  lastPrice: { value: 1001.5, date: '2026-12-24', changePercent: 1.25, since: '2026-09-25' },
  ytm: { percent: 7.6, reason: null, date: '2026-12-24', changeBps: 12, since: '2026-09-28' },
};

/** bondTiles returns the tiles of a traded window of a bond, with `changed` parts. */
function bondTiles(changed: Partial<ChartTilesView> = {}) {
  return chartTiles({ hasTrade: true, tiles: { ...TILES, ...changed } }, 'BOND');
}

describe('U-WEB-69 the tiles', () => {
  it('shows four tiles with changes upwards', () => {
    expect(bondTiles()).toEqual([
      {
        label: 'Last price',
        value: '₹1,001.50',
        lines: ['on 24 Dec 2026', '+1.25% since 25 Sep 2026'],
      },
      {
        label: 'Yield to maturity',
        value: '7.60%',
        lines: ['+0.12 percentage points since 28 Sep 2026'],
      },
      { label: 'Bonds traded', value: '12,34,567', lines: ['typical day 950'] },
      { label: 'Days traded', value: '40 of 63', lines: ['last trade 24 Dec 2026'] },
    ]);
  });

  it.each([
    ['down', -0.5, -7, '−0.5%', '−0.07 percentage points'],
    ['none', 0, 0, '0%', '0.00 percentage points'],
  ])('shows a change %s', (_name, changePercent, changeBps, price, bps) => {
    const [priceTile, ytmTile] = bondTiles({
      lastPrice: { value: 1001.5, date: '2026-12-24', changePercent, since: '2026-09-25' },
      ytm: { percent: 7.6, reason: null, date: '2026-12-24', changeBps, since: '2026-09-28' },
    });
    expect(priceTile?.lines[1]).toBe(`${price} since 25 Sep 2026`);
    expect(ytmTile?.lines).toEqual([`${bps} since 28 Sep 2026`]);
  });

  it('has no change line without a change or its first day', () => {
    const [priceTile, ytmTile] = bondTiles({
      lastPrice: { value: 1001.5, date: '2026-12-24', changePercent: 1.25, since: null },
      ytm: { percent: 7.6, reason: null, date: '2026-12-24', changeBps: null, since: '2026-09-28' },
    });
    expect(priceTile?.lines).toEqual(['on 24 Dec 2026']);
    expect(ytmTile?.lines).toEqual([]);
  });

  it('dates a price from before the last trade with its own date', () => {
    const tiles = bondTiles({
      lastPrice: { value: 998, date: '2026-12-18', changePercent: null, since: null },
    });
    expect(tiles[0]).toEqual({ label: 'Last price', value: '₹998.00', lines: ['on 18 Dec 2026'] });
    expect(tiles[3]?.lines).toEqual(['last trade 24 Dec 2026']);
  });

  it('says there is no price when no traded day has a close', () => {
    expect(bondTiles({ lastPrice: null })[0]).toEqual({
      label: 'Last price',
      value: 'No price on record',
      lines: [],
    });
  });

  it('shows a hidden latest yield as its short reason, with no number and no change', () => {
    const hidden = { percent: null, date: '2026-12-24', changeBps: 12, since: '2026-09-28' };
    expect(bondTiles({ ytm: { ...hidden, reason: 'OUT_OF_RANGE' } })[1]).toEqual({
      label: 'Yield to maturity',
      value: 'Not applicable',
      lines: ['Outside the range we show'],
    });
    expect(bondTiles({ ytm: { ...hidden, reason: null } })[1]?.lines).toEqual([]);
  });

  it('shows the days traded as sent, even more than the market days (U-WEB-32)', () => {
    const daysTraded = { traded: 70, marketDays: 63, lastTradedDay: '2026-12-24' };
    expect(bondTiles({ daysTraded }).at(-1)?.value).toBe('70 of 63');
  });

  it('leaves out a line whose value is null', () => {
    const tiles = bondTiles({
      bondsTraded: { total: 0, typical: null },
      daysTraded: { traded: 0, marketDays: 63, lastTradedDay: null },
    });
    expect(tiles.slice(2)).toEqual([
      { label: 'Bonds traded', value: '0', lines: [] },
      { label: 'Days traded', value: '0 of 63', lines: [] },
    ]);
  });

  it('has only the volume tiles for the issuer, without a trade, and no yield tile without a yield', () => {
    const volume = ['Bonds traded', 'Days traded'];
    const labels = (tiles: ReturnType<typeof chartTiles>) => tiles.map((tile) => tile.label);
    expect(labels(chartTiles({ hasTrade: true, tiles: TILES }, 'ISSUER'))).toEqual(volume);
    expect(labels(chartTiles({ hasTrade: false, tiles: TILES }, 'BOND'))).toEqual(volume);
    expect(labels(bondTiles({ ytm: null }))).toEqual(['Last price', ...volume]);
  });
});

describe('U-WEB-69 the price-basis line', () => {
  it('words the chart’s basis for a bond, and is absent for a clean or missing one', () => {
    expect(chartPriceBasisText({ priceBasis: 'DIRTY', priceBasisSource: 'SOURCE' }, 'BOND')).toBe(
      "BSE price includes interest earned since the last payment (checked against BSE's reported trades)",
    );
    expect(
      chartPriceBasisText({ priceBasis: 'ACCRETED', priceBasisSource: 'INFERRED' }, 'BOND'),
    ).toBe('BSE price includes interest built up since issue (cumulative bond)');
    expect(
      chartPriceBasisText({ priceBasis: 'CLEAN', priceBasisSource: 'DEFAULT' }, 'BOND'),
    ).toBeNull();
    expect(chartPriceBasisText({ priceBasis: null, priceBasisSource: null }, 'BOND')).toBeNull();
  });

  it('is absent for the issuer, whatever the basis', () => {
    expect(
      chartPriceBasisText({ priceBasis: 'DIRTY', priceBasisSource: 'SOURCE' }, 'ISSUER'),
    ).toBeNull();
  });
});

describe('U-WEB-74 a day’s readout and accessible name', () => {
  it('lists every value as sent, money in rupees', () => {
    expect(dayReadout(DAY)).toBe(
      '24 Dec 2026: 1,25,000 bonds traded, price ₹1,001.50, YTM 7.60%, 12 trades, turnover ₹12,51,87,500.00',
    );
  });

  it('uses the singular for one bond and one trade', () => {
    expect(dayReadout({ ...DAY, units: 1, numberOfTrades: 1, turnover: 1001.5 })).toBe(
      '24 Dec 2026: 1 bond traded, price ₹1,001.50, YTM 7.60%, 1 trade, turnover ₹1,001.50',
    );
  });

  it('leaves out a null value, never as 0', () => {
    expect(
      dayReadout({ ...DAY, closePrice: null, ytm: null, numberOfTrades: null, turnover: null }),
    ).toBe('24 Dec 2026: 1,25,000 bonds traded');
  });

  it('shows no number for a hidden yield, and "No trade" for a day without one', () => {
    expect(dayReadout(HIDDEN)).toContain(', YTM not applicable, ');
    expect(dayReadout(QUIET)).toBe('24 Dec 2026: No trade');
  });

  it('names a day outside the range only when the API says so', () => {
    expect(dayName({ ...DAY, outsideRange: true })).toBe(`${dayReadout(DAY)}, outside your range`);
    expect(dayName({ ...DAY, outsideRange: false })).toBe(dayReadout(DAY));
    expect(dayName(DAY)).toBe(dayReadout(DAY));
  });
});

describe('U-WEB-74 the table’s text', () => {
  it('has six columns for a bond and two for the issuer', () => {
    expect(chartTableHeads('BOND')).toEqual([
      'Date',
      'Bonds traded',
      'Price',
      'YTM',
      'Trades',
      'Turnover',
    ]);
    expect(chartTableHeads('ISSUER')).toEqual(['Date', 'Bonds traded']);
  });

  it('shows a full day, a day without a trade and a hidden yield', () => {
    expect(chartTableRow(DAY, 'BOND')).toEqual({
      date: '24 Dec 2026',
      cells: ['1,25,000', '₹1,001.50', '7.60%', '12', '₹12,51,87,500.00'],
    });
    expect(chartTableRow(QUIET, 'BOND').cells).toEqual(['0', '–', '–', '–', '–']);
    expect(chartTableRow(HIDDEN, 'BOND').cells[2]).toBe('Not applicable');
  });

  it('marks a day outside the range, for the issuer too', () => {
    expect(chartTableRow({ ...DAY, outsideRange: true }, 'ISSUER')).toEqual({
      date: '24 Dec 2026 (outside your range)',
      cells: ['1,25,000'],
    });
    expect(chartTableRow({ ...DAY, outsideRange: false }, 'BOND').date).toBe('24 Dec 2026');
  });
});

describe('U-WEB-74 the size-filter line', () => {
  const COUNT = { inRange: 12, tradedDays: 40 };
  const range = (min: number | null, max: number | null) => ({
    min,
    max,
    barsInRange: 1,
    barCount: 2,
  });

  it.each([
    [range(100, 5000), ' (100 to 5,000)'],
    [range(100, null), ' (at least 100)'],
    [range(null, 5000), ' (at most 5,000)'],
    [range(null, null), ''],
    [null, ''],
  ])('words the range %o', (given, words) => {
    expect(sizeFilterText(COUNT, given)).toBe(
      `12 of 40 traded days are within your range${words}; any others are outlined.`,
    );
  });

  it.each([
    [0, 40, '0 of 40 traded days are'],
    [1, 40, '1 of 40 traded days is'],
    [1, 1, '1 of 1 traded days is'],
    [40, 40, '40 of 40 traded days are'],
  ])(
    'agrees with %s of %s days, and stays true when no day is outlined',
    (inRange, tradedDays, words) => {
      expect(sizeFilterText({ inRange, tradedDays }, range(100, null))).toBe(
        `${words} within your range (at least 100); any others are outlined.`,
      );
    },
  );

  it('is absent without a size filter', () => {
    expect(sizeFilterText(null, null)).toBeNull();
  });
});

describe('U-WEB-74 a segment’s path', () => {
  const points = [
    { xPercent: 0.79, yPercent: 91.5 },
    { xPercent: 2.38, yPercent: 8 },
    { xPercent: 3.97, yPercent: 0 },
  ];

  it('joins the points of a line as sent', () => {
    expect(segmentPath({ dot: false, points })).toBe('M 0.79 91.5 L 2.38 8 L 3.97 0');
  });

  it('gives a dot a zero-length line, since a bare move draws nothing', () => {
    expect(segmentPath({ dot: true, points: points.slice(0, 1) })).toBe('M 0.79 91.5 h0');
  });

  it('draws a pane’s end marker as a dot', () => {
    const end = { xPercent: 99.24, yPercent: 41.18 };
    expect(segmentPath({ dot: true, points: [end] })).toBe('M 99.24 41.18 h0');
  });
});

describe('U-WEB-74: gaps in a line', () => {
  const at = (xPercent: number, yPercent: number) => ({ xPercent, yPercent });
  const run = { dot: false, points: [at(1, 2), at(3, 4)] };
  const lone = { dot: true, points: [at(50, 60)] };
  const pane = (segments: (typeof run)[]) => ({ ticks: [], segments, end: at(99, 9) });

  it('joins each segment’s last point to the next one’s first, as sent', () => {
    expect(gapPaths([run, lone, run])).toEqual(['M 3 4 L 50 60', 'M 50 60 L 1 2']);
    expect(gapPaths([run])).toEqual([]);
    expect(gapPaths([])).toEqual([]);
  });

  it('draws nothing to or from a segment without points', () => {
    expect(gapPaths([run, { dot: false, points: [] }, run])).toEqual([]);
  });

  it('explains the dashed line only when a line of the bond has a gap', () => {
    const note =
      'Dashed line: days with no price or yield, usually because the bond did not trade.';
    expect(gapNote({ price: pane([run, lone]), yield: null }, 'BOND')).toBe(note);
    expect(gapNote({ price: pane([run]), yield: pane([run, lone]) }, 'BOND')).toBe(note);
    expect(gapNote({ price: pane([run]), yield: pane([run]) }, 'BOND')).toBeNull();
    expect(gapNote({ price: null, yield: null }, 'BOND')).toBeNull();
    // Nothing is drawn to a segment without points, so there is nothing to explain
    const empty = { dot: false, points: [] };
    expect(gapNote({ price: pane([run, empty]), yield: null }, 'BOND')).toBeNull();
    expect(gapNote({ price: pane([run, lone]), yield: null }, 'ISSUER')).toBeNull();
  });
});
