// A bond's own page (decisions 0006, 0013 and 0043, DPS decision 0014): a sticky bar with section
// tabs, the name, a one-sentence summary and the key figures, then cards and accordions: the cash
// flows for a number of bonds, bond details, How to buy, ratings, security and collateral, trading
// and the issuer's bonds. Every amount, sum and product comes from the API; the page formats them.
import { hasRepairs } from '../domain/scheduleRepair';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { bondFieldRows, optionFlag } from '../domain/bondFields';
import {
  bondHref,
  issuerHref,
  listHref,
  positionText,
  PAYMENT_KIND_LABELS,
  TRADING_PERIOD_LABELS,
} from '../domain/bondPage';
import {
  formatDate,
  formatFaceValue,
  formatNumber,
  formatPercent,
  formatRupees,
  formatTimeLeft,
  NOT_ON_RECORD,
} from '../domain/format';
import { issuerLabel } from '../domain/issuerNames';
import { outstandingFaceValueText } from '../domain/faceValue';
import { agencyText, ratingText } from '../domain/cells';
import type { TopicId } from '../domain/explanations';
import { BACKING_LABELS, INTEREST_FREQUENCY_LABELS } from '../domain/labels';
import { LEAD_NOTE, leadSentence } from '../domain/plainWords';
import { maturedLine, priceAgeLine, thinTradingLine } from '../domain/priceAge';
import { reasonMarkName, yieldDetailRows, ytmKeyFigure, type ReasonMark } from '../domain/yield';
import type {
  AmountsView,
  BondDetailView,
  BondView,
  BondPageView,
  BondPositionView,
  NeighbourView,
} from '../domain/viewTypes';
import { BondDetail, type HowToBuyLines } from './BondDetail';
import { InfoButton } from './InfoButton';
import { InfoMark } from './InfoMark';
import { RepairLabel, ScheduleMark } from './ScheduleRepair';
import { PurchaseSummary } from './PurchaseSummary';
import { QuantityBox } from './QuantityBox';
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
  /** listQuery is the reader's list query (decision 0018), absent for a bare bond link. */
  readonly listQuery?: string | undefined;
  /** position is the bond's place in that list, or null until the API answers. */
  readonly position?: BondPositionView | null;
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

/** SECTIONS are the page's sections in order: their element ids and tab text. */
export const SECTIONS = [
  { id: 'bond-cash-flows', label: 'Cash flows' },
  { id: 'bond-details', label: 'Bond details' },
  { id: 'bond-buy', label: 'How to buy' },
  { id: 'bond-ratings', label: 'Ratings' },
  { id: 'bond-security', label: 'Collateral' },
  { id: 'bond-trading', label: 'Trading' },
  { id: 'bond-issuer', label: 'Other bonds' },
] as const;

/** shownIssuer returns an issuer's readable name, or `missing` without one. */
function shownIssuer(name: string | null, missing: string): string {
  return name === null ? missing : issuerLabel(name);
}

/** Section renders one titled card of the page. */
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
    <section className="bond-section bond-card-panel" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {children}
    </section>
  );
}

/** Accordion renders a section whose body opens and closes under its title. */
function Accordion({
  id,
  title,
  hint,
  open = false,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly hint: string;
  readonly open?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section className="bond-section bond-accordion" id={id} aria-labelledby={`${id}-title`}>
      <details open={open}>
        <summary>
          <h2 id={`${id}-title`}>{title}</h2>
          <span className="bond-hint">{hint}</span>
        </summary>
        <div className="bond-accordion-body">{children}</div>
      </details>
    </section>
  );
}

/**
 * useCurrentSection returns the id of the section to mark and a function for a chosen tab. The mark
 * is the last section whose top has scrolled up to the sticky bar, the first one before that. At the
 * foot of the page, which the last sections cannot scroll past, it is the chosen tab's section, or
 * the last section. It reads the layout only.
 */
function useCurrentSection(ready: boolean): [string, (id: string) => void] {
  const [current, setCurrent] = useState<string>(SECTIONS[0].id);
  const chosen = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) {
      return undefined;
    }
    function onScroll(): void {
      const root = document.documentElement;
      if (root.scrollTop > 0 && root.scrollTop + root.clientHeight >= root.scrollHeight - 2) {
        setCurrent(chosen.current ?? SECTIONS.at(-1)?.id ?? SECTIONS[0].id);
        return;
      }
      chosen.current = null;
      let found: string = SECTIONS[0].id;
      for (const { id } of SECTIONS) {
        const element = document.getElementById(id);
        if (element !== null && element.getBoundingClientRect().top < 140) {
          found = id;
        }
      }
      setCurrent(found);
    }
    document.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('scroll', onScroll);
    };
  }, [ready]);
  const choose = useCallback((id: string) => {
    chosen.current = id;
    setCurrent(id);
  }, []);
  return [current, choose];
}

