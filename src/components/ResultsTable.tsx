// The results list (LLD 4.2, AC-3, AC-10 to AC-13, AC-19): a table with sortable headers and the
// traded-volume period select, or compact rows of labelled fields at 700 px or less; issuer group rows
// that expand, with a "Show more bonds in <issuer>" button while a group has more pages; bond rows
// that open their detail; and the infinite-scroll sentinel.
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react';
import {
  bondCellParts,
  bondCellText,
  groupCellText,
  groupCounts,
  groupMoreErrorText,
  groupMoreRetryText,
  groupMoreText,
} from '../domain/cells';
import { columnSortKey, COLUMNS, shownColumns, type ColumnId } from '../domain/columns';
import { effectiveOrder, toggleOrder, type ScreenerSort } from '../domain/sort';
import type { BondPageView, BondView, IssuerGroupView } from '../domain/viewTypes';
import {
  isVolumePeriod,
  VOLUME_PERIODS,
  volumePeriodLabel,
  type VolumePeriod,
} from '../domain/volumePeriod';
import { reasonMarkName, ytmMark } from '../domain/yield';
import { BondDetail } from './BondDetail';
import { InfoMark } from './InfoMark';
import { ScheduleMark } from './ScheduleRepair';
import { RatingPill } from './RatingPill';
import { BUSY_RETRYING } from './ResultStates';

/** SENTINEL_MARGIN asks for the next page while the sentinel is within 400 px below the viewport. */
export const SENTINEL_MARGIN = '0px 0px 400px 0px';

/** SentinelObserver is the part of IntersectionObserver the sentinel uses. */
export interface SentinelObserver {
  observe(target: Element): void;
  disconnect(): void;
}

/** ObserverFactory creates the sentinel's observer; tests inject a fake. */
export type ObserverFactory = (
  onChange: (entries: readonly { readonly isIntersecting: boolean }[]) => void,
  options: { readonly rootMargin: string },
) => SentinelObserver;

/** browserObserver creates a browser IntersectionObserver. */
export const browserObserver: ObserverFactory = (onChange, options) =>
  new IntersectionObserver(onChange, options);

/** PagingStatus is the next-page call's state, as the query lifecycle's paging state holds it. */
export interface PagingStatus {
  readonly status: 'idle' | 'loading' | 'error';
  readonly retrying: 'busy' | 'network' | null;
}

/**
 * ExpandedGroup is an expanded issuer group's state, as the query lifecycle's group slice holds it:
 * its bonds so far and the state of its next-page call.
 */
export interface ExpandedGroup {
  readonly status: 'idle' | 'loading' | 'loaded' | 'error';
  readonly data: BondPageView | null;
  readonly paging: PagingStatus;
}

/** ResultsTableProps describe the loaded list, the display choices and the callbacks. */
export interface ResultsTableProps {
  /** page holds every row loaded so far (bonds, or issuer groups when grouped) and the nextToken. */
  readonly page: BondPageView;
  /** listQuery is the list's canonical query, for the rows' links to bond pages (decision 0018). */
  readonly listQuery?: string | undefined;
  readonly columns: readonly ColumnId[];
  /** layout is 'cards' at 700 px or less (AC-19); app decides it from a media query. */
  readonly layout: 'table' | 'cards';
  readonly compact: boolean;
  readonly sort: ScreenerSort;
  readonly onSortChange: (sort: ScreenerSort) => void;
  readonly volumePeriod: VolumePeriod;
  readonly onVolumePeriodChange: (period: VolumePeriod) => void;
  /** groups holds each expanded issuer group by groupKey. */
  readonly groups: Readonly<Record<string, ExpandedGroup>>;
  /** onExpandGroup expands a group, and retries one that failed. */
  readonly onExpandGroup: (groupKey: string) => void;
  readonly onCollapseGroup: (groupKey: string) => void;
  /** onLoadMoreInGroup asks for an expanded group's next page; it is also that page's Retry. */
  readonly onLoadMoreInGroup: (groupKey: string) => void;
  /** onLoadMore asks for the next page; it is also the Retry after a page failed. */
  readonly onLoadMore: () => void;
  /** paging is the next-page call's state: busy while retried, or failed with an inline Retry. */
  readonly paging: PagingStatus;
  readonly createObserver?: ObserverFactory;
  /** copyText writes text to the clipboard, for the detail's Copy ISIN button. */
  readonly copyText?: ((text: string) => Promise<void>) | undefined;
  /** renderCashFlow renders an open row's Cash flow section (decision 0008); app wires its calls. */
  readonly renderCashFlow?: ((bond: BondView) => ReactNode) | undefined;
  /** onShowVolume opens the trading chart of a bond from its volume figure. */
  readonly onShowVolume?: ((bond: BondView, opener: HTMLElement) => void) | undefined;
}

