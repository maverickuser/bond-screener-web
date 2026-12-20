// U-WEB-31 (decision 0012): the liquidity statistics sentences for BOND and ISSUER with the API's
// first traded day, counts and last trade day as sent, "market day" in the singular for 1, the two
// "not traded" sentences without a first traded day, and no text without bars.
import { describe, expect, it } from 'vitest';
import { liquidityText } from './liquidity';
import type { LiquidityStatisticsView, VolumesView } from './viewTypes';

/** BARS is one bar, so the series has something to describe. */
const BARS: VolumesView['bars'] = [
  { firstDay: '2026-11-27', lastDay: '2026-11-27', units: 5, heightPercent: 100, inRange: null },
];

/** STATS are statistics with a first traded day. */
const STATS: LiquidityStatisticsView = {
  firstTradedDay: '2026-08-31',
  marketDays: 1065,
  daysTraded: 37,
  longestNoTradeDays: 4,
  lastTradedDay: '2026-11-26',
};

/** NOTHING_TRADED are the statistics of a window with no trade. */
const NOTHING_TRADED: LiquidityStatisticsView = {
  firstTradedDay: null,
  marketDays: 65,
  daysTraded: 0,
  longestNoTradeDays: 65,
  lastTradedDay: null,
};

describe('U-WEB-31 liquidityText', () => {
  it('describes the bond from its first trade in the window, with the counts as sent', () => {
    expect(liquidityText({ scope: 'BOND', bars: BARS, statistics: STATS })).toBe(
      'Since its first trade in this window on 31 Aug 2026, traded on 37 of 1,065 BSE market days. Longest stretch without a trade: 4 market days. Last trade: 26 Nov 2026.',
    );
  });

  it('describes the issuer from the first trade of any of its bonds', () => {
    expect(liquidityText({ scope: 'ISSUER', bars: BARS, statistics: STATS })).toBe(
      "Since the first trade of any of the issuer's bonds in this window on 31 Aug 2026, one or more of them traded on 37 of 1,065 BSE market days. Longest stretch without a trade: 4 market days. Last trade: 26 Nov 2026.",
    );
  });

  it('says "market day" in the singular for 1', () => {
    const one = { ...STATS, marketDays: 1, daysTraded: 1, longestNoTradeDays: 1 };
    expect(liquidityText({ scope: 'BOND', bars: BARS, statistics: one })).toBe(
      'Since its first trade in this window on 31 Aug 2026, traded on 1 of 1 BSE market day. Longest stretch without a trade: 1 market day. Last trade: 26 Nov 2026.',
    );
    expect(
      liquidityText({
        scope: 'BOND',
        bars: BARS,
        statistics: { ...NOTHING_TRADED, marketDays: 1 },
      }),
    ).toBe('Not traded on any of the 1 BSE market day in this window.');
  });

  it('gives both "not traded" sentences when firstTradedDay is null', () => {
    expect(liquidityText({ scope: 'BOND', bars: BARS, statistics: NOTHING_TRADED })).toBe(
      'Not traded on any of the 65 BSE market days in this window.',
    );
    expect(liquidityText({ scope: 'ISSUER', bars: BARS, statistics: NOTHING_TRADED })).toBe(
      "None of the issuer's bonds traded on any of the 65 BSE market days in this window.",
    );
  });

  it('is null when the series has no bar', () => {
    expect(liquidityText({ scope: 'BOND', bars: [], statistics: STATS })).toBeNull();
    expect(liquidityText({ scope: 'ISSUER', bars: [], statistics: NOTHING_TRADED })).toBeNull();
  });
});
