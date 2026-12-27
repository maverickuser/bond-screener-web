// A bond's detail (LLD 4.2, AC-7, AC-13), in a row or on the bond's page. In a row (decision 0008,
// the reference design's row expansion): every AC-13 field, the Cash flow section, every agency's
// current rating and a "View full details" link to the bond's page. On the page: the How to buy
// card (decision 0003) first, with the price-age, matured and thin-trading lines (decision 0012),
// then the same fields with the outstanding face value, and the ratings. Both show the recorded
// default with each agency rating it D, and "Not on record" for fields with no source.
import { useId, useState, type ReactNode } from 'react';
import { agencyText, defaultNotes, ratingText } from '../domain/cells';
import {
  formatDate,
  formatFaceValue,
  formatNumber,
  formatRupees,
  NOT_ON_RECORD,
} from '../domain/format';
import { sharesListedText, taxTreatmentText, type BondFieldRow } from '../domain/bondFields';
import { bondHref } from '../domain/bondPage';
import type { FaceValueText } from '../domain/faceValue';
import { mayBeRestricted } from '../domain/howToBuy';
import type { PriceAgeLine } from '../domain/priceAge';
import type { YieldRow } from '../domain/yield';
import { BACKING_LABELS, ISSUER_TYPE_LABELS, REPAYMENT_PRIORITY_LABELS } from '../domain/labels';
import type { BondView } from '../domain/viewTypes';

/**
 * HowToBuyLines are the How to buy card's lines from the bond page's details response (decision
 * 0012), as the domain fills them, each null when absent.
 */
export interface HowToBuyLines {
  readonly priceAge: PriceAgeLine | null;
  readonly matured: string | null;
  readonly thinTrading: string | null;
  /** traded is the month's traded units; its link goes to the page's Trading section. */
  readonly traded?: string | null;
}

/** BondDetailProps describe the bond whose detail is shown and the id of the detail element. */
export interface BondDetailProps {
  /** listQuery is the list's canonical query, carried by "View full details" (decision 0018). */
  readonly listQuery?: string | undefined;
  readonly bond: BondView;
  readonly id: string;
  /** copyText writes text to the clipboard; without it the card has no Copy button. */
  readonly copyText?: ((text: string) => Promise<void>) | undefined;
  /**
   * pageLink is true in a row: the detail ends with the link to the bond's own page (decision 0006)
   * and has no How to buy card, which is on that page (decision 0008). The page sets it false.
   */
  readonly pageLink?: boolean;
  /** cashFlow is the Cash flow section: in a row after the fields, on the page after How to buy. */
  readonly cashFlow?: ReactNode;
  /** security is the page's Security and collateral section, shown after the ratings. */
  readonly security?: ReactNode;
  /** leadFields are fields the page shows before the others, such as the issue date. */
  readonly leadFields?: readonly { readonly label: string; readonly value: string }[];
  /** outstandingFaceValue is the page's field text from `outstandingFaceValueText`; a row has none. */
  readonly outstandingFaceValue?: FaceValueText | undefined;
  /** yieldRows are the page's yield rows from `yieldDetailRows`, after the outstanding face value. */
  readonly yieldRows?: readonly YieldRow[] | undefined;
  /** fieldRows are the page's rows from `bondFieldRows`, after the yield rows (decision 0018). */
  readonly fieldRows?: readonly BondFieldRow[] | undefined;
  /** howToBuyLines are the page's How to buy lines; a row has no How to buy card. */
  readonly howToBuyLines?: HowToBuyLines | undefined;
}

/** FULL_DETAILS_LABEL is the row detail's link to the bond's page, as in the reference design. */
export const FULL_DETAILS_LABEL = 'View full details →';

/** COPY_LABELS are the Copy button's text before a copy, after it worked and after it failed. */
export const COPY_LABELS = {
  idle: 'Copy ISIN',
  copied: 'Copied',
  failed: 'Copy failed: select the ISIN and copy it',
} as const;

/** CopyButton copies the ISIN and then says whether the copy worked. */
function CopyButton({
  isin,
  copyText,
}: {
  readonly isin: string;
  readonly copyText: (text: string) => Promise<void>;
}) {
  const [state, setState] = useState<keyof typeof COPY_LABELS>('idle');
  return (
    <button
      type="button"
      className="copy-button"
      onClick={() => {
        copyText(isin).then(
          () => {
            setState('copied');
          },
          () => {
            setState('failed');
          },
        );
      }}
    >
      {COPY_LABELS[state]}
    </button>
  );
}

