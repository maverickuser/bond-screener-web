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
      'Yield to maturity (YTM)',
      'Maturity',
      'Credit rating',
      'Secured and senior',
      'Credit enhancement (CE)',
      'Traded volume',
      'Limit order',
      'ISIN',
    ]);
  });

  it('explains yield to maturity in the fixed words of LLD 4.2 (decision 0017)', () => {
    const entry = GLOSSARY.find((term) => term.term === 'Yield to maturity (YTM)');
    expect(entry?.meaning).toBe(
      "What a bond returns each year if you buy it at today's price and hold it until it matures.",
    );
    expect(entry?.note).toBe('Shown only when every future payment amount is on record.');
    expect(GLOSSARY).toHaveLength(13);
  });

  it('gives every term a meaning, and never says principal', () => {
    for (const entry of GLOSSARY) {
      expect(entry.meaning.length, entry.term).toBeGreaterThan(20);
      expect(`${entry.meaning} ${entry.note ?? ''}`, entry.term).not.toMatch(/principal/i);
    }
  });
});
