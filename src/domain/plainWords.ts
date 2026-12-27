// The purchase rows and "In plain words" of a bond's cash flows (LLD 3.1, 4.2; decision 0012): the
// templates of "Derived values: wording", filled with the API's purchase sums, last trade and dates
// as sent. Each template is chosen by a null, a boolean, an enum or an empty list; a smaller return
// is shown from `youGetBack` (LESS and by), never by negating `youEarn`. Nothing here adds,
// subtracts, compares two API values or reads the clock.
import { hasRepairs, MISMATCH_CAVEAT } from './scheduleRepair';
import { formatDate, formatMonth, formatNumber, formatRupees, NOT_ON_RECORD } from './format';
import { daysAgoText, maturedLine } from './priceAge';
import type { BondDetailView } from './viewTypes';

/** CashFlowsView is the cash flows of one details answer. */
type CashFlowsView = BondDetailView['cashFlows'];

/** PurchaseRow is one row of the purchase list: its label and its value as text. */
export interface PurchaseRow {
  readonly label: 'You pay' | 'Total you receive' | 'You earn';
  readonly value: string;
}

/**
 * bondsText gives the API's number of bonds as "1 bond" or "N bonds"; choosing the word form is
 * formatting (LLD 1).
 */
export function bondsText(quantity: number): string {
  return quantity === 1 ? '1 bond' : `${formatNumber(quantity)} bonds`;
}

/** purchaseListLabel is the purchase list's label, "For {bonds}". */
export function purchaseListLabel(cashFlows: Pick<CashFlowsView, 'quantity'>): string {
  return `For ${bondsText(cashFlows.quantity)}`;
}

/** youEarnText is the You earn value, chosen by `youGetBack`'s enum, or "Not on record" without it. */
function youEarnText(youGetBack: CashFlowsView['youGetBack']): string {
  if (youGetBack === null) {
    return NOT_ON_RECORD;
  }
  switch (youGetBack.comparedWithYouPay) {
    case 'MORE':
      return formatRupees(youGetBack.by);
    case 'LESS':
      // U+2212 is template text chosen by LESS; the API's amount is never negated
      return `\u2212${formatRupees(youGetBack.by)}`;
    case 'SAME':
      return '₹0.00';
  }
}

/**
 * purchaseRows returns You pay ("about ₹…"), Total you receive and You earn from the API's purchase
 * sums, each with LLD 4.2's text when the API sent null.
 */
export function purchaseRows(
  cashFlows: Pick<CashFlowsView, 'youPay' | 'youReceive' | 'youGetBack'>,
): readonly PurchaseRow[] {
  return [
    {
      label: 'You pay',
      value:
        cashFlows.youPay === null
          ? `${NOT_ON_RECORD}: no trade price`
          : `about ${formatRupees(cashFlows.youPay)}`,
    },
    { label: 'Total you receive', value: formatRupees(cashFlows.youReceive) },
    { label: 'You earn', value: youEarnText(cashFlows.youGetBack) },
  ];
}

/** PlainWordsSource is what the "In plain words" sentences read from one details answer. */
export type PlainWordsSource = Pick<BondDetailView, 'bond' | 'cashFlows' | 'lastTradeAgeDays'>;

/** payText is sentence 1: what you pay at the last traded price, or that it is not known. */
function payText({ bond, cashFlows, lastTradeAgeDays }: PlainWordsSource): string {
  if (cashFlows.youPay === null) {
    return 'There is no trade price on record for this bond, so what you would pay today is not known.';
  }
  const trade = bond.lastTrade;
  const age = lastTradeAgeDays === null ? '' : ` (${daysAgoText(lastTradeAgeDays)})`;
  return `Today, you pay about ${formatRupees(cashFlows.youPay)} for ${bondsText(cashFlows.quantity)}, at the last traded price of ${formatRupees(trade.closePrice)} on ${formatDate(trade.tradeDate)}${age}.`;
}

