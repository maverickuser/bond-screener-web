// The detail's "How to buy" card (LLD 4.2 "Row detail", decision 0003): when to warn that a bond may
// have a higher minimum or be restricted to some investors. It reads two fields the API sends and
// computes no money value.
import type { BondView } from './viewTypes';

/** RESTRICTED_FACE_VALUE is the face value in rupees from which a bond may have a higher minimum. */
export const RESTRICTED_FACE_VALUE = 1_000_000;

/**
 * mayBeRestricted reports whether to add the "higher minimum or restricted" note: the face value is
 * ₹10 lakh or more, or the bond is subordinated.
 */
export function mayBeRestricted(bond: BondView): boolean {
  const faceValue = bond.lastTrade.faceValue;
  return (
    (faceValue !== null && faceValue >= RESTRICTED_FACE_VALUE) ||
    bond.repaymentPriority === 'SUBORDINATED'
  );
}
