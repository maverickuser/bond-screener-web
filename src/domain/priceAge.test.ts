// U-WEB-10 (decision 0012): the stale banner's sentence comes from the API's date, age and stale
// flag as sent; it is null unless `stale` is true, and nothing reads the clock. U-WEB-30: the How to
// buy card's price-age, matured and thin-trading lines follow the API's ages, dates and flags alone.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BondView } from './viewTypes';
import {
  daysAgoText,
  maturedLine,
  PRICE_STALE_WARNING,
  priceAgeLine,
  staleBannerText,
  thinTradingLine,
} from './priceAge';

afterEach(() => {
  vi.useRealTimers();
});

describe('U-WEB-10 staleBannerText', () => {
  it('fills decision 0010 sentence with the API date and age when stale is true', () => {
    expect(
      staleBannerText({ latestTradeDate: '2026-11-23', latestTradeAgeDays: 8, stale: true }),
    ).toBe('Prices as of 23 Nov 2026, the latest trade on record (8 days ago).');
    expect(
      staleBannerText({ latestTradeDate: '2026-10-12', latestTradeAgeDays: 1234, stale: true }),
    ).toBe('Prices as of 12 Oct 2026, the latest trade on record (1,234 days ago).');
  });

  it('uses the age as sent, never one counted from the date or the clock', () => {
    // Any clock: the sentence is the same, and the age is not checked against the date
    vi.useFakeTimers({ now: new Date('2030-01-01T00:00:00Z') });
    expect(
      staleBannerText({ latestTradeDate: '2026-11-27', latestTradeAgeDays: 8, stale: true }),
    ).toBe('Prices as of 27 Nov 2026, the latest trade on record (8 days ago).');
  });

  it('is null when stale is false, whatever the age, and for null values', () => {
    expect(
      staleBannerText({ latestTradeDate: '2026-11-23', latestTradeAgeDays: 7, stale: false }),
    ).toBeNull();
    expect(
      staleBannerText({ latestTradeDate: '2026-01-01', latestTradeAgeDays: 333, stale: false }),
    ).toBeNull();
    expect(
      staleBannerText({ latestTradeDate: null, latestTradeAgeDays: null, stale: null }),
    ).toBeNull();
    expect(
      staleBannerText({ latestTradeDate: '2026-11-23', latestTradeAgeDays: 8, stale: null }),
    ).toBeNull();
    expect(
      staleBannerText({ latestTradeDate: '2026-11-23', latestTradeAgeDays: null, stale: true }),
    ).toBeNull();
    expect(
      staleBannerText({ latestTradeDate: null, latestTradeAgeDays: 8, stale: true }),
    ).toBeNull();
  });
});

/** LAST_TRADE is a last trade whose date the price-age line names. */
const LAST_TRADE: BondView['lastTrade'] = {
  tradeDate: '2026-07-01',
  closePrice: 1000,
  faceValue: 1000,
  tradedVolume: 1,
};

describe('U-WEB-30 daysAgoText', () => {
  it('says "today", "1 day ago" and "N days ago" with en-IN grouping', () => {
    expect(daysAgoText(0)).toBe('today');
    expect(daysAgoText(1)).toBe('1 day ago');
    expect(daysAgoText(2)).toBe('2 days ago');
    expect(daysAgoText(150)).toBe('150 days ago');
    expect(daysAgoText(1234)).toBe('1,234 days ago');
  });
});

describe('U-WEB-30 priceAgeLine', () => {
  it('names the last trade date and the age as sent, not emphasised when priceStale is false', () => {
    expect(
      priceAgeLine({
        bond: { lastTrade: LAST_TRADE } as BondView,
        lastTradeAgeDays: 1,
        priceStale: false,
      }),
    ).toEqual({ text: 'Its last trade was on 1 Jul 2026 (1 day ago).', emphasised: false });
    expect(
      priceAgeLine({
        bond: { lastTrade: LAST_TRADE } as BondView,
        lastTradeAgeDays: 0,
        priceStale: false,
      }),
    ).toEqual({ text: 'Its last trade was on 1 Jul 2026 (today).', emphasised: false });
  });

  it('is emphasised and adds its warning exactly when priceStale is true', () => {
    // The age is not checked against the date: 3 days with priceStale true is shown as sent
    expect(
      priceAgeLine({
        bond: { lastTrade: LAST_TRADE } as BondView,
        lastTradeAgeDays: 3,
        priceStale: true,
      }),
    ).toEqual({
      text: `Its last trade was on 1 Jul 2026 (3 days ago). ${PRICE_STALE_WARNING}`,
      emphasised: true,
    });
    expect(PRICE_STALE_WARNING).toBe(
      'The price may have changed since, so check the current price with your broker before you order.',
    );
    expect(
      priceAgeLine({
        bond: { lastTrade: LAST_TRADE } as BondView,
        lastTradeAgeDays: 150,
        priceStale: null,
      }),
    ).toEqual({ text: 'Its last trade was on 1 Jul 2026 (150 days ago).', emphasised: false });
  });

  it('is shown without a close price, and is null without an age', () => {
    const bond = { lastTrade: { ...LAST_TRADE, closePrice: null } } as BondView;
    expect(priceAgeLine({ bond, lastTradeAgeDays: 8, priceStale: true })?.text).toContain(
      'Its last trade was on 1 Jul 2026 (8 days ago).',
    );
    expect(priceAgeLine({ bond, lastTradeAgeDays: null, priceStale: null })).toBeNull();
  });
});

describe('U-WEB-30 maturedLine', () => {
  it('says the bond matured on its redemption date when matured is true', () => {
    expect(maturedLine({ matured: true, redemptionDate: '2026-10-15' })).toBe(
      'This bond matured on 15 Oct 2026; it may no longer trade.',
    );
  });

  it('follows matured alone, whatever the redemption date', () => {
    // A past date without the flag gives no line, and the flag gives one with any date as sent
    expect(maturedLine({ matured: false, redemptionDate: '2001-01-01' })).toBeNull();
    expect(maturedLine({ matured: true, redemptionDate: '2099-01-01' })).toBe(
      'This bond matured on 1 Jan 2099; it may no longer trade.',
    );
  });
});

describe('U-WEB-30 thinTradingLine', () => {
  it("names BSE and the response's latestTradeDate when thinlyTraded is true", () => {
    expect(thinTradingLine({ latestTradeDate: '2026-11-27', thinlyTraded: true })).toBe(
      'No units traded on BSE in the 3 months up to 27 Nov 2026. You may find few sellers when you buy, and few buyers when you sell.',
    );
  });

  it('is null when thinlyTraded is false', () => {
    expect(thinTradingLine({ latestTradeDate: '2026-11-27', thinlyTraded: false })).toBeNull();
  });
});
