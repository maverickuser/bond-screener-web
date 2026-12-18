import { describe, expect, it } from 'vitest';
import {
  bondHref,
  issuerHref,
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
