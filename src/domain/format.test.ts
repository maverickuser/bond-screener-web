// U-WEB-12: en-IN grouping and ₹, dates, months and years left, "Matured", "Not on record" for null,
// and values shown with the fraction digits sent (AC-8, AC-13). The no-label guard is in scripts/.
import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatNumber,
  formatPercent,
  formatRatedAOrBetter,
  formatRupees,
  formatTimeLeft,
} from './format';

describe('formatNumber and formatRupees', () => {
  it.each<[number | null, string, string]>([
    [0, '0', '₹0'],
    [999, '999', '₹999'],
    [100000, '1,00,000', '₹1,00,000'],
    [114200.5, '1,14,200.5', '₹1,14,200.5'],
    [1234567.89, '12,34,567.89', '₹12,34,567.89'],
    [8940.125, '8,940.125', '₹8,940.125'],
    [0.1, '0.1', '₹0.1'],
    [123456789.123456, '12,34,56,789.123456', '₹12,34,56,789.123456'],
    [1e-7, '0.0000001', '₹0.0000001'],
    [null, 'Not on record', 'Not on record'],
  ])('formats %s as %s and %s', (value, number, rupees) => {
    expect(formatNumber(value)).toBe(number);
    expect(formatRupees(value)).toBe(rupees);
  });
});

describe('formatPercent', () => {
  it.each<[Parameters<typeof formatPercent>[0], string]>([
    [{ value: 8.94, unit: 'PERCENT' }, '8.94%'],
    [{ value: 10, unit: 'PERCENT' }, '10%'],
    [{ value: 7.125, unit: 'PERCENT' }, '7.125%'],
    [null, 'Not on record'],
  ])('formats %j as %s', (rate, text) => {
    expect(formatPercent(rate)).toBe(text);
  });
});

describe('formatDate', () => {
  it.each<[string | null, string]>([
    ['2029-06-08', '8 Jun 2029'],
    ['2026-09-30', '30 Sep 2026'],
    ['2027-12-01', '1 Dec 2027'],
    ['2027-01-15', '15 Jan 2027'],
    ['2027-01-31', '31 Jan 2027'],
    ['2027-02-29', 'Not on record'],
    ['2028-02-29', '29 Feb 2028'],
    ['2000-02-29', '29 Feb 2000'],
    ['2100-02-29', 'Not on record'],
    ['2027-04-31', 'Not on record'],
    ['2027-11-31', 'Not on record'],
    ['2027-04-30', '30 Apr 2027'],
    [null, 'Not on record'],
    ['2027-13-01', 'Not on record'],
    ['2027-00-01', 'Not on record'],
    ['2027-01-32', 'Not on record'],
    ['8 Jun 2029', 'Not on record'],
  ])('formats %s as %s', (date, text) => {
    expect(formatDate(date)).toBe(text);
  });
});

describe('formatTimeLeft', () => {
  const asOf = '2026-11-28';

  it.each<[string | null, boolean, string]>([
    ['2026-11-28', false, '0 months left'],
    ['2026-12-27', false, '0 months left'],
    ['2026-12-28', false, '1 month left'],
    ['2027-05-30', false, '6 months left'],
    ['2027-11-27', false, '11 months left'],
    ['2027-11-28', false, '1.0 yrs left'],
    ['2029-06-08', false, '2.5 yrs left'],
    ['2029-07-08', false, '2.6 yrs left'],
    ['2036-11-28', false, '10.0 yrs left'],
    ['2026-11-27', false, 'Matured'],
    ['2020-01-01', false, 'Matured'],
    ['2029-06-08', true, 'Matured'],
    [null, true, 'Matured'],
    [null, false, 'Not on record'],
    ['soon', false, 'Not on record'],
  ])('shows redemption %s (matured %s) as %s', (redemption, matured, text) => {
    expect(formatTimeLeft(redemption, matured, asOf)).toBe(text);
  });

  it('shows "Not on record" for a malformed as-of date', () => {
    expect(formatTimeLeft('2029-06-08', false, 'today')).toBe('Not on record');
  });
});

describe('formatRatedAOrBetter', () => {
  it.each<[number, number, string | null]>([
    [812, 640, '79%'],
    [3, 2, '67%'],
    [200, 1, '1%'],
    [10, 10, '100%'],
    [0, 0, null],
  ])('shows %s matching with %s rated A or better as %s', (matching, ratedAOrBetter, text) => {
    expect(formatRatedAOrBetter({ matching, ratedAOrBetter })).toBe(text);
  });
});
