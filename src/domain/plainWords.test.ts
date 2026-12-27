// U-WEB-28 (decision 0012; LLD 4.2, "Derived values: wording"): the purchase rows show You pay
// "about ₹…", Total you receive and You earn as sent, a smaller return from youGetBack (LESS and by),
// and each null case's text; "In plain words" gives sentence 0 for a matured bond and sentences 1 to
// 4 for each combination of youPay, youReceive (with and without payments), the split and
// youGetBack, with "1 bond" and "it" for one bond.
import { describe, expect, it } from 'vitest';
import {
  bondsText,
  PLAIN_WORDS_CAVEAT,
  plainWords,
  purchaseListLabel,
  purchaseRows,
  type PlainWordsSource,
  leadSentence,
  sumsAreSound,
} from './plainWords';
import type { BondDetailView } from './viewTypes';
import type { BondView, PaymentView } from './viewTypes';

const BOND = {
  isin: 'INE001A07AB1',
  redemptionDate: '2028-02-15',
  matured: false,
  lastTrade: { tradeDate: '2026-11-27', closePrice: 1001.5, faceValue: 1000, tradedVolume: 4 },
} as unknown as BondView;

const PAYMENT: PaymentView = {
  repair: null,
  dueDate: '2028-02-15',
  kind: 'FULL_REDEMPTION',
  perBond: { interest: 90, principal: 1000, total: 1090 },
  forQuantity: { interest: 360, principal: 4000, total: 4360 },
};

/** AVAILABLE is a headline yield that is there, so the sums may be stated. */
const AVAILABLE = {
  status: 'AVAILABLE',
  reason: null,
  xirr: { value: 0.09, percent: 9, reason: null },
} as PlainWordsSource['yieldToMaturity'];

/** unavailable is a headline yield missing for `reason`. */
function unavailable(reason: string): PlainWordsSource['yieldToMaturity'] {
  return {
    ...AVAILABLE,
    status: 'UNAVAILABLE',
    reason,
  } as PlainWordsSource['yieldToMaturity'];
}

const SOURCE: PlainWordsSource = {
  bond: BOND,
  yieldToMaturity: AVAILABLE,
  lastTradeAgeDays: 1,
  cashFlows: {
    quantity: 4,
    payments: [PAYMENT],
    totalPerBond: PAYMENT.perBond,
    totalForQuantity: PAYMENT.forQuantity,
    youPay: 4006,
    youReceive: 4360,
    youEarn: 354,
    youGetBack: { comparedWithYouPay: 'MORE', by: 354 },
  },
};

/** withFlows returns SOURCE with `flows` over its cash flows. */
function withFlows(flows: Partial<PlainWordsSource['cashFlows']>): PlainWordsSource {
  return { ...SOURCE, cashFlows: { ...SOURCE.cashFlows, ...flows } };
}

const PAY =
  'Today, you pay about ₹4,006.00 for 4 bonds, at the last traded price of ₹1,001.50 on 27 Nov 2026 (1 day ago).';
const RECEIVE =
  'If you hold them until 15 Feb 2028, you receive ₹4,360.00 in all from the payments on record that are still due. Of that, ₹360.00 is interest and ₹4,000.00 is face value paid back.';
const NO_PRICE =
  'There is no trade price on record for this bond, so what you would pay today is not known.';

describe('U-WEB-28 purchaseRows', () => {
  it('shows You pay "about ₹…", Total you receive and You earn for MORE as sent', () => {
    expect(purchaseRows(SOURCE.cashFlows, true)).toEqual([
      { label: 'You pay', value: 'about ₹4,006.00' },
      { label: 'Total you receive', value: '₹4,360.00' },
      { label: 'You earn', value: '₹354.00' },
    ]);
    expect(purchaseListLabel(SOURCE.cashFlows)).toBe('For 4 bonds');
  });

  it('shows a smaller return from youGetBack LESS with U+2212, and SAME as ₹0.00', () => {
    // youEarn is sent negative; the row shows youGetBack.by under LESS's template, never youEarn
    const less = withFlows({
      youEarn: -98825,
      youGetBack: { comparedWithYouPay: 'LESS', by: 98825 },
    });
    expect(purchaseRows(less.cashFlows, true)[2]).toEqual({
      label: 'You earn',
      value: '−₹98,825.00',
    });
    expect(purchaseRows(less.cashFlows, true)[2]?.value.codePointAt(0)).toBe(0x2212);
    const same = withFlows({ youEarn: 0, youGetBack: { comparedWithYouPay: 'SAME', by: 0 } });
    expect(purchaseRows(same.cashFlows, true)[2]).toEqual({ label: 'You earn', value: '₹0.00' });
  });

  it('reads each null as LLD 4.2 says', () => {
    const none = withFlows({ youPay: null, youReceive: null, youEarn: null, youGetBack: null });
    expect(purchaseRows(none.cashFlows, true).map((row) => row.value)).toEqual([
      'Not on record: no trade price',
      'Not on record',
      'Not on record',
    ]);
  });

  it('names one bond in the singular', () => {
    expect(bondsText(1)).toBe('1 bond');
    expect(bondsText(10000)).toBe('10,000 bonds');
    expect(purchaseListLabel({ quantity: 1 })).toBe('For 1 bond');
  });
});

