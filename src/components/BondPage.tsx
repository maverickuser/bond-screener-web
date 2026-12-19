// A bond's own page (decision 0006, DPS decision 0014): a sticky bar with the section links, the
// key dates, the How to buy card and every detail field, the security cover and collateral, the
// trading table beside the issuer's other bonds, the cash-flow table for a number of bonds, and the
// issuer's bonds. Every amount, sum and product comes from the API; the page formats them.
import { useId, type ReactNode } from 'react';
import {
  bondHref,
  issuerHref,
  MAX_QUANTITY,
  PAYMENT_KIND_LABELS,
  TRADING_PERIOD_LABELS,
} from '../domain/bondPage';
import {
  formatDate,
  formatNumber,
  formatPercent,
  formatRupees,
  NOT_ON_RECORD,
} from '../domain/format';
import { outstandingFaceValueText } from '../domain/faceValue';
import { maturedLine, priceAgeLine, thinTradingLine } from '../domain/priceAge';
import type { AmountsView, BondDetailView, BondPageView } from '../domain/viewTypes';
import { BondDetail, type HowToBuyLines } from './BondDetail';
import { PurchaseSummary } from './PurchaseSummary';
import { RatingPill } from './RatingPill';

/** BondPageStatus is the state of the details call: loading, loaded, no such bond, or failed. */
export type BondPageStatus = 'loading' | 'loaded' | 'notFound' | 'error';

/** BondPageProps hold the details and the issuer's bonds as the API sent them, and the handlers. */
export interface BondPageProps {
  readonly isin: string;
  readonly status: BondPageStatus;
  /** detail is the last details answer, kept while a new quantity loads. */
  readonly detail: BondDetailView | null;
  /** quantityText is the number-of-bonds box as typed. */
  readonly quantityText: string;
  /** quantityValid says whether quantityText is a whole number from 1 to MAX_QUANTITY. */
  readonly quantityValid: boolean;
  readonly onQuantityChange: (text: string) => void;
  readonly onRetry: () => void;
  /** issuerBonds is the first page of the issuer's bonds by maturity, or null until it loads. */
  readonly issuerBonds: BondPageView | null;
  /** issuerFailed is true when the issuer's bonds could not be loaded. */
  readonly issuerFailed?: boolean;
  /** onIssuerRetry asks for the issuer's bonds again. */
  readonly onIssuerRetry?: () => void;
  readonly copyText?: ((text: string) => Promise<void>) | undefined;
  /** liquidity is the liquidity chart (decision 0007), shown in the Trading section. */
  readonly liquidity?: ReactNode;
}

/** SECTIONS are the page's sections in order: their element ids and link text. */
export const SECTIONS = [
  { id: 'bond-facts', label: 'Overview' },
  { id: 'bond-security', label: 'Security' },
  { id: 'bond-trading', label: 'Trading' },
  { id: 'bond-cash-flows', label: 'Cash flows' },
  { id: 'bond-issuer', label: 'Issuer’s bonds' },
] as const;

