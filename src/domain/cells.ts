// The text of table cells, card fields and row detail (LLD 3.1, AC-11, AC-12, AC-13). Every value is
// the API's, formatted; nothing is computed, sorted or counted here.
import type { ColumnId } from './columns';
import {
  formatDate,
  formatFaceValue,
  formatNumber,
  formatPercent,
  formatRupees,
  formatTimeLeft,
  NOT_ON_RECORD,
} from './format';
import { issuerLabel } from './issuerNames';
import {
  BACKING_LABELS,
  INTEREST_FREQUENCY_LABELS,
  ISSUER_TYPE_LABELS,
  RATING_AGENCY_CHIP_LABELS,
  RATING_GRADE_CHIP_LABELS,
} from './labels';
import { yieldShortReason, ytmCellText } from './yield';
import type { BondView, GradeNotch, IssuerGroupView, RatingView } from './viewTypes';

/** ratingText returns a rating's notch ("AA+"), its grade when it has no notch, or "Unrated". */
export function ratingText(rating: RatingView | GradeNotch | null): string {
  if (rating === null) {
    return RATING_GRADE_CHIP_LABELS.UNRATED;
  }
  return rating.notch ?? RATING_GRADE_CHIP_LABELS[rating.grade];
}

/**
 * agencyText returns a rating's short agency label ("CRISIL", "CARE", "India Ratings"), as the
 * filter chips show it, so rows never show a registered name such as "CRISIL RATINGS LIMITED". An
 * agency outside the four groups shows its name as sent, else "Others".
 */
export function agencyText(rating: RatingView): string {
  return rating.agency === 'OTHER'
    ? (rating.agencyName ?? RATING_AGENCY_CHIP_LABELS.OTHER)
    : RATING_AGENCY_CHIP_LABELS[rating.agency];
}

/**
 * CellParts are a cell's main value and its second, muted line (the reference design's two-line
 * cell); `sub` is null when the cell has one line.
 */
export interface CellParts {
  readonly main: string;
  readonly sub: string | null;
}

/** pair returns both parts, or just "Not on record" when both parts are. */
function pair(main: string, sub: string): CellParts {
  return main === NOT_ON_RECORD && sub === NOT_ON_RECORD
    ? { main: NOT_ON_RECORD, sub: null }
    : { main, sub };
}

/** single returns a one-line cell. */
function single(main: string): CellParts {
  return { main, sub: null };
}

/** bondCellParts returns the main value and second line of one column of a bond row. */
export function bondCellParts(id: ColumnId, bond: BondView): CellParts {
  switch (id) {
    case 'bond':
      return single(bond.issuerName === null ? NOT_ON_RECORD : issuerLabel(bond.issuerName));
    case 'rating':
      return bond.rating === null
        ? single(ratingText(null))
        : { main: ratingText(bond.rating), sub: agencyText(bond.rating) };
    case 'coupon':
      return {
        main: formatPercent(bond.couponRate),
        sub: INTEREST_FREQUENCY_LABELS[bond.interestFrequency],
      };
    case 'maturity':
      return pair(
        formatDate(bond.redemptionDate),
        formatTimeLeft(bond.timeToMaturity, bond.matured),
      );
    case 'price':
      return pair(
        formatRupees(bond.lastTrade.closePrice),
        formatFaceValue(bond.lastTrade.faceValue),
      );
    case 'ytm':
      return {
        main: ytmCellText(bond),
        sub: bond.ytm.percent === null ? yieldShortReason(bond.ytm.reason) : null,
      };
    case 'volume':
      return single(formatNumber(bond.tradedVolume));
    case 'income':
      return single(formatRupees(bond.incomePerLakhFaceValuePerYear));
    case 'security':
      return single(BACKING_LABELS[bond.backing]);
    case 'ratedOn':
      return pair(
        formatDate(bond.rating?.ratingDate ?? null),
        bond.rating?.outlook ?? NOT_ON_RECORD,
      );
    case 'issuerType':
      return single(ISSUER_TYPE_LABELS[bond.issuerType]);
  }
}

/** bondCellText returns the text of one column of a bond row, or of its card field: "a · b". */
export function bondCellText(id: ColumnId, bond: BondView): string {
  const { main, sub } = bondCellParts(id, bond);
  return sub === null ? main : `${main} · ${sub}`;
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
      return group.issuerName === null ? NOT_ON_RECORD : issuerLabel(group.issuerName);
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
 * groupMoreText labels an expanded group's next-page button: "Show more bonds in HDFC Bank Limited".
 * It shows no number: the group row above already shows the API's bond count.
 */
export function groupMoreText(group: IssuerGroupView): string {
  return `Show more bonds in ${groupIssuerText(group)}`;
}

/** groupMoreRetryText labels that button after the page failed: "Retry loading more bonds in …". */
export function groupMoreRetryText(group: IssuerGroupView): string {
  return `Retry loading more bonds in ${groupIssuerText(group)}`;
}

/** groupMoreErrorText reads "Could not load more bonds in HDFC Bank Limited." after a group page failed. */
export function groupMoreErrorText(group: IssuerGroupView): string {
  return `Could not load more bonds in ${groupIssuerText(group)}.`;
}

/** groupIssuerText names a group's issuer in a sentence: its name, or "this group" when unnamed. */
function groupIssuerText(group: IssuerGroupView): string {
  return group.issuerName === null ? 'this group' : issuerLabel(group.issuerName);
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
