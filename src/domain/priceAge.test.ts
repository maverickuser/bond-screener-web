// U-WEB-10 (decision 0012): the stale banner's sentence comes from the API's date, age and stale
// flag as sent; it is null unless `stale` is true, and nothing reads the clock.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { staleBannerText } from './priceAge';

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
