import { describe, expect, it } from 'vitest';
import {
  bondHref,
  issuerHref,
  listHref,
  positionText,
  MAX_QUANTITY,
  PAYMENT_KIND_LABELS,
  parseQuantity,
  TRADING_PERIOD_LABELS,
} from './bondPage';

describe('U-WEB-25: the bond page links and the number of bonds (decision 0006)', () => {
  it('links a bond page by its ISIN and an issuer by the screener issuer filter', () => {
    expect(bondHref('INE831R08076')).toBe('/?bond=INE831R08076');
    expect(bondHref('A&B')).toBe('/?bond=A%26B');
    expect(issuerHref('ACME FINANCE LTD')).toBe(
      '/?includeMatured=true&issuer=ACME%20FINANCE%20LTD',
    );
  });

  it('accepts a whole number of bonds from 1 to 10,000 written without sign or leading zero', () => {
    expect(parseQuantity('1')).toBe(1);
    expect(parseQuantity(' 25 ')).toBe(25);
    expect(parseQuantity(String(MAX_QUANTITY))).toBe(10_000);
    for (const text of ['', '0', '-1', '+2', '01', '1.5', '1e3', '10001', '99999', 'x']) {
      expect(parseQuantity(text), text).toBeNull();
    }
  });

  it('names every payment kind and trading period', () => {
    expect(Object.values(PAYMENT_KIND_LABELS)).toEqual([
      'Interest',
      'Part repayment',
      'Final repayment',
      'Other payment',
    ]);
    expect(Object.keys(TRADING_PERIOD_LABELS)).toEqual(['1W', '1M', '3M', '6M']);
  });
});

describe('U-WEB-43: links that carry the list (decision 0018)', () => {
  it('adds from=list and the list query to a bond link, and links back to the list', () => {
    expect(bondHref('INE831R08076')).toBe('/?bond=INE831R08076');
    expect(bondHref('INE831R08076', 'ratingGrade=AA&sort=ytm')).toBe(
      '/?bond=INE831R08076&from=list&ratingGrade=AA&sort=ytm',
    );
    expect(bondHref('INE831R08076', '')).toBe('/?bond=INE831R08076&from=list');
    expect(listHref('sort=ytm')).toBe('/?sort=ytm');
    expect(listHref('')).toBe('/');
    expect(listHref()).toBe('/');
  });
});

describe('U-WEB-44: the position text (decision 0018)', () => {
  const answer = {
    latestTradeDate: null,
    asOfDate: '2026-11-28',
    isin: 'INE831R08076',
    position: 3,
    total: 779,
    previous: null,
    next: null,
  };

  it('writes the two numbers with en-IN grouping, or nothing without a position', () => {
    expect(positionText(answer)).toBe('3 of 779');
    expect(positionText({ ...answer, position: 1234, total: 12345 })).toBe('1,234 of 12,345');
    expect(positionText({ ...answer, position: null })).toBeNull();
  });
});