describe('U-WEB-28 plainWords', () => {
  it('gives sentences 1 to 4 with every value sent, for MORE', () => {
    expect(plainWords(SOURCE)).toEqual([
      PAY,
      RECEIVE,
      'You get back more than you paid, by about ₹354.00.',
      PLAIN_WORDS_CAVEAT,
    ]);
  });

  it('says LESS and SAME from youGetBack alone', () => {
    const less = withFlows({ youGetBack: { comparedWithYouPay: 'LESS', by: 12.5 } });
    expect(plainWords(less)[2]).toBe('You get back less than you paid, by about ₹12.50.');
    const same = withFlows({ youGetBack: { comparedWithYouPay: 'SAME', by: 0 } });
    expect(plainWords(same)[2]).toBe('You get back about what you paid.');
  });

  it('adds sentence 0 for a matured bond, and states no total to be received', () => {
    const matured = { ...SOURCE, bond: { ...BOND, matured: true } };
    expect(plainWords(matured)).toEqual([
      'This bond matured on 15 Feb 2028; it may no longer trade.',
      PAY,
      PLAIN_WORDS_CAVEAT,
    ]);
  });

  it('uses "1 bond", "it" and "(today)" for one bond traded today', () => {
    const one = { ...withFlows({ quantity: 1 }), lastTradeAgeDays: 0 };
    const [pay, receive] = plainWords(one);
    expect(pay).toBe(
      'Today, you pay about ₹4,006.00 for 1 bond, at the last traded price of ₹1,001.50 on 27 Nov 2026 (today).',
    );
    expect(receive).toMatch(/^If you hold it until 15 Feb 2028,/);
  });

  it('reads "until the last payment" without a redemption date', () => {
    const noDate = { ...SOURCE, bond: { ...BOND, redemptionDate: null } };
    expect(plainWords(noDate)[1]).toMatch(/^If you hold them until the last payment, you receive/);
  });

  it('leaves the split out unless both interest and principal are sent', () => {
    for (const total of [
      { interest: null, principal: 4000, total: 4360 },
      { interest: 360, principal: null, total: 4360 },
    ]) {
      expect(plainWords(withFlows({ totalForQuantity: total }))[1]).toBe(
        'If you hold them until 15 Feb 2028, you receive ₹4,360.00 in all from the payments on record that are still due.',
      );
    }
  });

  it('says what is not known without youPay, and leaves out sentences 3 and 4', () => {
    const noPay = withFlows({ youPay: null, youEarn: null, youGetBack: null });
    expect(plainWords(noPay)).toEqual([NO_PRICE, RECEIVE]);
  });

  it('says why what you receive is not known, with and without payments listed', () => {
    const noAmount = withFlows({ youReceive: null, youEarn: null, youGetBack: null });
    expect(plainWords(noAmount)).toEqual([
      PAY,
      'Some payments of this bond have no amount on record, so what you would receive in all is not known.',
      PLAIN_WORDS_CAVEAT,
    ]);
    const noPayment = withFlows({
      payments: [],
      youPay: null,
      youReceive: null,
      youEarn: null,
      youGetBack: null,
    });
    expect(plainWords(noPayment)).toEqual([
      NO_PRICE,
      'No future payment of this bond is on record, so what you would receive is not known.',
    ]);
  });

  it('leaves the age out when the API sent none', () => {
    expect(plainWords({ ...SOURCE, lastTradeAgeDays: null })[0]).toBe(
      'Today, you pay about ₹4,006.00 for 4 bonds, at the last traded price of ₹1,001.50 on 27 Nov 2026.',
    );
  });
});

