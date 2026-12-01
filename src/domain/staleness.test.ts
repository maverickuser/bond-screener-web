// U-WEB-10: the stale rule counts days to today in Asia/Kolkata; more than 7 days old is stale, 7 is
// not, also across the IST midnight boundary; a null or malformed date is never stale (AC-14).
import { describe, expect, it } from 'vitest';
import { STALE_AFTER_DAYS, staleness } from './staleness';

/** IST_MIDNIGHT_DEC_1 is 1 Dec 2026 00:00 in Asia/Kolkata, still 30 Nov in UTC. */
const IST_MIDNIGHT_DEC_1 = new Date('2026-11-30T18:30:00Z');

describe('U-WEB-10 staleness', () => {
  it('is stale at 8 days old and returns the age, and not at 7 days', () => {
    const now = new Date('2026-12-01T06:00:00Z');

    expect(STALE_AFTER_DAYS).toBe(7);
    expect(staleness('2026-11-23', now)).toBe(8);
    expect(staleness('2026-11-24', now)).toBeNull();
    expect(staleness('2026-12-01', now)).toBeNull();
  });

  it('counts today in Asia/Kolkata, not UTC, across the IST midnight boundary', () => {
    const lastIstSecondOfNov30 = new Date(IST_MIDNIGHT_DEC_1.getTime() - 1000);

    expect(staleness('2026-11-23', lastIstSecondOfNov30)).toBeNull();
    expect(staleness('2026-11-23', IST_MIDNIGHT_DEC_1)).toBe(8);
  });

  it('counts calendar days across months and years', () => {
    expect(staleness('2026-12-25', new Date('2027-01-03T12:00:00+05:30'))).toBe(9);
    expect(staleness('2028-02-22', new Date('2028-03-01T12:00:00+05:30'))).toBe(8);
    expect(staleness('2026-01-01', new Date('2026-11-30T12:00:00+05:30'))).toBe(333);
  });

  it('shows nothing for a null, malformed or future date', () => {
    const now = new Date('2026-12-01T06:00:00Z');

    expect(staleness(null, now)).toBeNull();
    expect(staleness('2026-02-30', now)).toBeNull();
    expect(staleness('23 Nov 2026', now)).toBeNull();
    expect(staleness('2027-01-01', now)).toBeNull();
  });
});