/** openAccordion opens the accordion of the section a tab leads to, so its body is in view. */
function openAccordion(id: string): void {
  document.getElementById(id)?.querySelector(':scope > details')?.setAttribute('open', '');
}

/** StickyBar renders the back link, the bond's name and the section tabs. */
function StickyBar({
  detail,
  isin,
  listQuery,
}: {
  readonly detail: BondDetailView | null;
  readonly isin: string;
  readonly listQuery: string | undefined;
}) {
  const [current, choose] = useCurrentSection(detail !== null);
  const tabs = useRef<HTMLUListElement>(null);
  // On a narrow screen the strip scrolls sideways: keep the marked tab in it, moving nothing else
  useEffect(() => {
    const list = tabs.current;
    const tab = list?.querySelector<HTMLElement>('[aria-current]');
    if (list && tab) {
      list.scrollLeft = tab.offsetLeft - list.offsetLeft;
    }
  }, [current]);
  return (
    <header className="bond-bar">
      <div className="bond-bar-line">
        <a className="bond-back" href={listHref(listQuery)}>
          ← All bonds
        </a>
        <span className="bond-bar-name" aria-hidden="true">
          {shownIssuer(detail?.bond.issuerName ?? null, isin)}
        </span>
      </div>
      {detail !== null && (
        <nav className="bond-sections" aria-label="Sections">
          <ul ref={tabs}>
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={current === section.id ? 'location' : undefined}
                  onClick={() => {
                    openAccordion(section.id);
                    choose(section.id);
                  }}
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

/** Heading renders the bond's name as the page's h1 with its identifying line. */
function Heading({
  detail,
  isin,
}: {
  readonly detail: BondDetailView | null;
  readonly isin: string;
}) {
  const bond = detail?.bond ?? null;
  return (
    <div className="bond-head">
      <h1>{bond === null ? isin : shownIssuer(bond.issuerName, NOT_ON_RECORD)}</h1>
      {detail !== null && detail.names.bondName !== null && (
        <p className="bond-name">{detail.names.bondName}</p>
      )}
      {bond !== null && (
        <p className="bond-meta">
          <span>{bond.isin}</span>
          {bond.bseScripCode !== null && <span>BSE {bond.bseScripCode}</span>}
          <span>{BACKING_LABELS[bond.backing]}</span>
          <span className="bond-meta-rating">
            <RatingPill rating={bond.rating} />
          </span>
        </p>
      )}
    </div>
  );
}

/** NeighbourLink links a neighbour's page, keeping the list, named by the neighbour's issuer. */
function NeighbourLink({
  neighbour,
  listQuery,
  label,
  text,
  className,
}: {
  readonly neighbour: NeighbourView;
  readonly listQuery: string;
  readonly label: 'Previous' | 'Next';
  readonly text: string;
  readonly className: string;
}) {
  return (
    <a
      className={className}
      href={bondHref(neighbour.isin, listQuery)}
      aria-label={`${label}: ${shownIssuer(neighbour.issuerName, NOT_ON_RECORD)}`}
    >
      {text}
    </a>
  );
}

/** ListNav renders Previous, "3 of 779" and Next; nothing without a list or a place in it. */
function ListNav({
  listQuery,
  position,
}: {
  readonly listQuery: string | undefined;
  readonly position: BondPositionView | null;
}) {
  const place = position === null ? null : positionText(position);
  if (listQuery === undefined || position === null || place === null) {
    return null;
  }
  return (
    <nav className="bond-list-nav" aria-label="Bonds in your list">
      {position.previous !== null && (
        <NeighbourLink
          neighbour={position.previous}
          listQuery={listQuery}
          label="Previous"
          text="← Previous"
          className="bond-list-previous"
        />
      )}
      <span className="bond-list-position">{place}</span>
      {position.next !== null && (
        <NeighbourLink
          neighbour={position.next}
          listQuery={listQuery}
          label="Next"
          text="Next →"
          className="bond-list-next"
        />
      )}
    </nav>
  );
}

/** KeyFigure renders one cell of the key figures: a label, its info button, a value and a line. */
function KeyFigure({
  label,
  topic,
  value,
  sub,
  emphasised = false,
  flags = [],
  mark = null,
  shortReason = null,
  schedule,
}: {
  readonly label: string;
  readonly topic: TopicId;
  readonly value: string;
  readonly sub: string | null;
  /** emphasised shows the line under the value in the warning style (an old price). */
  readonly emphasised?: boolean;
  /** flags are further lines under the value: the option flags under the YTM. */
  readonly flags?: readonly string[];
  /** mark is an info mark beside the value, with its button's accessible name. */
  readonly mark?: (ReasonMark & { readonly label: string }) | null;
  /** shortReason is the few words under "Not applicable". */
  readonly shortReason?: string | null;
  /** schedule is the bond's schedule note line, under the value's lines. */
  readonly schedule?: ReactNode;
}) {
  return (
    <div>
      <dt>
        {label} <InfoButton topic={topic} />
      </dt>
      <dd>
        {value}
        {mark !== null && (
          <>
            {' '}
            <InfoMark label={mark.label} title={mark.title} text={mark.text} />
          </>
        )}
        {shortReason !== null && <small>{shortReason}</small>}
        {sub !== null && (
          <small className={emphasised ? 'key-figure-stale' : undefined}>
            {emphasised ? <strong>{sub}</strong> : sub}
          </small>
        )}
        {schedule}
        {flags.map((flag) => (
          <small key={flag} className="key-figure-flag">
            {flag}
          </small>
        ))}
      </dd>
    </div>
  );
}

/** ScheduleNoteLine renders the schedule note's title with its mark. */
function ScheduleNoteLine({ bond }: { readonly bond: BondView }) {
  return (
    <>
      {bond.scheduleNote?.title} <ScheduleMark bond={bond} />
    </>
  );
}

/** KeyFigures renders the YTM, rating, coupon, maturity and price of the bond, as sent. */
function KeyFigures({ detail }: { readonly detail: BondDetailView }) {
  const { bond } = detail;
  const { rating, lastTrade } = bond;
  const ytm = ytmKeyFigure(detail);
  // The yield is to maturity: the flags say the bond may be repaid or sold back earlier, call first
  const { callOption, putOption } = detail.redemption;
  const flags = [optionFlag(callOption, 'call'), optionFlag(putOption, 'put')].filter(
    (flag) => flag !== null,
  );
  return (
    <dl className="bond-key">
      <KeyFigure
        label="YTM"
        topic="ytm"
        value={ytm.main}
        sub={ytm.sub}
        emphasised={ytm.emphasised}
        flags={flags}
        shortReason={ytm.shortReason}
        schedule={
          bond.scheduleNote === null ? null : (
            <small>
              <ScheduleNoteLine bond={bond} />
            </small>
          )
        }
        mark={
          ytm.mark === null ? null : { ...ytm.mark, label: reasonMarkName(ytm.mark.title, bond) }
        }
      />
      <KeyFigure
        label="Rating"
        topic="rating"
        value={ratingText(rating)}
        sub={rating === null ? null : agencyText(rating)}
      />
      <KeyFigure
        label="Coupon"
        topic="coupon"
        value={formatPercent(bond.couponRate)}
        sub={INTEREST_FREQUENCY_LABELS[bond.interestFrequency]}
      />
      <KeyFigure
        label="Matures"
        topic="timeToMaturity"
        value={formatDate(bond.redemptionDate)}
        sub={formatTimeLeft(bond.timeToMaturity, bond.matured)}
      />
      <KeyFigure
        label="Price of one bond"
        topic="priceAndFaceValue"
        value={formatRupees(lastTrade.closePrice)}
        sub={`Face value ${formatFaceValue(lastTrade.faceValue)}`}
      />
    </dl>
  );
}

/**
 * Lead says in one sentence what is paid and what comes back, from the API's purchase sums as sent
 * (decision 0043), with the age of the price under it; nothing when the sentence cannot be said.
 */
function Lead({ detail }: { readonly detail: BondDetailView }) {
  const sentence = leadSentence(detail);
  if (sentence === null) {
    return null;
  }
  const age = priceAgeLine(detail);
  return (
    <section className="bond-lead" aria-label="In short">
      <p className="bond-lead-sentence">{sentence}</p>
      <p className="bond-lead-note">{LEAD_NOTE}</p>
      {age !== null && (
        <p className={age.emphasised ? 'bond-lead-note bond-lead-stale' : 'bond-lead-note'}>
          {age.text}
        </p>
      )}
    </section>
  );
}

/** SecuritySection renders the security cover and the recorded collateral assets. */
function SecuritySection({ detail }: { readonly detail: BondDetailView }) {
  const cover = detail.securityCover;
  return (
    <Accordion
      id="bond-security"
      title="Security and collateral"
      hint={BACKING_LABELS[detail.bond.backing]}
    >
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
    </Accordion>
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
  const flows = detail.cashFlows;
  return (
    <Accordion id="bond-cash-flows" title="Cash flows" hint="Every payment until maturity" open>
      <QuantityBox
        quantityText={quantityText}
        quantityValid={quantityValid}
        onQuantityChange={onQuantityChange}
      />
      {detail.bond.scheduleNote !== null && (
        <p className="schedule-note">
          <ScheduleNoteLine bond={detail.bond} />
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
              {hasRepairs(flows.payments) && ', with the repairs marked'}
              {detail.bond.scheduleNote?.status === 'MISMATCH' &&
                ", which does not match the bond's terms"}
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
                  <td>
                    {PAYMENT_KIND_LABELS[payment.kind]}
                    <RepairLabel payment={payment} />
                  </td>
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
    </Accordion>
  );
}

/** IssuerTotal is the month's units across all the issuer's bonds, as the API sent them. */
function IssuerTotal({ detail }: { readonly detail: BondDetailView }) {
  const total = monthOf(detail)?.issuer ?? null;
  if (total === null || detail.latestTradeDate === null) {
    return null;
  }
  return (
    <p className="bond-issuer-total">
      Traded across all of this issuer’s bonds in the month to {formatDate(detail.latestTradeDate)}:{' '}
      <strong>{formatNumber(total)}</strong>
    </p>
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
    <Accordion id="bond-issuer" title="Bonds from this issuer" hint="By maturity date">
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
          <div
            className="bond-issuer-table"
            tabIndex={0}
            role="region"
            aria-label="Table of other bonds"
          >
            <table className="bond-table">
              <thead>
                <tr>
                  <th scope="col">Matures</th>
                  <th scope="col">Coupon · pays</th>
                  <th scope="col">Price per bond</th>
                  <th scope="col">Traded, 1 month</th>
                </tr>
              </thead>
              <tbody>
                {issuerBonds.items.map((bond) => (
                  <tr
                    key={bond.isin}
                    aria-current={bond.isin === detail.bond.isin ? 'page' : undefined}
                  >
                    <th scope="row">
                      {bond.isin === detail.bond.isin ? (
                        <strong>{formatDate(bond.redemptionDate)}</strong>
                      ) : (
                        <a href={bondHref(bond.isin)}>{formatDate(bond.redemptionDate)}</a>
                      )}
                      <small>
                        {bond.isin}
                        {bond.isin === detail.bond.isin && ' (this bond)'}
                      </small>
                    </th>
                    <td>
                      {formatPercent(bond.couponRate)}
                      <small>{INTEREST_FREQUENCY_LABELS[bond.interestFrequency]}</small>
                    </td>
                    <td>{formatRupees(bond.lastTrade.closePrice)}</td>
                    <td>{formatNumber(bond.tradedVolume)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <IssuerTotal detail={detail} />
          <p>
            <a href={issuerHref(name)}>See all of {issuerLabel(name)}’s bonds in the screener</a>
          </p>
        </>
      )}
    </Accordion>
  );
}

/** monthOf returns the units of the 1-month row of the trading table, as the API sent it. */
function monthOf(detail: BondDetailView) {
  return detail.trading.periods.find((entry) => entry.period === '1M');
}

/** monthTradedLine says how many bonds traded in the month, or null without a trade on record. */
function monthTradedLine(detail: BondDetailView): string | null {
  const month = monthOf(detail);
  if (month === undefined || detail.latestTradeDate === null) {
    return null;
  }
  const units = `${formatNumber(month.bond)} ${month.bond === 1 ? 'bond' : 'bonds'}`;
  return `${units} traded in the month to ${formatDate(detail.latestTradeDate)}.`;
}

/** howToBuyLines fills the How to buy card's lines from the details response as sent (decision 0012). */
function howToBuyLines(detail: BondDetailView): HowToBuyLines {
  return {
    priceAge: priceAgeLine(detail),
    matured: maturedLine(detail.bond),
    thinTrading: thinTradingLine(detail),
    traded: monthTradedLine(detail),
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
        <Lead detail={detail} />
        <KeyFigures detail={detail} />
        <BondDetail
          bond={detail.bond}
          id="bond-detail"
          copyText={copyText}
          pageLink={false}
          outstandingFaceValue={outstandingFaceValueText(detail)}
          yieldRows={yieldDetailRows(detail)}
          fieldRows={bondFieldRows(detail)}
          howToBuyLines={howToBuyLines(detail)}
          cashFlow={<CashFlowSection {...props} detail={detail} />}
          security={<SecuritySection detail={detail} />}
          leadFields={[
            { label: 'Issuer', value: shownIssuer(detail.bond.issuerName, NOT_ON_RECORD) },
            { label: 'Coupon', value: formatPercent(detail.bond.couponRate) },
            { label: 'Issue date', value: formatDate(detail.issueDate) },
            { label: 'Maturity date', value: formatDate(detail.bond.redemptionDate) },
          ]}
        />
        <TradingSection detail={detail} liquidity={props.liquidity} />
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
      <StickyBar detail={detail} isin={isin} listQuery={props.listQuery} />
      <main className="bond-main">
        <Heading detail={detail} isin={isin} />
        <ListNav listQuery={props.listQuery} position={props.position ?? null} />
        {body}
      </main>
    </div>
  );
}
