// The text of table cells, card fields and row detail (LLD 3.1, AC-11, AC-12, AC-13). Every value is
// the API's, formatted; nothing is computed, sorted or counted here.
import type { ColumnId } from './columns';
import {
  formatDate,
  formatNumber,
  formatPercent,
  formatRupees,
  formatTimeLeft,
  NOT_ON_RECORD,
} from './format';
import {
  BACKING_LABELS,
  INTEREST_FREQUENCY_LABELS,
  ISSUER_TYPE_LABELS,
  RATING_AGENCY_CHIP_LABELS,
  RATING_GRADE_CHIP_LABELS,
} from './labels';
import type { BondView, GradeNotch, IssuerGroupView, RatingView } from './viewTypes';

/** ratingText returns a rating's notch ("AA+"), its grade when it has no notch, or "Unrated". */
export function ratingText(rating: RatingView | GradeNotch | null): string {
  if (rating === null) {
    return RATING_GRADE_CHIP_LABELS.UNRATED;
  }
  return rating.notch ?? RATING_GRADE_CHIP_LABELS[rating.grade];
}

/** agencyText returns a rating's agency name as sent, else its agency group's label. */
export function agencyText(rating: RatingView): string {
  return rating.agencyName ?? RATING_AGENCY_CHIP_LABELS[rating.agency];
}

/** joined returns "a · b", or just "Not on record" when both parts are. */
function joined(first: string, second: string): string {
  return first === NOT_ON_RECORD && second === NOT_ON_RECORD
    ? NOT_ON_RECORD
    : `${first} · ${second}`;
}

/** bondCellText returns the text of one column of a bond row, or of its card field. */
export function bondCellText(id: ColumnId, bond: BondView, asOfDate: string): string {
  switch (id) {
    case 'bond':
      return bond.issuerName ?? NOT_ON_RECORD;
    case 'rating':
      return bond.rating === null
        ? ratingText(null)
        : `${ratingText(bond.rating)} · ${agencyText(bond.rating)}`;
    case 'coupon':
      return `${formatPercent(bond.couponRate)} · ${INTEREST_FREQUENCY_LABELS[bond.interestFrequency]}`;
    case 'maturity':
      return joined(
        formatDate(bond.redemptionDate),
        formatTimeLeft(bond.redemptionDate, bond.matured, asOfDate),
      );
    case 'price':
      return joined(
        formatRupees(bond.lastTrade.closePrice),
        formatRupees(bond.lastTrade.faceValue),
      );
    case 'volume':
      return formatNumber(bond.tradedVolume);
    case 'income':
      return formatRupees(bond.incomePerLakhFaceValuePerYear);
    case 'security':
      return BACKING_LABELS[bond.backing];
    case 'ratedOn':
      return joined(
        formatDate(bond.rating?.ratingDate ?? null),
        bond.rating?.outlook ?? NOT_ON_RECORD,
      );
    case 'issuerType':
      return ISSUER_TYPE_LABELS[bond.issuerType];
  }
}

/** spanned returns "low to high", or one value when both ends are the same. */
function spanned(low: string, high: string): string {
  return low === high ? low : `${low} to ${high}`;
}

/**
 * groupCellText returns the text of one column of an issuer group row: the issuer, best-to-worst
 * rating, coupon and maturity ranges, summed volume and issuer type as sent; other columns are empty.
 */
export function groupCellText(id: ColumnId, group: IssuerGroupView): string {
  switch (id) {
    case 'bond':
      return group.issuerName ?? NOT_ON_RECORD;
    case 'rating':
      return group.bestRating === null
        ? ratingText(null)
        : spanned(ratingText(group.bestRating), ratingText(group.worstRating));
    case 'coupon':
      return group.couponRange === null
        ? NOT_ON_RECORD
        : spanned(formatPercent(group.couponRange.min), formatPercent(group.couponRange.max));
    case 'maturity':
      return group.maturityRange === null
        ? NOT_ON_RECORD
        : spanned(formatDate(group.maturityRange.earliest), formatDate(group.maturityRange.latest));
    case 'volume':
      return formatNumber(group.tradedVolume);
    case 'issuerType':
      return ISSUER_TYPE_LABELS[group.issuerType];
    default:
      return '';
  }
}

/** groupCounts returns "12 bonds" and, when above 0, "2 with a default on record". */
export function groupCounts(group: IssuerGroupView): readonly string[] {
  const bonds = `${formatNumber(group.bondCount)} ${group.bondCount === 1 ? 'bond' : 'bonds'}`;
  return group.defaultOnRecordCount > 0
    ? [bonds, `${formatNumber(group.defaultOnRecordCount)} with a default on record`]
    : [bonds];
}

/**
 * groupMoreText labels an expanded group's next-page button: "Show 12 more in HDFC Bank Limited",
 * where 12 is the API's bondCount for the group minus the `shown` rows the API returned for it. When
 * that is not above 0 (the API's data changed between pages), it reads "Show more bonds in HDFC
 * Bank Limited". The unnamed group reads "this group" for the issuer.
 */
export function groupMoreText(group: IssuerGroupView, shown: number): string {
  const issuer = groupIssuerText(group);
  const remaining = group.bondCount - shown;
  return remaining > 0
    ? `Show ${formatNumber(remaining)} more in ${issuer}`
    : `Show more bonds in ${issuer}`;
}

/** groupMoreErrorText reads "Could not load more bonds in HDFC Bank Limited." after a group page failed. */
export function groupMoreErrorText(group: IssuerGroupView): string {
  return `Could not load more bonds in ${groupIssuerText(group)}.`;
}

/** groupIssuerText names a group's issuer in a sentence: its name, or "this group" when unnamed. */
function groupIssuerText(group: IssuerGroupView): string {
  return group.issuerName ?? 'this group';
}

/**
 * defaultNotes returns, for a bond with a default on record, one "ICRA rates this bond D" per
 * agency whose current rating has notch D, whatever the lead rating is; otherwise none.
 */
export function defaultNotes(bond: BondView): readonly string[] {
  if (!bond.defaultOnRecord) {
    return [];
  }
  return bond.ratings
    .filter((rating) => rating.notch === 'D')
    .map((rating) => `${agencyText(rating)} rates this bond D`);
}
