// U-WEB-50 (decision 0021): the site's own words around a repaired payment schedule.
import { describe, expect, it } from 'vitest';
import { publishedInterestText, repairTag, scheduleMarkName } from './scheduleRepair';
import { yieldReasonLong, yieldReasonShort } from './yield';

describe('U-WEB-50 schedule repair text', () => {
  it('tags a row by its repair type', () => {
    expect(repairTag({ type: 'ADDED' })).toBe('Added');
    expect(repairTag({ type: 'CORRECTED' })).toBe('Corrected');
  });

  it('gives the published interest per bond for a corrected coupon only', () => {
    expect(publishedInterestText({ type: 'CORRECTED', publishedInterest: 1500.5 })).toBe(
      'NSDL lists ₹1,500.5 per bond',
    );
    expect(publishedInterestText({ type: 'CORRECTED', publishedInterest: null })).toBeNull();
    expect(publishedInterestText({ type: 'ADDED', publishedInterest: null })).toBeNull();
  });

  it('names a mark after its bond, by the ISIN alone without an issuer name', () => {
    const isin = 'INE001A07AB1';
    expect(scheduleMarkName('T', { isin, issuerName: 'Acme' })).toBe(`T: Acme, ${isin}`);
    expect(scheduleMarkName('T', { isin, issuerName: null })).toBe(`T: ${isin}`);
  });

  it('has the short and long text of the schedule reason', () => {
    expect(yieldReasonShort('SCHEDULE_DIFFERS_FROM_TERMS')).toBe('Schedule differs');
    expect(yieldReasonLong('SCHEDULE_DIFFERS_FROM_TERMS')).toBe(
      "NSDL's payment schedule does not match this bond's terms, so no yield is shown.",
    );
  });
});
