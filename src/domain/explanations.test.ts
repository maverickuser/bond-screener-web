// U-WEB-15: every info-button topic has the reference design's title, text and example with the
// LLD's copy edits (LLD 3.1, AC-17).
import { describe, expect, it } from 'vitest';
import { EXPLANATIONS, TOPIC_IDS, type Explanation } from './explanations';

/** ALL are every topic's explanation, in TOPIC_IDS order. */
const ALL: readonly Explanation[] = TOPIC_IDS.map((id) => EXPLANATIONS[id]);

/** copyOf returns all the text a topic's popover shows. */
function copyOf(explanation: Explanation): string {
  return `${explanation.title} ${explanation.text} ${explanation.example}`;
}

describe('U-WEB-15 explanations', () => {
  it('covers exactly the LLD topics, each keyed by its own id', () => {
    expect(TOPIC_IDS).toEqual([
      'coupon',
      'faceValue',
      'priceAndFaceValue',
      'income',
      'rating',
      'timeToMaturity',
      'secured',
      'senior',
      'interestFrequency',
      'structure',
      'issuerType',
      'tradedVolume',
      'paymentDefault',
      'creditEnhancement',
    ]);
    expect(Object.keys(EXPLANATIONS).sort()).toEqual([...TOPIC_IDS].sort());
    for (const id of TOPIC_IDS) {
      expect(EXPLANATIONS[id].id).toBe(id);
    }
  });

  it('gives every topic a non-empty title, text and worked example', () => {
    for (const explanation of ALL) {
      expect(explanation.title.trim(), explanation.id).not.toBe('');
      expect(explanation.text.trim().length, explanation.id).toBeGreaterThan(40);
      expect(explanation.example.trim().length, explanation.id).toBeGreaterThan(20);
    }
    expect(new Set(ALL.map((explanation) => explanation.title)).size).toBe(ALL.length);
  });

  it('never mentions the words v1 does not show, in any letter case', () => {
    // Built from pieces so the U-WEB-12 guard over src/ does not match this test itself.
    const forbidden = new RegExp(['yi', 'eld|xi', 'rr'].join(''), 'i');
    for (const explanation of ALL) {
      expect(copyOf(explanation), explanation.id).not.toMatch(forbidden);
    }
  });

  it('says face value, never outstanding principal', () => {
    for (const explanation of ALL) {
      expect(copyOf(explanation).toLowerCase(), explanation.id).not.toContain(
        'outstanding principal',
      );
    }
    expect(copyOf(EXPLANATIONS.faceValue)).toContain('face value');
  });

  it('states income per ₹1 lakh face value a year and its absence for part-repayment bonds', () => {
    const { title, text } = EXPLANATIONS.income;
    expect(title).toBe('Income per ₹1 lakh face value a year');
    expect(text).toContain('₹1,00,000 of face value');
    expect(text).toContain('It is not shown for part-repayment bonds');
  });

  it('uses face value for the amount the issuer owes, keeping principal only for a payment', () => {
    for (const explanation of ALL) {
      const copy = copyOf(explanation).replace('principal payment', '');
      expect(copy, explanation.id).not.toMatch(/principal/i);
    }
    expect(EXPLANATIONS.priceAndFaceValue.title).toBe('Price and face value');
  });

  it('explains the agency preference behind the rating shown and that the detail lists all', () => {
    expect(EXPLANATIONS.rating.text).toContain(
      'most-preferred agency that rates the bond: CRISIL, then ICRA, CARE, India Ratings, then others',
    );
    expect(EXPLANATIONS.rating.text).toContain("detail lists every agency's rating");
  });

  it('describes Government/PSU and Non-PSU issuers', () => {
    expect(EXPLANATIONS.issuerType.text).toContain(
      'Government/PSU issuers are owned by the Centre',
    );
    expect(EXPLANATIONS.issuerType.text).toContain(
      'Non-PSU issuers are other companies, such as private companies and private NBFCs.',
    );
    expect(EXPLANATIONS.issuerType.text).toContain("Some issuers' type is not known.");
    expect(copyOf(EXPLANATIONS.issuerType)).not.toMatch(/listed/i);
  });

  it('says the traded-volume period ends at the latest trade date in the data', () => {
    expect(EXPLANATIONS.tradedVolume.text).toContain(
      'period ends at the latest trade date in the data',
    );
  });

  it('records a default from any agency rating the bond D, not from payment dates', () => {
    const { text, example } = EXPLANATIONS.paymentDefault;
    expect(text).toContain(
      "A default is recorded when a rating agency's current rating of the bond is D.",
    );
    expect(example).toBe(
      'CRISIL rates a bond AAA and ICRA rates it D: the rating shown is CRISIL AAA, and the bond shows "Default on record".',
    );
    expect(EXPLANATIONS.rating.text).toContain('D means the issuer has defaulted.');
  });
});
