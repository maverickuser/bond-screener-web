// U-WEB-21: when the How to buy card adds its restricted-issue note (decision 0003).
import { describe, expect, it } from 'vitest';
import { mayBeRestricted, RESTRICTED_FACE_VALUE } from './howToBuy';
import type { BondView } from './viewTypes';

const SENIOR = {
  repaymentPriority: 'SENIOR',
  lastTrade: { tradeDate: '2026-11-27', closePrice: 1000, faceValue: 1000, tradedVolume: 1 },
} as unknown as BondView;

/** withFaceValue returns the senior bond with another face value. */
function withFaceValue(faceValue: number | null): BondView {
  return { ...SENIOR, lastTrade: { ...SENIOR.lastTrade, faceValue } };
}

describe('U-WEB-21 mayBeRestricted', () => {
  it('is false for a senior bond below ₹10 lakh face value, or with none', () => {
    expect(mayBeRestricted(SENIOR)).toBe(false);
    expect(mayBeRestricted(withFaceValue(RESTRICTED_FACE_VALUE - 1))).toBe(false);
    expect(mayBeRestricted(withFaceValue(null))).toBe(false);
  });

  it('is true from ₹10 lakh face value, and for any subordinated bond', () => {
    expect(mayBeRestricted(withFaceValue(RESTRICTED_FACE_VALUE))).toBe(true);
    expect(mayBeRestricted({ ...SENIOR, repaymentPriority: 'SUBORDINATED' })).toBe(true);
  });
});
