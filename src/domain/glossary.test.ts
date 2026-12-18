// U-WEB-22: the glossary's terms (decision 0003).
import { describe, expect, it } from 'vitest';
import { GLOSSARY } from './glossary';

describe('U-WEB-22 GLOSSARY', () => {
  it('lists the reference terms in reading order, principal read as face value', () => {
    expect(GLOSSARY.map((entry) => entry.term)).toEqual([
      'Bond or NCD',
      'Listed',
      'Face value',
      'Price',
      'Coupon',
      'Maturity',
      'Credit rating',
      'Secured and senior',
      'Credit enhancement (CE)',
      'Traded volume',
      'Limit order',
      'ISIN',
    ]);
  });

  it('gives every term a meaning, and never says principal', () => {
    for (const entry of GLOSSARY) {
      expect(entry.meaning.length, entry.term).toBeGreaterThan(20);
      expect(`${entry.meaning} ${entry.note ?? ''}`, entry.term).not.toMatch(/principal/i);
    }
  });
});
