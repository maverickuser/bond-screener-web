// The site's own words around a repaired or mismatched payment schedule (decision 0021; LLD 3.1 and
// 4.2 "Schedule repair"). The note's title and text and each row's text are the API's, shown as
// sent; nothing here compares or works out an amount.
import { issuerLabel } from './issuerNames';
import { formatRupees } from './format';
import type { BondView, PaymentRepairView, PaymentView } from './viewTypes';

/** repairTag is the visible tag of a repaired payment row. */
export function repairTag(repair: Pick<PaymentRepairView, 'type'>): string {
  return repair.type === 'ADDED' ? 'Added' : 'Corrected';
}

/**
 * publishedInterestText is the interest NSDL lists for a corrected coupon, on one bond whatever the
 * number asked, or null for an added coupon or without the amount.
 */
export function publishedInterestText(
  repair: Pick<PaymentRepairView, 'type' | 'publishedInterest'>,
): string | null {
  return repair.type === 'CORRECTED' && repair.publishedInterest !== null
    ? `NSDL lists ${formatRupees(repair.publishedInterest)} per bond`
    : null;
}

/** MISMATCH_CAVEAT follows what is received and earned on a schedule that does not match. */
export const MISMATCH_CAVEAT = "This comes from a schedule that does not match the bond's terms.";

/** hasRepairs is true when any payment the API sent is marked as repaired, whatever the note says. */
export function hasRepairs(payments: readonly Pick<PaymentView, 'repair'>[]): boolean {
  return payments.some((payment) => payment.repair !== null);
}

/** scheduleMarkName names a bond's schedule mark, so the marks in a list are told apart. */
export function scheduleMarkName(
  title: string,
  bond: Pick<BondView, 'isin' | 'issuerName'>,
): string {
  const name =
    bond.issuerName === null ? bond.isin : `${issuerLabel(bond.issuerName)}, ${bond.isin}`;
  return `${title}: ${name}`;
}