/** Section renders one titled section of the page. */
function Section({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="bond-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

/** StickyBar renders the back link, the bond's name and key figures, and the section links. */
function StickyBar({
  detail,
  isin,
}: {
  readonly detail: BondDetailView | null;
  readonly isin: string;
}) {
  const bond = detail?.bond ?? null;
  return (
    <header className="bond-bar">
      <a className="bond-back" href="/">
        ← All bonds
      </a>
      <div className="bond-bar-title">
        <h1>{bond?.issuerName ?? (bond === null ? isin : NOT_ON_RECORD)}</h1>
        {bond !== null && (
          // A row that may scroll sideways (just above the phone breakpoint) is a Tab stop, so
          // keyboard users can scroll it
          <p className="bond-bar-figures" tabIndex={0} role="group" aria-label="Key figures">
            <span>{bond.isin}</span>
            <RatingPill rating={bond.rating} />
            <span>Coupon {formatPercent(bond.couponRate)}</span>
            <span>Matures {formatDate(bond.redemptionDate)}</span>
            <span>Price {formatRupees(bond.lastTrade.closePrice)}</span>
          </p>
        )}
      </div>
      {detail !== null && (
        <nav className="bond-sections" aria-label="Sections">
          <ul>
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.label}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

/** SecuritySection renders the security cover and the recorded collateral assets. */
function SecuritySection({ detail }: { readonly detail: BondDetailView }) {
  const cover = detail.securityCover;
  return (
    <Section id="bond-security" title="Security and collateral">
      <dl className="bond-fields">
        <div className="detail-field">
          <dt>Security cover</dt>
          <dd>
            {cover === null || cover.value === null
              ? NOT_ON_RECORD
              : `${formatPercent(cover.value)}${cover.basis === null ? '' : ` of ${cover.basis}`}`}
          </dd>
        </div>
      </dl>
      {detail.collateralAssets.length === 0 ? (
        <p>No collateral asset on record</p>
      ) : (
        <ul className="bond-collateral">
          {detail.collateralAssets.map((asset, index) => (
            <li key={index}>
              <strong>{asset.assetType ?? NOT_ON_RECORD}</strong>
              {asset.description !== null && <span>: {asset.description}</span>}
              {asset.remarks !== null && (
                <span className="bond-collateral-note"> ({asset.remarks})</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** TradingSection renders the units traded per period by the bond and by all its issuer's bonds. */
function TradingSection({
  detail,
  liquidity,
}: {
  readonly detail: BondDetailView;
  readonly liquidity?: ReactNode;
}) {
  const count = detail.trading.issuerBondCount;
  return (
    <Section id="bond-trading" title="Trading">
      <table className="bond-table">
        <caption>Bonds traded on BSE up to {formatDate(detail.latestTradeDate)}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">This bond</th>
            <th scope="col">
              {count === null
                ? 'All the issuer’s bonds'
                : `All ${formatNumber(count)} of the issuer’s bonds`}
            </th>
          </tr>
        </thead>
        <tbody>
          {detail.trading.periods.map((period) => (
            <tr key={period.period}>
              <th scope="row">{TRADING_PERIOD_LABELS[period.period]}</th>
              <td>{formatNumber(period.bond)}</td>
              <td>{formatNumber(period.issuer)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {liquidity}
    </Section>
  );
}

/** AmountCells renders the interest, principal and total of one payment or total. */
function AmountCells({ amounts }: { readonly amounts: AmountsView }) {
  return (
    <>
      <td>{formatRupees(amounts.interest)}</td>
      <td>{formatRupees(amounts.principal)}</td>
      <td>{formatRupees(amounts.total)}</td>
    </>
  );
}

/** QUANTITY_HINT explains the number-of-bonds box when its text is not a number the API accepts. */
export const QUANTITY_HINT = `Enter a whole number of bonds from 1 to ${formatNumber(MAX_QUANTITY)}.`;

/**
 * CashFlowSection renders the number-of-bonds box, the future payments for that many bonds, and
 * their purchase rows and "In plain words" (decision 0012).
 */
function CashFlowSection(
  props: Pick<
    BondPageProps,
    'detail' | 'quantityText' | 'quantityValid' | 'onQuantityChange' | 'status'
  > & {
    readonly detail: BondDetailView;
  },
) {
  const { detail, quantityText, quantityValid, onQuantityChange, status } = props;
  const inputId = useId();
  const hintId = useId();
  const flows = detail.cashFlows;
  return (
    <Section id="bond-cash-flows" title="Cash flows">
      <p>
        <label htmlFor={inputId}>Number of bonds</label>{' '}
        <input
          id={inputId}
          className="bond-quantity"
          type="number"
          inputMode="numeric"
          min="1"
          max={String(MAX_QUANTITY)}
          step="1"
          value={quantityText}
          aria-invalid={!quantityValid}
          aria-describedby={quantityValid ? undefined : hintId}
          onChange={(event) => {
            onQuantityChange(event.target.value);
          }}
        />
      </p>
      {!quantityValid && (
        <p className="bond-quantity-hint" id={hintId}>
          {QUANTITY_HINT}
        </p>
      )}
      {flows.payments.length === 0 ? (
        <p>No future payment on record</p>
      ) : (
        // The table scrolls sideways on a phone, so its box is a Tab stop: keyboard users can scroll it
        <div className="bond-cash-flows" tabIndex={0} role="region" aria-label="Payments">
          <table className="bond-table" aria-busy={status === 'loading'}>
            <caption>
              Payments due after {formatDate(detail.asOfDate)} for {formatNumber(flows.quantity)}{' '}
              {flows.quantity === 1 ? 'bond' : 'bonds'}, as scheduled with NSDL
            </caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Payment</th>
                <th scope="col">Interest</th>
                <th scope="col">Principal</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {flows.payments.map((payment, index) => (
                <tr key={`${payment.dueDate}-${payment.kind}-${index}`}>
                  <td>{formatDate(payment.dueDate)}</td>
                  <td>{PAYMENT_KIND_LABELS[payment.kind]}</td>
                  <AmountCells amounts={payment.forQuantity} />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  Total of these payments
                </th>
                <AmountCells amounts={flows.totalForQuantity} />
              </tr>
              <tr>
                <th scope="row" colSpan={2}>
                  Per bond
                </th>
                <AmountCells amounts={flows.totalPerBond} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <PurchaseSummary detail={detail} heading="h3" />
    </Section>
  );
}

/** IssuerSection lists the issuer's bonds by maturity, this one marked, with a link to all of them. */
function IssuerSection({
  detail,
  issuerBonds,
  issuerFailed,
  onIssuerRetry,
}: {
  readonly detail: BondDetailView;
  readonly issuerBonds: BondPageView | null;
  readonly issuerFailed: boolean;
  readonly onIssuerRetry: () => void;
}) {
  const name = detail.bond.issuerName;
  return (
    <Section id="bond-issuer" title="Bonds from this issuer">
      {name === null ? (
        <p>No issuer name on record</p>
      ) : issuerBonds === null ? (
        issuerFailed ? (
          <p role="alert">
            The issuer’s bonds could not be loaded.{' '}
            <button type="button" onClick={onIssuerRetry}>
              Try again
            </button>
          </p>
        ) : (
          <p>Loading the issuer’s bonds…</p>
        )
      ) : (
        <>
          <ul className="bond-issuer-list">
            {issuerBonds.items.map((bond) =>
              bond.isin === detail.bond.isin ? (
                <li key={bond.isin} aria-current="page">
                  <strong>{bond.isin}</strong> (this bond) · {formatPercent(bond.couponRate)} ·
                  matures {formatDate(bond.redemptionDate)}
                </li>
              ) : (
                <li key={bond.isin}>
                  <a href={bondHref(bond.isin)}>{bond.isin}</a> · {formatPercent(bond.couponRate)} ·
                  matures {formatDate(bond.redemptionDate)}
                </li>
              ),
            )}
          </ul>
          <p>
            <a href={issuerHref(name)}>See all of {name}’s bonds in the screener</a>
          </p>
        </>
      )}
    </Section>
  );
}

/** howToBuyLines fills the How to buy card's lines from the details response as sent (decision 0012). */
function howToBuyLines(detail: BondDetailView): HowToBuyLines {
  return {
    priceAge: priceAgeLine(detail),
    matured: maturedLine(detail.bond),
    thinTrading: thinTradingLine(detail),
  };
}

/** BondPage renders the bar, then the loading, not-found or error state, or every section. */
export function BondPage(props: BondPageProps) {
  const { isin, status, detail, issuerBonds, onRetry, copyText } = props;
  let body: ReactNode;
  if (status === 'notFound') {
    body = (
      <p className="bond-state" role="status">
        No bond with ISIN {isin} is in the screener. <a href="/">Back to all bonds</a>
      </p>
    );
  } else if (detail === null) {
    body =
      status === 'error' ? (
        <p className="bond-state" role="alert">
          The bond could not be loaded.{' '}
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        </p>
      ) : (
        <p className="bond-state" role="status">
          Loading the bond…
        </p>
      );
  } else {
    body = (
      <>
        {status === 'error' && (
          <p className="bond-state" role="alert">
            The cash flows for this number of bonds could not be loaded.{' '}
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          </p>
        )}
        <Section id="bond-facts" title="Overview">
          <dl className="bond-fields">
            <div className="detail-field">
              <dt>Issuer</dt>
              <dd>{detail.bond.issuerName ?? NOT_ON_RECORD}</dd>
            </div>
            <div className="detail-field">
              <dt>Coupon</dt>
              <dd>{formatPercent(detail.bond.couponRate)}</dd>
            </div>
            <div className="detail-field">
              <dt>Issue date</dt>
              <dd>{formatDate(detail.issueDate)}</dd>
            </div>
            <div className="detail-field">
              <dt>Maturity date</dt>
              <dd>{formatDate(detail.bond.redemptionDate)}</dd>
            </div>
          </dl>
          <BondDetail
            bond={detail.bond}
            id="bond-detail"
            copyText={copyText}
            pageLink={false}
            outstandingFaceValue={outstandingFaceValueText(detail)}
            howToBuyLines={howToBuyLines(detail)}
          />
        </Section>
        <SecuritySection detail={detail} />
        <TradingSection detail={detail} liquidity={props.liquidity} />
        <CashFlowSection {...props} detail={detail} />
        <IssuerSection
          detail={detail}
          issuerBonds={issuerBonds}
          issuerFailed={props.issuerFailed ?? false}
          onIssuerRetry={props.onIssuerRetry ?? onRetry}
        />
      </>
    );
  }
  return (
    <div className="bond-page">
      <StickyBar detail={detail} isin={isin} />
      <main className="bond-main">{body}</main>
    </div>
  );
}
