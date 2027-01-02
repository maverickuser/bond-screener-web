// U-WEB-68 (decision 0045): the volumes shape check requires `chart`, accepts null and a whole
// trading chart, and refuses a chart with any property missing or of the wrong type.
import { describe, expect, it } from 'vitest';
import type { TradingChartView, VolumesView } from '../domain/viewTypes';
import { isVolumes } from './shape';

/** CHART is a chart with every object present: one traded day with a price and a yield. */
const CHART: TradingChartView = {
  hasTrade: true,
  slotPercent: 33.33,
  days: [
    {
      date: '2026-11-25',
      xPercent: 16.67,
      tooltipAlign: 'START',
      labelRow: 'TOP',
      phoneLabel: true,
      monthLabel: 'START',
      phoneMonthLabel: 'START',
      traded: true,
      units: 5,
      barHeightPercent: 100,
      aboveCap: false,
      topRank: 1,
      outsideRange: false,
      closePrice: 1001.5,
      ytm: { percent: 7.5, reason: null },
      numberOfTrades: 2,
      turnover: 5007.5,
    },
  ],
  tiles: {
    bondsTraded: { total: 5, typical: 5 },
    daysTraded: { traded: 1, marketDays: 3, lastTradedDay: '2026-11-25' },
    lastPrice: { value: 1001.5, date: '2026-11-25', changePercent: 0.1, since: '2026-11-24' },
    ytm: { percent: 7.5, reason: null, date: '2026-11-25', changeBps: -3, since: '2026-11-24' },
  },
  volume: { cap: 5, typical: { units: 5, heightPercent: 100 } },
  price: {
    ticks: [{ value: 1001.5, yPercent: 50 }],
    segments: [{ dot: true, points: [{ xPercent: 16.67, yPercent: 50 }] }],
    end: { xPercent: 16.67, yPercent: 50 },
  },
  yield: {
    ticks: [{ value: 7.5, yPercent: 50 }],
    segments: [{ dot: true, points: [{ xPercent: 16.67, yPercent: 50 }] }],
    end: { xPercent: 16.67, yPercent: 50 },
  },
  priceBasis: 'DIRTY',
  priceBasisSource: 'INFERRED',
  sizeFilter: { inRange: 1, tradedDays: 1 },
};

/** SERIES is a volume series without its chart, as the API answered before read OpenAPI 1.18.0. */
const SERIES: Omit<VolumesView, 'chart'> = {
  latestTradeDate: '2026-11-27',
  asOfDate: '2026-11-28',
  scope: 'BOND',
  period: '1W',
  bucket: 'DAY',
  firstDay: '2026-11-25',
  lastDay: '2026-11-27',
  bondCount: 1,
  totalUnits: 5,
  bars: [],
  band: null,
  range: null,
  statistics: {
    firstTradedDay: '2026-11-25',
    marketDays: 3,
    daysTraded: 1,
    longestNoTradeDays: 2,
    lastTradedDay: '2026-11-25',
  },
};

/**
 * NULLABLE are the chart's properties that may be null (HLD 4.3), by path; every other one may not.
 * A list index is written `0`.
 */
const NULLABLE = [
  'days.0.labelRow',
  'days.0.monthLabel',
  'days.0.phoneMonthLabel',
  'days.0.topRank',
  'days.0.outsideRange',
  'days.0.closePrice',
  'days.0.ytm',
  'days.0.ytm.percent',
  'days.0.ytm.reason',
  'days.0.numberOfTrades',
  'days.0.turnover',
  'tiles.bondsTraded.typical',
  'tiles.daysTraded.lastTradedDay',
  'tiles.lastPrice',
  'tiles.lastPrice.changePercent',
  'tiles.lastPrice.since',
  'tiles.ytm',
  'tiles.ytm.percent',
  'tiles.ytm.reason',
  'tiles.ytm.changeBps',
  'tiles.ytm.since',
  'volume.cap',
  'volume.typical',
  'price',
  'yield',
  'priceBasis',
  'priceBasisSource',
  'sizeFilter',
];

/** pathsOf lists the path of every property below `value`, list elements included. */
function pathsOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) => [
    `${prefix}${key}`,
    ...pathsOf(child, `${prefix}${key}.`),
  ]);
}

/** changed returns a copy of CHART after `change` is applied to the parent of the property at `path`. */
function changed(path: string, change: (parent: Record<string, unknown>, key: string) => void) {
  const copy: unknown = structuredClone(CHART);
  const keys = path.split('.');
  const last = keys.pop() ?? '';
  let parent = copy as Record<string, unknown>;
  for (const key of keys) {
    parent = parent[key] as Record<string, unknown>;
  }
  change(parent, last);
  return { ...SERIES, chart: copy };
}

const PATHS = pathsOf(CHART);
/** PROPERTIES are the paths of named properties: a list element can be absent, a property cannot. */
const PROPERTIES = PATHS.filter((path) => !path.endsWith('.0'));

describe('U-WEB-68: the volumes shape check and the trading chart', () => {
  it('accepts a whole chart and a null one, and refuses an answer without it', () => {
    expect(isVolumes({ ...SERIES, chart: CHART })).toBe(true);
    expect(isVolumes({ ...SERIES, chart: null })).toBe(true);
    expect(isVolumes(SERIES)).toBe(false);
  });

  it.each([[[]], ['chart'], [1], [true], [{}]])('refuses %j as a chart', (chart) => {
    expect(isVolumes({ ...SERIES, chart })).toBe(false);
  });

  it('accepts empty lists, as in a window without a market day', () => {
    expect(isVolumes({ ...SERIES, chart: { ...CHART, days: [] } })).toBe(true);
  });

  it.each(PROPERTIES)('refuses a chart without %s', (path) => {
    expect(isVolumes(changed(path, (parent, key) => Reflect.deleteProperty(parent, key)))).toBe(
      false,
    );
  });

  it.each(PATHS)('refuses a wrongly typed %s', (path) => {
    // An object without the expected properties is the wrong type for every property
    const wrong = { unexpected: true };
    expect(isVolumes(changed(path, (parent, key) => (parent[key] = wrong)))).toBe(false);
  });

  it.each(PATHS)('accepts null for %s only where the contract allows it', (path) => {
    const body = changed(path, (parent, key) => (parent[key] = null));
    expect(isVolumes(body)).toBe(NULLABLE.includes(path));
  });

  it('refuses a number sent as text and a text sent as a number', () => {
    expect(isVolumes(changed('days.0.units', (parent, key) => (parent[key] = '5')))).toBe(false);
    expect(isVolumes(changed('days.0.date', (parent, key) => (parent[key] = 20261125)))).toBe(
      false,
    );
    expect(isVolumes(changed('hasTrade', (parent, key) => (parent[key] = 'true')))).toBe(false);
  });
});
