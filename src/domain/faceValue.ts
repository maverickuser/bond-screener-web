// The outstanding face value text (LLD 3.1, 4.2; decision 0012): the bond page's "Outstanding face
// value" field, the API's value per bond and a line naming the rule that gave it, with its date as
// sent. The template is chosen by the API's `basis` or its null; nothing is computed here.
import { formatDate, formatFaceValue, NOT_ON_RECORD } from './format';
import type { BondDetailView, FaceValueBasis, OutstandingFaceValueView } from './viewTypes';

/** FaceValueText is the field's main text and its second line, null when there is none. */
export interface FaceValueText {
  readonly main: string;
  readonly sub: string | null;
}

/** FaceValueSource is what the field reads from one details response. */
export type FaceValueSource = Pick<BondDetailView, 'outstandingFaceValue' | 'asOfDate' | 'bond'>;

/** BASIS_LINES give the second line of each basis, from the face value and its response as sent. */
const BASIS_LINES: Readonly<
  Record<FaceValueBasis, (face: OutstandingFaceValueView, detail: FaceValueSource) => string>
> = {
  PARTIAL_REDEMPTION: (face) => `After the part repayment due on ${formatDate(face.changedOn)}`,
  FULL_REDEMPTION: (face) => `Fully redeemed: due on ${formatDate(face.changedOn)}`,
  ORIGINAL_FACE_VALUE: (_face, detail) =>
    `As issued; NSDL's payment schedule shows no part repayment due by ${formatDate(detail.asOfDate)}`,
  LAST_TRADE: (_face, detail) =>
    `From the exchange's record of the last trade on ${formatDate(detail.bond.lastTrade.tradeDate)}`,
};

/**
 * outstandingFaceValueText returns "₹{value} per bond" with the line of its `basis`, or "Not on
 * record" with no second line when the API sent `outstandingFaceValue: null`.
 */
export function outstandingFaceValueText(detail: FaceValueSource): FaceValueText {
  const face = detail.outstandingFaceValue;
  if (face === null) {
    return { main: NOT_ON_RECORD, sub: null };
  }
  return {
    main: `${formatFaceValue(face.value)} per bond`,
    sub: BASIS_LINES[face.basis](face, detail),
  };
}
