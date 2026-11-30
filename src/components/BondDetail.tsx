// A bond's row detail (LLD 4.2, AC-7, AC-13): every AC-13 field, every agency's current rating, the
// recorded default with each agency rating it D, and "Not on record" for fields with no source.
import { agencyText, defaultNotes, ratingText } from '../domain/cells';
import { formatDate, formatNumber, formatRupees, NOT_ON_RECORD } from '../domain/format';
import { BACKING_LABELS, ISSUER_TYPE_LABELS, REPAYMENT_PRIORITY_LABELS } from '../domain/labels';
import type { BondView } from '../domain/viewTypes';

/** BondDetailProps describe the bond whose detail is shown and the id of the detail element. */
export interface BondDetailProps {
  readonly bond: BondView;
  readonly id: string;
}

/** Field renders one labelled value of the detail. */
function Field({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="detail-field">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/**
 * BondDetail renders the detail as a description list: ISIN, BSE scrip code, the lead rating with
 * its agency, date and outlook, then every agency's current rating; backing, repayment priority,
 * issuer type; the last day's volume, price date, price and face value; income per ₹1 lakh face
 * value; "Default on record" naming each agency rating it D; and "Not on record" for NSE symbol,
 * BSE security name and outstanding principal, which have no source in v1 (AC-7).
 */
export function BondDetail({ bond, id }: BondDetailProps) {
  const lead = bond.rating;
  const notes = defaultNotes(bond);
  return (
    <div className="bond-detail" id={id}>
      <dl>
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
        <Field label="Last-day volume" value={formatNumber(bond.lastTrade.tradedVolume)} />
        <Field label="Last price date" value={formatDate(bond.lastTrade.tradeDate)} />
        <Field label="Price of one bond" value={formatRupees(bond.lastTrade.closePrice)} />
        <Field label="Face value" value={formatRupees(bond.lastTrade.faceValue)} />
        <Field
          label="Income per ₹1 lakh face value / yr"
          value={formatRupees(bond.incomePerLakhFaceValuePerYear)}
        />
        <Field label="NSE symbol" value={NOT_ON_RECORD} />
        <Field label="BSE security name" value={NOT_ON_RECORD} />
        <Field label="Outstanding principal" value={NOT_ON_RECORD} />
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
    </div>
  );
}
