// U-WEB-12: en-IN grouping and ₹, dates, months and years left, "Matured", "Not on record" for null,
// and values shown with the fraction digits sent (AC-8, AC-13). The no-label guard is in scripts/.
import { describe, expect, it } from 'vitest';
import {
  formatBpsAsPoints,
  formatChange,
  formatPriceTicks,
  formatCompact,
  formatDate,
  formatDayOfMonth,
  formatFaceValue,
  formatNumber,
  formatPercent,
  formatRatedAOrBetter,
  formatRupees,
  formatTimeLeft,
} from './format';
import type { TimeToMaturityView } from './viewTypes';

describe('formatNumber and formatRupees', () => {
  it.each<[number | null, string, string]>([
    [0, '0', '₹0.00'],
    [999, '999', '₹999.00'],
    [100000, '1,00,000', '₹1,00,000.00'],
    [114200.5, '1,14,200.5', '₹1,14,200.50'],
    [1234567.89, '12,34,567.89', '₹12,34,567.89'],
    [8940.125, '8,940.125', '₹8,940.13'],
    [0.1, '0.1', '₹0.10'],
    [123456789.123456, '12,34,56,789.123456', '₹12,34,56,789.12'],
    [1e-7, '0.0000001', '₹0.00'],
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

describe('formatFaceValue (decision 0041)', () => {
  it.each<[number | null, string]>([
    [100000, '₹1,00,000'],
    [0, '₹0'],
    [1000.5, '₹1,000.50'],
    [999.999, '₹1,000'],
    [null, 'Not on record'],
  ])('shows %s as %s', (value, text) => {
    expect(formatFaceValue(value)).toBe(text);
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
  it.each<[TimeToMaturityView | null, boolean, string]>([
    [{ value: 0, unit: 'DAYS' }, false, 'Matures today'],
    [{ value: 1, unit: 'DAYS' }, false, '1 day left'],
    [{ value: 30, unit: 'DAYS' }, false, '30 days left'],
    [{ value: 1, unit: 'MONTHS' }, false, '1 month left'],
    [{ value: 11, unit: 'MONTHS' }, false, '11 months left'],
    [{ value: 1, unit: 'YEARS' }, false, '1.0 yrs left'],
    [{ value: 2.5, unit: 'YEARS' }, false, '2.5 yrs left'],
    [{ value: 2.5, unit: 'YEARS' }, true, 'Matured'],
    [null, true, 'Matured'],
    [null, false, 'Not on record'],
  ])('words %o (matured %s) as %s', (timeLeft, matured, text) => {
    expect(formatTimeLeft(timeLeft, matured)).toBe(text);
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

describe('formatChange', () => {
  it.each<[number, string]>([
    [1.25, '+1.25'],
    [-0.5, '−0.5'],
    [0, '0'],
    [-0, '0'],
    [1234.5, '+1,234.5'],
  ])('shows a change of %s as %s', (change, text) => {
    expect(formatChange(change)).toBe(text);
  });
});

describe('formatBpsAsPoints and formatPriceTicks (decision 0045)', () => {
  it.each([
    [2, '+0.02'],
    [-17, '−0.17'],
    [125, '+1.25'],
    [0, '0.00'],
  ])('shows %d basis points as %s', (bps, text) => {
    expect(formatBpsAsPoints(bps)).toBe(text);
  });

  it.each([
    ['whole rupees from ₹1 lakh', [1008595.07, 1012077.77], ['₹10,08,595', '₹10,12,078']],
    ['whole rupees at exactly ₹1 lakh', [100000, 150000], ['₹1,00,000', '₹1,50,000']],
    ['paise when one is below ₹1 lakh', [99999.5, 100001], ['₹99,999.50', '₹1,00,001.00']],
    [
      'paise when whole rupees would repeat',
      [100000.1, 100000.3],
      ['₹1,00,000.10', '₹1,00,000.30'],
    ],
  ])('labels a price scale in %s', (_name, prices, labels) => {
    expect(formatPriceTicks(prices)).toEqual(labels);
  });
});

describe('formatCompact and formatDayOfMonth (decision 0045)', () => {
  it.each([
    [125, '125'],
    [950, '950'],
    [1500, '1.5K'],
    [22340, '22.3K'],
    [100000, '1 lakh'],
    [1262481, '12.6 lakh'],
    [12345678, '1.23 crore'],
  ])('shortens %d to %s', (units, text) => {
    expect(formatCompact(units)).toBe(text);
  });

  it('gives the day of the month without a leading zero, and "Not on record" for no real date', () => {
    expect(formatDayOfMonth('2026-12-08')).toBe('8');
    expect(formatDayOfMonth('2026-12-24')).toBe('24');
    expect(formatDayOfMonth('2026-02-30')).toBe('Not on record');
  });
});
