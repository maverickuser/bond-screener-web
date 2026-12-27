// The purchase rows and "In plain words" of a bond's cash flows (LLD 4.2; decisions 0012 and 0043),
// under the payments in the row detail's Cash flow section and on the bond page. The text comes from
// `domain/plainWords.ts`, filled with the API's values as sent; nothing is computed here.
import { useId } from 'react';
import {
  plainWords,
  purchaseListLabel,
  purchaseRows,
  sumsAreSound,
  type PlainWordsSource,
} from '../domain/plainWords';

/** PurchaseSummaryProps hold the details answer whose purchase sums are shown. */
export interface PurchaseSummaryProps {
  readonly detail: PlainWordsSource;
  /**
   * heading is the level of the two headings: h3 under the bond page's h2 sections, h2 in a row
   * detail, which has no h2 above them (heading levels increase by one).
   */
  readonly heading: 'h2' | 'h3';
}

/** PlainWords renders the section "In plain words" with one paragraph per sentence. */
function PlainWords({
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
export function PurchaseSummary({ detail, heading: Heading }: PurchaseSummaryProps) {
  const listId = useId();
  return (
    <div className="purchase-summary">
      <Heading id={listId}>{purchaseListLabel(detail.cashFlows)}</Heading>
      <dl className="purchase-rows" aria-labelledby={listId}>
        {purchaseRows(detail.cashFlows, sumsAreSound(detail)).map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <PlainWords detail={detail} heading={Heading} />
    </div>
  );
}