/** RowContext is what every row needs: shown columns, layout, as-of date and the open details. */
interface RowContext {
  readonly columns: readonly ColumnId[];
  readonly cards: boolean;
  /** volumeLabel names the cards' traded figure with its period: "Traded, 1 month". */
  readonly volumeLabel: string;
  readonly idPrefix: string;
  readonly isOpen: (isin: string) => boolean;
  readonly toggle: (isin: string) => void;
  readonly copyText: ((text: string) => Promise<void>) | undefined;
  readonly renderCashFlow: ((bond: BondView) => ReactNode) | undefined;
  readonly listQuery: string | undefined;
  readonly onShowVolume: ((bond: BondView, opener: HTMLElement) => void) | undefined;
}

/** PeriodSelect renders the traded-volume period select (AC-12). */
export function PeriodSelect(
  props: Pick<ResultsTableProps, 'volumePeriod' | 'onVolumePeriodChange'>,
) {
  return (
    <select
      aria-label="Traded volume period"
      value={props.volumePeriod}
      onChange={(event) => {
        if (isVolumePeriod(event.target.value)) {
          props.onVolumePeriodChange(event.target.value);
        }
      }}
    >
      {VOLUME_PERIODS.map((period) => (
        <option key={period} value={period}>
          {volumePeriodLabel(period)}
        </option>
      ))}
    </select>
  );
}

/**
 * BondName renders a bond's issuer, ISIN, its industry when sent and, for a recorded default, the
 * "Default on record" tag.
 */
function BondName({ bond }: { readonly bond: BondView }) {
  return (
    <>
      <span className="bond-issuer">{bondCellText('bond', bond)}</span>
      <span className="visually-hidden"> </span>
      <span className="bond-isin">{bond.isin}</span>
      {bond.industry !== null && (
        <>
          <span className="visually-hidden"> </span>
          <span className="bond-industry">{bond.industry}</span>
        </>
      )}
      {bond.defaultOnRecord && <span className="tag-default">Default on record</span>}
    </>
  );
}

/**
 * BondCell renders a bond's cell: the rating as a pill tinted by its grade (decision 0003), every
 * other column as its main value with any second line below it in muted text (the reference
 * design's two-line cell). The " · " between them is visually hidden, so the cell's text, and what
 * a screen reader reads, is still the cell text.
 */