/** RESTRICTED_NOTE warns that a bond may have a higher minimum or a restricted set of buyers. */
export const RESTRICTED_NOTE =
  'Some bonds of this kind have a higher minimum or are restricted to certain investors. Check with your broker before you order.';

/**
 * HowToBuy renders the card: where to buy, the ISIN with its Copy button, the minimum of one bond
 * at about its last traded price, the price-age line (emphasised on the warning palette when the
 * API marks the price stale), the matured and thin-trading lines on the warning palette, the advice
 * to place a limit order, and, for a face value of ₹10 lakh or more or a subordinated bond, the
 * restricted-issue note. Prices, dates and ages are formatted as sent.
 */
function HowToBuy({
  bond,
  copyText,
  howToBuyLines,
}: Pick<BondDetailProps, 'bond' | 'copyText' | 'howToBuyLines'>) {
  const priceAge = howToBuyLines?.priceAge ?? null;
  const matured = howToBuyLines?.matured ?? null;
  const thinTrading = howToBuyLines?.thinTrading ?? null;
  const traded = howToBuyLines?.traded ?? null;
  const titleId = useId();
  const price = bond.lastTrade.closePrice;
  return (
    <section className="how-to-buy bond-card-panel" id="bond-buy" aria-labelledby={titleId}>
      <h2 id={titleId}>How to buy</h2>
      <p>Listed bond. Buy it on the exchange through your broker.</p>
      <p>
        ISIN <strong className="how-to-buy-isin">{bond.isin}</strong>{' '}
        {copyText !== undefined && <CopyButton isin={bond.isin} copyText={copyText} />}
      </p>
      <p>
        {price === null
          ? 'Minimum: 1 bond.'
          : `Minimum: 1 bond, about ${formatRupees(price)} at its last trade on ${formatDate(bond.lastTrade.tradeDate)}.`}
      </p>
      {priceAge !== null &&
        (priceAge.emphasised ? (
          <p className="how-to-buy-note how-to-buy-price-age">
            <strong>{priceAge.text}</strong>
          </p>
        ) : (
          <p className="how-to-buy-price-age">{priceAge.text}</p>
        ))}
      {matured !== null && <p className="how-to-buy-note how-to-buy-matured">{matured}</p>}
      {traded !== null && (
        <p className="how-to-buy-traded">
          {traded} <a href="#bond-trading">See the trend</a>
        </p>
      )}
      {thinTrading !== null && <p className="how-to-buy-note how-to-buy-thin">{thinTrading}</p>}
      <p>
        Search for this ISIN in your broker&apos;s app and place a <strong>limit order</strong>, so
        you don&apos;t pay more than you intend.
      </p>
      {mayBeRestricted(bond) && <p className="how-to-buy-note">{RESTRICTED_NOTE}</p>}
    </section>
  );
}

/** Field renders one labelled value of the detail, with any further lines under it. */
function Field({
  label,
  value,
  sub = null,
}: {
  readonly label: string;
  readonly value: string;
  readonly sub?: string | readonly string[] | null;
}) {
  const lines = typeof sub === 'string' ? [sub] : (sub ?? []);
  return (
    <div className="detail-field">
      <dt>{label}</dt>
      <dd>
        {value}
        {lines.map((line, index) => (
          <span key={index} className="detail-field-sub">
            {line}
          </span>
        ))}
      </dd>
    </div>
  );
}

/**
 * BondDetail renders, on the page only, the How to buy card, then the detail as a description list: ISIN, BSE scrip code, the lead rating with
 * its agency, date and outlook, then every agency's current rating; backing, repayment priority,
 * issuer type; the last day's volume, price date, price and face value; income per ₹1 lakh face
 * value; on the page, the outstanding face value from `outstandingFaceValue` (a row has none:
 * list rows carry no outstanding face value, decision 0012); "Default on record" naming each agency
 * rating it D. A row also shows the BSE short name, the industry when sent, the tax treatment and
 * the issuer's shares; the page shows instead the fields of `fieldRows` as sent (decision 0018).
 */
