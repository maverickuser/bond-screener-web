// U-WEB-29 (decision 0012): the outstanding face value is "₹{value} per bond" with the second line
// of its basis and that line's date as sent, and "Not on record" when the API sent null.
import { describe, expect, it } from 'vitest';
import { outstandingFaceValueText, type FaceValueSource } from './faceValue';
import type { BondView, OutstandingFaceValueView } from './viewTypes';

/** source returns a details response with `face` and the dates each basis line may name. */
function source(face: OutstandingFaceValueView | null): FaceValueSource {
  return {
    asOfDate: '2026-11-28',
    outstandingFaceValue: face,
    bond: {
      lastTrade: { tradeDate: '2026-07-01', closePrice: 1000, faceValue: 1000, tradedVolume: 1 },
    } as BondView,
  };
}

describe('U-WEB-29 outstandingFaceValueText', () => {
  it.each([
    [
      { value: 600, basis: 'PARTIAL_REDEMPTION', changedOn: '2026-06-10' },
      '₹600 per bond',
      'After the part repayment due on 10 Jun 2026',
    ],
    [
      { value: 0, basis: 'FULL_REDEMPTION', changedOn: '2026-10-15' },
      '₹0 per bond',
      'Fully redeemed: due on 15 Oct 2026',
    ],
    [
      { value: 100000, basis: 'ORIGINAL_FACE_VALUE', changedOn: null },
      '₹1,00,000 per bond',
      "As issued; NSDL's payment schedule shows no part repayment due by 28 Nov 2026",
    ],
    [
      { value: 1000.25, basis: 'LAST_TRADE', changedOn: null },
      '₹1,000.25 per bond',
      "From the exchange's record of the last trade on 1 Jul 2026",
    ],
  ] as const)('shows %o as "%s" with its basis line', (face, main, sub) => {
    expect(outstandingFaceValueText(source(face))).toEqual({ main, sub });
  });

  it('says "Not on record" with no second line for null', () => {
    expect(outstandingFaceValueText(source(null))).toEqual({ main: 'Not on record', sub: null });
  });
});