function BondCell(props: {
  readonly id: ColumnId;
  readonly bond: BondView;
  readonly onShowVolume?: ((bond: BondView, opener: HTMLElement) => void) | undefined;
}) {
  if (props.id === 'rating') {
    return <RatingPill rating={props.bond.rating} />;
  }
  const { main, sub } = bondCellParts(props.id, props.bond);
  const { bond, onShowVolume } = props;
  const mark = props.id === 'ytm' ? ytmMark(bond) : null;
  // Only a figure is emphasised: "Not applicable" and "Not on record" stay muted (decision 0041)
  const noYield = props.id === 'ytm' && bond.ytm.percent === null;
  if (props.id === 'volume' && onShowVolume !== undefined) {
    return (
      <button
        type="button"
        className="volume-link"
        aria-label={`${main} traded: show the trading chart of ${bondCellText('bond', bond)}, ${bond.isin}`}
        onClick={(event) => {
          // The row's own click opens its detail: a volume figure opens the chart only
          event.stopPropagation();
          onShowVolume(bond, event.currentTarget);
        }}
      >
        {main}
      </button>
    );
  }
  return (
    <>
      <span className={noYield ? 'cell-value cell-none' : 'cell-value'}>
        <span className="cell-main">{main}</span>
        {mark !== null && (
          <>
            {' '}
            <InfoMark
              label={reasonMarkName(mark.title, bond)}
              title={mark.title}
              text={mark.text}
            />
          </>
        )}
        {props.id === 'ytm' &&
          bond.scheduleNote !== null &&
          // Its text is the headline mark's: one mark is enough (decision 0039)
          bond.ytm.reason !== 'SCHEDULE_DIFFERS_FROM_TERMS' && (
            <>
              {' '}
              <ScheduleMark bond={bond} />
            </>
          )}
      </span>
      {sub !== null && (
        <span className="cell-sub">
          <span className="visually-hidden"> · </span>
          {sub}
        </span>
      )}
    </>
  );
}

/**
 * RowToggle renders the disclosure button in a table row's first cell: the row's Tab stop, which
 * carries its expanded state. It has no click handler of its own: its click, from a pointer or from
 * Enter or Space, bubbles to the row, whose handler toggles once, as a click anywhere on the row does.
 */
function RowToggle(props: {
  readonly expanded: boolean;
  readonly controls?: string | undefined;
  readonly focusRef?: ((element: HTMLElement | null) => void) | undefined;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="row-toggle"
      ref={props.focusRef}
      aria-expanded={props.expanded}
      aria-controls={props.controls}
    >
      {props.children}
    </button>
  );
}

/** BondRow renders a bond as a row, or a card, whose button opens and closes its detail. */
function BondRow({
  bond,
  ctx,
  focusRef,
}: {
  readonly bond: BondView;
  readonly ctx: RowContext;
  /** focusRef receives the row's focusable element: its button, or the card's button. */
  readonly focusRef?: ((element: HTMLElement | null) => void) | undefined;
}) {
  const open = ctx.isOpen(bond.isin);
  const detailId = `${ctx.idPrefix}-${bond.isin}`;
  const toggle = () => {
    ctx.toggle(bond.isin);
  };
  const detail = open && (
    <BondDetail
      bond={bond}
      id={detailId}
      copyText={ctx.copyText}
      listQuery={ctx.listQuery}
      cashFlow={ctx.renderCashFlow?.(bond)}
    />
  );
  // With the YTM column hidden the mark moves to the bond's own cell, outside its button
  const bondMark = ctx.columns.includes('ytm') ? null : <ScheduleMark bond={bond} />;
  if (ctx.cards) {
    const shown = ctx.columns.slice(1);
    const field = (id: ColumnId) => (
      <div key={id} className={`field-${id}`}>
        <dt>{id === 'volume' ? ctx.volumeLabel : COLUMNS[id].cardLabel}</dt>
        <dd>
          <BondCell id={id} bond={bond} onShowVolume={ctx.onShowVolume} />
        </dd>
      </div>
    );
    return (
      // The name's button is the keyboard's way in; a tap elsewhere on the row's text does the same
      <li
        className={open ? 'bond-card expanded' : 'bond-card'}
        onClick={(event) => {
          const target = event.target instanceof Element ? event.target : null;
          if (target?.closest('button, a, input, .info, .bond-detail') === null) {
            toggle();
          }
        }}
      >
        <button
          type="button"
          ref={focusRef}
          aria-expanded={open}
          aria-controls={open ? detailId : undefined}
          onClick={toggle}
        >
          <BondName bond={bond} />
        </button>
        {bondMark}
        {shown.includes('ytm') && <dl className="card-yield">{field('ytm')}</dl>}
        <dl className="card-meta">{shown.filter((id) => id !== 'ytm').map(field)}</dl>
        {detail}
      </li>
    );
  }
  return (
    <>
      <tr
        className={open ? 'bond-row expanded' : 'bond-row'}
        onClick={(event) => {
          // A mark and its popover never open or close the row. The click is not stopped, so another
          // open popover still sees it as an outside click and closes
          if (!(event.target instanceof Element && event.target.closest('.info') !== null)) {
            toggle();
          }
        }}
      >
        {ctx.columns.map((id) => (
          <td key={id} className={`col-${id}`}>
            {id === 'bond' ? (
              <>
                <RowToggle
                  expanded={open}
                  controls={open ? detailId : undefined}
                  focusRef={focusRef}
                >
                  <BondName bond={bond} />
                </RowToggle>
                {bondMark}
              </>
            ) : (
              <BondCell id={id} bond={bond} onShowVolume={ctx.onShowVolume} />
            )}
          </td>
        ))}
      </tr>
      {open && (
        <tr className="detail-row">
          <td colSpan={ctx.columns.length}>{detail}</td>
        </tr>
      )}
    </>
  );
}