export function BondDetail({
  bond,
  id,
  copyText,
  pageLink = true,
  cashFlow,
  outstandingFaceValue,
  yieldRows = [],
  fieldRows = [],
  howToBuyLines,
  security,
  leadFields = [],
  listQuery,
}: BondDetailProps) {
  const lead = bond.rating;
  const notes = defaultNotes(bond);
  const fields = (
    <>
      <dl>
        {leadFields.map((field) => (
          <Field key={field.label} label={field.label} value={field.value} />
        ))}
        <Field label="ISIN" value={bond.isin} />
        <Field label="BSE scrip code" value={bond.bseScripCode ?? NOT_ON_RECORD} />
        <Field label="Rating" value={ratingText(lead)} />
        <Field label="Rating agency" value={lead === null ? NOT_ON_RECORD : agencyText(lead)} />
        <Field label="Rating date" value={formatDate(lead?.ratingDate ?? null)} />
        <Field label="Outlook" value={lead?.outlook ?? NOT_ON_RECORD} />
        <Field label="Security" value={BACKING_LABELS[bond.backing]} />
        <Field
          label="Repayment priority"
          value={REPAYMENT_PRIORITY_LABELS[bond.repaymentPriority]}
        />
        <Field label="Issuer type" value={ISSUER_TYPE_LABELS[bond.issuerType]} />
        <Field
          label="Credit enhancement"
          value={
            bond.creditEnhanced ? 'Yes: a current rating is marked CE or SO' : 'None on record'
          }
        />
        <Field label="Last-day volume" value={formatNumber(bond.lastTrade.tradedVolume)} />
        <Field label="Last price date" value={formatDate(bond.lastTrade.tradeDate)} />
        <Field label="Price of one bond" value={formatRupees(bond.lastTrade.closePrice)} />
        <Field label="Face value" value={formatFaceValue(bond.lastTrade.faceValue)} />
        <Field
          label="Income per ₹1 lakh face value / yr"
          value={formatRupees(bond.incomePerLakhFaceValuePerYear)}
        />
        {pageLink && (
          <>
            <Field label="BSE short name" value={bond.bseShortName ?? NOT_ON_RECORD} />
            {bond.industry !== null && <Field label="Industry" value={bond.industry} />}
            <Field label="Tax treatment" value={taxTreatmentText(bond.taxTreatment)} />
            <Field label="Issuer's shares" value={sharesListedText(bond.sharesListed)} />
          </>
        )}
        {outstandingFaceValue !== undefined && (
          <Field
            label="Outstanding face value"
            value={outstandingFaceValue.main}
            sub={outstandingFaceValue.sub}
          />
        )}
        {yieldRows.map((row) => (
          <Field key={row.label} label={row.label} value={row.value} />
        ))}
        {fieldRows.map((row, index) => (
          // Guarantors share a label, so the key carries the position
          <Field key={`${index}-${row.label}`} label={row.label} value={row.value} sub={row.sub} />
        ))}
      </dl>
      {bond.defaultOnRecord && (
        <div className="detail-default">
          <p>Default on record</p>
          <ul>
            {notes.map((note, index) => (
              <li key={`${index}-${note}`}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
  const ratings = (
    <>
      {bond.ratings.length === 0 ? (
        <p>No agency rating on record</p>
      ) : (
        <table className="detail-ratings">
          <caption>Every agency&apos;s current rating</caption>
          <thead>
            <tr>
              <th scope="col">Agency</th>
              <th scope="col">Rating</th>
              <th scope="col">Rated on</th>
              <th scope="col">Outlook</th>
            </tr>
          </thead>
          <tbody>
            {bond.ratings.map((rating, index) => (
              <tr key={`${rating.agency}-${index}`}>
                <td>{agencyText(rating)}</td>
                <td>{ratingText(rating)}</td>
                <td>{formatDate(rating.ratingDate)}</td>
                <td>{rating.outlook ?? NOT_ON_RECORD}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
  if (!pageLink) {
    // The bond's page: one card or accordion per section, in the order of its tabs
    return (
      <div className="bond-detail bond-detail-page" id={id}>
        <HowToBuy bond={bond} copyText={copyText} howToBuyLines={howToBuyLines} />
        {cashFlow}
        <section className="bond-card-panel" id="bond-ratings" aria-labelledby={`${id}-ratings`}>
          <h2 id={`${id}-ratings`}>Ratings</h2>
          {ratings}
        </section>
        {security}
        <section className="bond-card-panel" id="bond-details" aria-labelledby={`${id}-details`}>
          <h2 id={`${id}-details`}>Bond details</h2>
          {fields}
        </section>
      </div>
    );
  }
  return (
    <div className="bond-detail" id={id}>
      {fields}
      {cashFlow}
      {ratings}
      <a className="full-details" href={bondHref(bond.isin, listQuery)}>
        {FULL_DETAILS_LABEL}
      </a>
    </div>
  );
}
