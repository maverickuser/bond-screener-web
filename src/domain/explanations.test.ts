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
      'ytm',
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

  it('mentions yield or XIRR only in the ytm topic, with its fixed text and example (decision 0017)', () => {
    for (const explanation of ALL.filter((entry) => entry.id !== 'ytm')) {
      expect(copyOf(explanation), explanation.id).not.toMatch(/yield|xirr/i);
    }
    expect(EXPLANATIONS.ytm.title).toBe('Yield to maturity (YTM)');
    expect(EXPLANATIONS.ytm.text).toBe(
      "The yearly return if you buy at this price, hold the bond to maturity and every payment arrives as NSDL lists it, or as the bond's terms give it where a mark says the schedule was repaired. It is worked out as XIRR: on the price plus the interest built up since the last payment, counting actual days over 365 and compounding once a year, from the settlement day after the trade. When we cannot tell whether the price already includes that interest, we assume it does not. But if that gives a yield more than 3 percentage points below the coupon, and assuming it does gives one more than 3 points above the coupon, we show no yield.",
    );
    expect(EXPLANATIONS.ytm.example).toBe(
      'A bond bought for ₹98,000 the day after a payment, that pays ₹6,670 a year later and ₹1,06,670 at maturity two years later, yields about 7.79% a year.',
    );
    expect(copyOf(EXPLANATIONS.ytm)).not.toMatch(/sebi/i);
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