/** GroupLine renders one line inside an expanded group: a list item in cards, else a full-width row. */
function GroupLine(props: {
  readonly ctx: RowContext;
  readonly className: string;
  readonly children: ReactNode;
}) {
  return props.ctx.cards ? (
    <li className={props.className}>{props.children}</li>
  ) : (
    <tr className={props.className}>
      <td colSpan={props.ctx.columns.length}>{props.children}</td>
    </tr>
  );
}

/**
 * GroupMore renders, after a loaded group's rows, one button while the group has a nextToken or its
 * next page failed. It is the same element in every state, so focus never leaves it: "Show more
 * bonds in <issuer>", aria-disabled while that page loads, with "Busy, retrying" while it is retried
 * after a busy answer; after a failure "Retry loading more bonds in <issuer>", with "Could not load
 * more bonds in <issuer>." as an alert next to it.
 */
function GroupMore(props: {
  readonly view: IssuerGroupView;
  readonly page: BondPageView;
  readonly paging: PagingStatus;
  readonly ctx: RowContext;
  readonly onLoadMore: () => void;
}) {
  const { view, page, paging, ctx } = props;
  const failed = paging.status === 'error';
  if (!failed && page.nextToken === null) {
    return null;
  }
  const loading = paging.status === 'loading';
  return (
    <GroupLine ctx={ctx} className="group-more">
      <button
        type="button"
        aria-disabled={loading}
        onClick={() => {
          if (!loading) {
            props.onLoadMore();
          }
        }}
      >
        {failed ? groupMoreRetryText(view) : groupMoreText(view)}
      </button>
      {failed && (
        <>
          {' '}
          <span className="paging-error" role="alert">
            {groupMoreErrorText(view)}
          </span>
        </>
      )}
      {loading && paging.retrying === 'busy' && (
        <>
          {' '}
          <span className="paging-busy" role="status">
            {BUSY_RETRYING}
          </span>
        </>
      )}
    </GroupLine>
  );
}

/**
 * GroupBody renders an expanded group's bonds followed by its next-page button, or its loading or
 * error line with Retry. When a page asked for by that button turns out to be the group's last, the
 * button goes away; if focus was lost with it, it moves to the first appended row.
 */
