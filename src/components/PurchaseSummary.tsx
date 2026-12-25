// The purchase rows and "In plain words" of a bond (decision 0012; LLD 4.2): together under the
// payments in the row detail's Cash flow section; on the bond page the rows are under the payments
// and "In plain words" is near the top (decision 0013). The text comes from
// `domain/plainWords.ts`, filled with the API's values as sent; nothing is computed here.
import { useId } from 'react';
import { plainWords, purchaseListLabel, purchaseRows } from '../domain/plainWords';
import { MISMATCH_CAVEAT } from '../domain/scheduleRepair';
import type { BondDetailView } from '../domain/viewTypes';

/** PurchaseSummaryProps hold the details answer whose purchase sums are shown. */
export interface PurchaseSummaryProps {
  readonly detail: Pick<BondDetailView, 'bond' | 'cashFlows' | 'lastTradeAgeDays'>;
  /**
   * heading is the level of the two headings: h3 under the bond page's h2 sections, h2 in a row
   * detail, which has no h2 above them (heading levels increase by one).
   */
  readonly heading: 'h2' | 'h3';
  /** words is false on the bond page, which shows "In plain words" near its top instead. */
  readonly words?: boolean;
}

/** PlainWords renders the section "In plain words" with one paragraph per sentence. */
export function PlainWords({
  detail,
  heading: Heading,
}: Pick<PurchaseSummaryProps, 'detail' | 'heading'>) {
  const wordsId = useId();
  return (
    <section className="plain-words" aria-labelledby={wordsId}>
      <Heading id={wordsId}>In plain words</Heading>
      {plainWords(detail).map((sentence) => (
        <p key={sentence}>{sentence}</p>
      ))}
    </section>
  );
}

/**
 * PurchaseSummary renders the list "For N bonds" with You pay, Total you receive and You earn, then
 * a section "In plain words" with one paragraph per sentence.
 */
export function PurchaseSummary({ detail, heading: Heading, words = true }: PurchaseSummaryProps) {
  const listId = useId();
  return (
    <div className="purchase-summary">
      <Heading id={listId}>{purchaseListLabel(detail.cashFlows)}</Heading>
      <dl className="purchase-rows" aria-labelledby={listId}>
        {purchaseRows(detail.cashFlows).map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      {detail.bond.scheduleNote?.status === 'MISMATCH' && detail.cashFlows.youReceive !== null && (
        <p className="schedule-caveat">{MISMATCH_CAVEAT}</p>
      )}
      {words && <PlainWords detail={detail} heading={Heading} />}
    </div>
  );
}