describe('U-WEB-50 plainWords on a schedule note (decision 0021)', () => {
  const REPAIRS = 'including the repairs marked in the schedule.';

  /** noted returns SOURCE with a note of the given status and the given payments. */
  function noted(
    status: 'REPAIRED' | 'MISMATCH',
    payments: readonly PaymentView[] = [PAYMENT],
  ): PlainWordsSource {
    const source = withFlows({ payments });
    return { ...source, bond: { ...BOND, scheduleNote: { status, title: 't', text: 'x' } } };
  }

  it('names the repairs only when a sent payment is marked, not for the note alone', () => {
    const repair = { type: 'ADDED', publishedInterest: null, text: 'x' } as const;
    expect(plainWords(noted('REPAIRED', [{ ...PAYMENT, repair }]))[1]).toContain(REPAIRS);
    expect(plainWords(noted('REPAIRED'))).toContain(RECEIVE);
  });

  it('states no total and no comparison on a mismatched schedule', () => {
    expect(plainWords(noted('MISMATCH'))).toEqual([PAY, PLAIN_WORDS_CAVEAT]);
    expect(purchaseRows(SOURCE.cashFlows, false).map((row) => row.label)).toEqual(['You pay']);
  });
});

describe('U-WEB-65 leadSentence (decision 0043)', () => {
  const bond = {
    redemptionDate: '2029-05-06',
    matured: false,
    defaultOnRecord: false,
    scheduleNote: null,
  } as BondDetailView['bond'];
  const cashFlows = { quantity: 1, youPay: 951, youReceive: 1322.5 } as BondDetailView['cashFlows'];

  it('says what is paid and received, for the quantity, by the month of redemption', () => {
    expect(leadSentence({ bond, cashFlows, yieldToMaturity: AVAILABLE })).toBe(
      'Pay about ₹951.00 for 1 bond and receive ₹1,322.50 by May 2029.',
    );
    expect(
      leadSentence({
        bond,
        cashFlows: { ...cashFlows, quantity: 4 },
        yieldToMaturity: AVAILABLE,
      }),
    ).toContain('for 4 bonds');
  });

  it.each([
    ['no price', {}, { youPay: null }],
    ['no total', {}, { youReceive: null }],
    ['no date', { redemptionDate: null }, {}],
    ['matured', { matured: true }, {}],
    ['default', { defaultOnRecord: true }, {}],
    ['mismatch', { scheduleNote: { status: 'MISMATCH' } }, {}],
  ])('says nothing with %s', (_name, bondChange, flowChange) => {
    expect(
      leadSentence({
        bond: { ...bond, ...bondChange } as BondDetailView['bond'],
        cashFlows: { ...cashFlows, ...flowChange } as BondDetailView['cashFlows'],
        yieldToMaturity: AVAILABLE,
      }),
    ).toBeNull();
  });

  it.each(['TOO_CLOSE_TO_MATURITY', 'PRICE_BASIS_UNKNOWN'])(
    'keeps the sums when the yield is missing only for %s',
    (reason) => {
      const yieldToMaturity = unavailable(reason);
      expect(leadSentence({ bond, cashFlows, yieldToMaturity })).not.toBeNull();
      expect(plainWords({ ...SOURCE, yieldToMaturity })).toContain(RECEIVE);
      expect(purchaseRows(SOURCE.cashFlows, sumsAreSound({ bond, yieldToMaturity }))).toHaveLength(
        3,
      );
    },
  );

  it.each([
    'MISSING_FUTURE_AMOUNTS',
    'INCONSISTENT_SCHEDULE',
    'OUT_OF_RANGE',
    'NO_PRICE',
    'SOMETHING_NEW',
  ])('states no sum to be received when the yield is missing for %s', (reason) => {
    const yieldToMaturity = unavailable(reason);
    expect(leadSentence({ bond, cashFlows, yieldToMaturity })).toBeNull();
    expect(plainWords({ ...SOURCE, yieldToMaturity })).toEqual([PAY, PLAIN_WORDS_CAVEAT]);
    expect(sumsAreSound({ bond, yieldToMaturity })).toBe(false);
  });

  it('still explains a total the API did not send', () => {
    const none = { ...withFlows({ youReceive: null, youGetBack: null }) };
    const source = { ...none, yieldToMaturity: unavailable('MISSING_FUTURE_AMOUNTS') };
    expect(plainWords(source)[1]).toContain('what you would receive in all is not known');
    expect(purchaseRows(source.cashFlows, false)).toHaveLength(3);
  });

  it('states no sum for an available record without a percent, nor an unexplained absence', () => {
    for (const change of [
      { xirr: { value: null, percent: null, reason: 'NOT_CONVERGED' } },
      { status: 'UNAVAILABLE', reason: null },
    ]) {
      const yieldToMaturity = { ...AVAILABLE, ...change } as PlainWordsSource['yieldToMaturity'];
      expect(sumsAreSound({ bond, yieldToMaturity })).toBe(false);
    }
  });
});