function GroupBody(props: {
  readonly view: IssuerGroupView;
  readonly group: ExpandedGroup;
  readonly ctx: RowContext;
  readonly onRetry: () => void;
  readonly onLoadMore: () => void;
}) {
  const { group, ctx } = props;
  const [askedAt, setAskedAt] = useState<number | null>(null);
  const firstNew = useRef<HTMLElement | null>(null);
  const count = group.data?.items.length ?? 0;
  const lastPage = group.data?.nextToken === null;
  useEffect(() => {
    const row = firstNew.current;
    const focused = row?.ownerDocument.activeElement;
    if (
      askedAt !== null &&
      count > askedAt &&
      lastPage &&
      (focused == null || focused === row?.ownerDocument.body)
    ) {
      row?.focus();
    }
  }, [askedAt, count, lastPage]);
  if (group.status === 'loaded' && group.data !== null) {
    return (
      <>
        {group.data.items.map((bond, index) => (
          <BondRow
            key={bond.isin}
            bond={bond}
            ctx={ctx}
            focusRef={
              index === askedAt
                ? (element) => {
                    firstNew.current = element;
                  }
                : undefined
            }
          />
        ))}
        <GroupMore
          view={props.view}
          page={group.data}
          paging={group.paging}
          ctx={ctx}
          onLoadMore={() => {
            setAskedAt(count);
            props.onLoadMore();
          }}
        />
      </>
    );
  }
  const message =
    group.status === 'error' ? (
      <>
        Could not load this issuer&apos;s bonds.{' '}
        <button type="button" onClick={props.onRetry}>
          Retry
        </button>
      </>
    ) : (
      'Loading bonds…'
    );
  return (
    <GroupLine ctx={ctx} className="group-status">
      {message}
    </GroupLine>
  );
}

/**
 * GroupRow renders an issuer group as a row, or a card, with its counts and aggregates; its button
 * (Enter or Space) or a click anywhere on it expands or collapses it. A single-bond group is a plain
 * bond row.
 */
function GroupRow(props: {
  readonly group: IssuerGroupView;
  readonly expanded: ExpandedGroup | undefined;
  readonly ctx: RowContext;
  readonly onExpand: (groupKey: string) => void;
  readonly onCollapse: (groupKey: string) => void;
  readonly onLoadMore: (groupKey: string) => void;
}) {
  const { group, expanded, ctx } = props;
  if (group.bond !== null) {
    return <BondRow bond={group.bond} ctx={ctx} />;
  }
  const open = expanded !== undefined;
  const toggle = () => {
    (open ? props.onCollapse : props.onExpand)(group.groupKey);
  };
  const name = (
    <>
      <span className="group-issuer">{groupCellText('bond', group)}</span>
      {groupCounts(group).map((count) => (
        <span key={count} className="group-count">
          {` ${count}`}
        </span>
      ))}
    </>
  );
  const body = expanded !== undefined && (
    <GroupBody
      view={group}
      group={expanded}
      ctx={ctx}
      onRetry={() => {
        props.onExpand(group.groupKey);
      }}
      onLoadMore={() => {
        props.onLoadMore(group.groupKey);
      }}
    />
  );
  if (ctx.cards) {
    return (
      <li className="group-card">
        <button type="button" aria-expanded={open} onClick={toggle}>
          {name}
        </button>
        <dl>
          {ctx.columns
            .filter((id) => id !== 'bond' && groupCellText(id, group) !== '')
            .map((id) => (
              <div key={id}>
                <dt>{COLUMNS[id].cardLabel}</dt>
                <dd>{groupCellText(id, group)}</dd>
              </div>
            ))}
        </dl>
        {body && <ul className="group-bonds">{body}</ul>}
      </li>
    );
  }
  return (
    <>
      <tr className={open ? 'group-row expanded' : 'group-row'} onClick={toggle}>
        {ctx.columns.map((id) => (
          <td key={id} className={`col-${id}`}>
            {id === 'bond' ? (
              <RowToggle expanded={open}>{name}</RowToggle>
            ) : (
              groupCellText(id, group)
            )}
          </td>
        ))}
      </tr>
      {body}
    </>
  );
}

/** PagingLine renders "Busy, retrying" while a page call is retried, or "Could not load more" with Retry. */
function PagingLine({
  paging,
  onRetry,
}: {
  readonly paging: PagingStatus;
  readonly onRetry: () => void;
}) {
  if (paging.status === 'error') {
    return (
      <p className="paging-error" role="alert">
        Could not load more.{' '}
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      </p>
    );
  }
  if (paging.status === 'loading' && paging.retrying === 'busy') {
    return (
      <p className="paging-busy" role="status">
        {BUSY_RETRYING}
      </p>
    );
  }
  return null;
}