/** receiveText is sentence 2: what you receive and its split, or why it is not known. */
function receiveText({ bond, cashFlows }: PlainWordsSource): string {
  if (cashFlows.youReceive === null) {
    return cashFlows.payments.length === 0
      ? 'No future payment of this bond is on record, so what you would receive is not known.'
      : 'Some payments of this bond have no amount on record, so what you would receive in all is not known.';
  }
  const them = cashFlows.quantity === 1 ? 'it' : 'them';
  const until = bond.redemptionDate === null ? 'the last payment' : formatDate(bond.redemptionDate);
  const source = hasRepairs(cashFlows.payments)
    ? 'from the payments still due, including the repairs marked in the schedule.'
    : 'from the payments on record that are still due.';
  const text = `If you hold ${them} until ${until}, you receive ${formatRupees(cashFlows.youReceive)} in all ${source}`;
  const { interest, principal } = cashFlows.totalForQuantity;
  if (interest === null || principal === null) {
    return withCaveat(text, bond);
  }
  return withCaveat(
    `${text} Of that, ${formatRupees(interest)} is interest and ${formatRupees(principal)} is face value paid back.`,
    bond,
  );
}

/** withCaveat adds the mismatch caveat to a sentence worked out from a schedule that differs. */
function withCaveat(sentence: string, bond: PlainWordsSource['bond']): string {
  return bond.scheduleNote?.status === 'MISMATCH' ? `${sentence} ${MISMATCH_CAVEAT}` : sentence;
}

/** getBackText is sentence 3, chosen by `youGetBack`'s enum, or null without it. */
function getBackText(youGetBack: CashFlowsView['youGetBack']): string | null {
  if (youGetBack === null) {
    return null;
  }
  switch (youGetBack.comparedWithYouPay) {
    case 'MORE':
      return `You get back more than you paid, by about ${formatRupees(youGetBack.by)}.`;
    case 'LESS':
      return `You get back less than you paid, by about ${formatRupees(youGetBack.by)}.`;
    case 'SAME':
      return 'You get back about what you paid.';
  }
}

/** CAVEAT is sentence 4, shown whenever the API sent `youPay`. */
export const PLAIN_WORDS_CAVEAT =
  'This uses the last traded price. The price you pay may differ, the seller may add interest built up since the last payment, and each payment goes to whoever holds the bond on its record date.';

/**
 * plainWords returns the "In plain words" sentences in LLD 4.2's order, one paragraph each: the
 * matured sentence when `bond.matured`, what you pay, what you receive, how that compares, and the
 * caveat when `youPay` was sent. Sentences that do not apply are left out.
 */
export function plainWords(detail: PlainWordsSource): readonly string[] {
  const getBack = getBackText(detail.cashFlows.youGetBack);
  const sentences = [
    maturedLine(detail.bond),
    payText(detail),
    receiveText(detail),
    getBack === null ? null : withCaveat(getBack, detail.bond),
    detail.cashFlows.youPay === null ? null : PLAIN_WORDS_CAVEAT,
  ];
  return sentences.filter((sentence): sentence is string => sentence !== null);
}

/** LEAD_NOTE qualifies the lead sentence: it is not a promise. */
export const LEAD_NOTE =
  'At the last traded price, if you hold to maturity and every payment is made. The seller may add interest built up since the last payment.';

/**
 * leadSentence is the bond page's first sentence (decision 0043), "Pay about ₹X for 1 bond and
 * receive ₹Y by May 2029.", from the API's `youPay`, `youReceive`, quantity and redemption date. It
 * is null, and the page shows nothing, when the API sent either sum or the date as null, or the bond
 * has matured, has a default on record or a schedule that differs from its terms.
 */
export function leadSentence(detail: Pick<BondDetailView, 'bond' | 'cashFlows'>): string | null {
  const { bond, cashFlows } = detail;
  if (
    cashFlows.youPay === null ||
    cashFlows.youReceive === null ||
    bond.redemptionDate === null ||
    bond.matured ||
    bond.defaultOnRecord ||
    bond.scheduleNote?.status === 'MISMATCH'
  ) {
    return null;
  }
  return `Pay about ${formatRupees(cashFlows.youPay)} for ${bondsText(cashFlows.quantity)} and receive ${formatRupees(cashFlows.youReceive)} by ${formatMonth(bond.redemptionDate)}.`;
}