/** HeaderCell renders a column header: a sort toggle for sortable columns, with aria-sort. */
function HeaderCell({ id, props }: { readonly id: ColumnId; readonly props: ResultsTableProps }) {
  const key = columnSortKey(id);
  const sorted = key !== null && props.sort.key === key;
  const ariaSort = effectiveOrder(props.sort) === 'asc' ? 'ascending' : 'descending';
  return (
    <th scope="col" className={`col-${id}`} aria-sort={sorted ? ariaSort : undefined}>
      {key === null ? (
        COLUMNS[id].header
      ) : (
        <button
          type="button"
          onClick={() => {
            props.onSortChange(toggleOrder(props.sort, key));
          }}
        >
          {COLUMNS[id].header}
        </button>
      )}
      {id === 'volume' && <PeriodSelect {...props} />}
    </th>
  );
}

/**
 * ResultsTable renders the list: a table whose sortable headers toggle the direction (the Traded
 * volume header also holds the period select), or compact cards with labelled fields; on cards the
 * period select is in the toolbar's View panel. A bond row's first-cell button, or a click anywhere on the row, opens its detail; group rows expand through the
 * callbacks. While the page has a nextToken, a sentinel after the rows calls onLoadMore when it
 * comes within 400 px of the viewport; below the rows, a failed page shows "Could not load more"
 * with Retry, and a page retried after a busy answer "Busy, retrying". It renders the API's rows in
 * order and computes nothing.
 */
export function ResultsTable(props: ResultsTableProps) {
  const { page, groups, createObserver = browserObserver } = props;
  const [openIsins, setOpenIsins] = useState<ReadonlySet<string>>(new Set());
  const sentinelRef = useRef<HTMLDivElement>(null);
  const idPrefix = useId();
  const loadMore = useEffectEvent(props.onLoadMore);
  const nextToken = page.nextToken;
  const hasMore = nextToken !== null;

  // The observer is recreated whenever the rows or the token change (a page appended, or a new
  // query whose first page may have as many rows): IntersectionObserver reports only changes, so a
  // sentinel still in view must be observed afresh to ask again.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!hasMore || sentinel === null) {
      return undefined;
    }
    const observer = createObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: SENTINEL_MARGIN },
    );
    observer.observe(sentinel);
    return () => {
      observer.disconnect();
    };
  }, [hasMore, nextToken, page.items, page.groups, createObserver]);

  const ctx: RowContext = {
    columns: shownColumns(props.columns),
    cards: props.layout === 'cards',
    volumeLabel: `Traded, ${volumePeriodLabel(props.volumePeriod)}`,
    idPrefix,
    copyText: props.copyText,
    renderCashFlow: props.renderCashFlow,
    listQuery: props.listQuery,
    onShowVolume: props.onShowVolume,
    isOpen: (isin) => openIsins.has(isin),
    toggle: (isin) => {
      setOpenIsins((current) => {
        const next = new Set(current);
        if (!next.delete(isin)) {
          next.add(isin);
        }
        return next;
      });
    },
  };
  const rows =
    page.groups === null
      ? page.items.map((bond) => <BondRow key={bond.isin} bond={bond} ctx={ctx} />)
      : page.groups.map((group) => (
          <GroupRow
            key={group.groupKey}
            group={group}
            expanded={groups[group.groupKey]}
            ctx={ctx}
            onExpand={props.onExpandGroup}
            onCollapse={props.onCollapseGroup}
            onLoadMore={props.onLoadMoreInGroup}
          />
        ));
  const className = props.compact ? 'results compact' : 'results';
  return (
    <div className={className}>
      {ctx.cards ? (
        <ul className="result-cards">{rows}</ul>
      ) : (
        <table>
          <thead>
            <tr>
              {ctx.columns.map((id) => (
                <HeaderCell key={id} id={id} props={props} />
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      )}
      <PagingLine paging={props.paging} onRetry={props.onLoadMore} />
      {hasMore && <div className="scroll-sentinel" ref={sentinelRef} />}
    </div>
  );
}
