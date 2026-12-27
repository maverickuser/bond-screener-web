// The screener page (LLD 2, 4.1, 4.2): joins the URL, the preferences and the query lifecycle to the
// presentational components. Every row, count and page comes from the lifecycle's API responses;
// nothing here filters, sorts or counts.
import { useEffect, useRef, useState } from 'react';
import { FilterRail } from '../components/FilterRail';
import { ResultsHeader } from '../components/ResultsHeader';
import { PeriodSelect, ResultsTable } from '../components/ResultsTable';
import { SearchBox, SHORT_PLACEHOLDER } from '../components/SearchBox';
import { EmptyState, ListStatus, StaleBanner } from '../components/ResultStates';
import {
  CARDS_MEDIA_QUERY,
  DRAWER_MEDIA_QUERY,
  ScreenerLayout,
  StartNote,
} from '../components/ScreenerLayout';
import { Toolbar } from '../components/Toolbar';
import { emptyFilters, type ScreenerFilters } from '../domain/filters';
import { DEFAULT_SORT, type ScreenerSort } from '../domain/sort';
import { clearAll } from '../domain/tags';
import type { DataAgeSource } from '../domain/priceAge';
import type { BondPageView, BondView } from '../domain/viewTypes';
import type { VolumePeriod } from '../domain/volumePeriod';
import { loadPreferences, savePreferences, type Preferences } from '../state/preferences';
import {
  createQueryLifecycle,
  type QueryInputs,
  type QueryLifecycle,
} from '../state/queryLifecycle';
import { createUrlWriter, readBond, readFilters, writeFilters, type UrlWriter } from '../state/url';
import { BondScreen } from './BondScreen';
import { RowCashFlowLoader } from './RowCashFlowLoader';
import { VolumeDialog } from './VolumeDialog';
import type { AppDeps } from './deps';
import { useLifecycleState, useMediaQuery } from './hooks';

/** Landing is what the page starts from: the URL's filters and sort, the stored preferences. */
interface Landing {
  readonly inputs: QueryInputs;
  readonly preferences: Preferences;
  /** writer is the page's one URL writer (LLD 3.3). */
  readonly writer: UrlWriter;
}

/** landingOf reads the landing URL and the stored preferences and creates the page's URL writer. */
function landingOf(deps: AppDeps): Landing {
  const { filters, sort } = readFilters(deps.history.query());
  const preferences = loadPreferences(deps.store);
  const { grouped, volumePeriod } = preferences;
  return {
    inputs: { filters, sort, volumePeriod, grouped, issuerSearch: '' },
    preferences,
    writer: createUrlWriter(deps.history, deps.timers),
  };
}

/** isEmpty reports whether a page has no rows: no bonds and no issuer groups. */
function isEmpty(page: BondPageView): boolean {
  return page.items.length === 0 && (page.groups ?? []).length === 0;
}

/** NO_DATA_AGE is the stale banner's input before any response has arrived: it shows nothing. */
const NO_DATA_AGE: DataAgeSource = { latestTradeDate: null, latestTradeAgeDays: null, stale: null };

/** dataAge picks a response's latest trade date, age and stale flag as sent, for the stale banner. */
function dataAge(source: DataAgeSource | null): DataAgeSource {
  if (source === null) {
    return NO_DATA_AGE;
  }
  const { latestTradeDate, latestTradeAgeDays, stale } = source;
  return { latestTradeDate, latestTradeAgeDays, stale };
}

/** ScreenerProps are the page's dependencies, its running lifecycle and its landing. */
interface ScreenerProps {
  readonly deps: AppDeps;
  readonly lifecycle: QueryLifecycle;
  readonly landing: Landing;
}

/** Screener renders the page from the lifecycle's state and sends every change to it. */
function Screener({ deps, lifecycle, landing }: ScreenerProps) {
  const { inputs, list, paging, facets, groups } = useLifecycleState(lifecycle);
  const [preferences, setPreferences] = useState(landing.preferences);
  const [filtersHidden, setFiltersHidden] = useState(false);
  const [chartBond, setChartBond] = useState<BondView | null>(null);
  // Focus goes back to the figure that opened the chart, or to search if its row has gone
  const chartOpener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const opener = chartOpener.current;
    if (chartBond === null && opener !== null) {
      chartOpener.current = null;
      const search = opener.ownerDocument.querySelector<HTMLElement>('input[type="search"]');
      (opener.isConnected ? opener : search)?.focus();
    }
  }, [chartBond]);
  const narrow = useMediaQuery(deps.matchMedia, DRAWER_MEDIA_QUERY);
  const cards = useMediaQuery(deps.matchMedia, CARDS_MEDIA_QUERY);
  const { writer } = landing;
  const changeVolumePeriod = (volumePeriod: VolumePeriod): void => {
    lifecycle.setVolumePeriod(volumePeriod);
    changePreferences({ volumePeriod });
  };

  // Back and Forward restore that entry's filters and sort, each only when it differs in canonical
  // form, so a sort-only step sends only a bonds call; the writer's window closes first, so the next
  // change pushes a new entry. Unmounting closes it too.
  useEffect(() => {
    const unsubscribe = deps.onPopState(() => {
      writer.settle();
      setChartBond(null);
      const { filters, sort } = readFilters(deps.history.query());
      const current = lifecycle.getState().inputs;
      if (writeFilters(filters, DEFAULT_SORT) !== writeFilters(current.filters, DEFAULT_SORT)) {
        lifecycle.setFilters(filters);
      }
      if (writeFilters(emptyFilters(), sort) !== writeFilters(emptyFilters(), current.sort)) {
        lifecycle.setSort(sort);
      }
    });
    return () => {
      unsubscribe();
      writer.settle();
    };
  }, [deps, lifecycle, writer]);

  const changeFilters = (filters: ScreenerFilters): void => {
    lifecycle.setFilters(filters);
    writer.write(filters, lifecycle.getState().inputs.sort);
  };
  const changeSort = (sort: ScreenerSort): void => {
    lifecycle.setSort(sort);
    writer.write(lifecycle.getState().inputs.filters, sort);
  };
  const changePreferences = (change: Partial<Preferences>): void => {
    const next = { ...preferences, ...change };
    setPreferences(next);
    savePreferences(next, deps.store);
  };

  const page = list.data;
  // The empty state's suggestions use only counts of the current query (W10a review R2).
  const currentFacets = facets.status === 'loaded' ? facets.data : null;
  const rows =
    page === null ? null : isEmpty(page) ? (
      list.status === 'loaded' && (
        <EmptyState filters={inputs.filters} facets={currentFacets} onChange={changeFilters} />
      )
    ) : (
      // `page` is the lifecycle's list.data reference and createObserver is stable, so another
      // state change, such as a paging error, does not recreate the sentinel's observer.
      <ResultsTable
        page={page}
        listQuery={writeFilters(inputs.filters, inputs.sort)}
        columns={preferences.columns}
        layout={cards ? 'cards' : 'table'}
        compact={preferences.compact}
        sort={inputs.sort}
        onSortChange={changeSort}
        volumePeriod={inputs.volumePeriod}
        onVolumePeriodChange={changeVolumePeriod}
        groups={groups}
        onExpandGroup={lifecycle.expand}
        onCollapseGroup={lifecycle.collapse}
        onLoadMoreInGroup={lifecycle.loadMoreInGroup}
        onLoadMore={lifecycle.loadMore}
        paging={paging}
        createObserver={deps.createObserver}
        copyText={deps.copyText}
        onShowVolume={(bond, opener) => {
          chartOpener.current = opener;
          setChartBond(bond);
        }}
        renderCashFlow={(bond) => <RowCashFlowLoader deps={deps} isin={bond.isin} />}
      />
    );
  const toolbar = (
    <Toolbar
      sort={inputs.sort}
      onSortChange={changeSort}
      grouped={preferences.grouped}
      onGroupedChange={(grouped) => {
        lifecycle.setGrouped(grouped);
        changePreferences({ grouped });
      }}
      compact={preferences.compact}
      onCompactChange={(compact) => {
        changePreferences({ compact });
      }}
      filtersHidden={filtersHidden}
      onFiltersHiddenChange={setFiltersHidden}
      columns={preferences.columns}
      onColumnsChange={(columns) => {
        changePreferences({ columns });
      }}
      compactView={cards}
      viewExtras={
        <label className="period-select">
          Traded volume{' '}
          <PeriodSelect
            volumePeriod={inputs.volumePeriod}
            onVolumePeriodChange={changeVolumePeriod}
          />
        </label>
      }
    />
  );
  // A failed or retried facets call is shown when the list itself is loaded (LLD 4.2).
  const status = list.status === 'loaded' ? facets : list;
  return (
    <ScreenerLayout
      narrow={narrow}
      filtersHidden={filtersHidden}
      matching={facets.data?.totals.matching ?? null}
      search={
        <SearchBox
          filters={inputs.filters}
          issuers={facets.data?.issuers ?? null}
          onChange={changeFilters}
          placeholder={cards ? SHORT_PLACEHOLDER : undefined}
        />
      }
      dialog={
        chartBond && (
          <VolumeDialog
            deps={deps}
            bond={chartBond}
            onClose={() => {
              setChartBond(null);
            }}
          />
        )
      }
      notices={
        <>
          <StaleBanner
            {...dataAge(page ?? facets.data)}
            dismissedFor={preferences.staleDismissedFor}
            onDismiss={(staleDismissedFor) => {
              changePreferences({ staleDismissedFor });
            }}
          />
          {!preferences.startNoteDismissed && (
            <StartNote
              onDismiss={() => {
                changePreferences({ startNoteDismissed: true });
              }}
            />
          )}
        </>
      }
      header={
        <ResultsHeader
          filters={inputs.filters}
          facets={facets.data}
          onChange={changeFilters}
          options={toolbar}
        />
      }
      rail={
        <FilterRail
          filters={inputs.filters}
          facets={facets.data}
          issuerSearch={inputs.issuerSearch}
          onIssuerSearchChange={lifecycle.setIssuerSearch}
          onChange={changeFilters}
        />
      }
      results={
        <section
          className="results-area"
          aria-label="Results"
          aria-busy={list.status === 'loading'}
        >
          <ListStatus
            status={status.status}
            retrying={status.retrying}
            error={status.error}
            onRetry={lifecycle.retry}
            onClearFilters={() => {
              changeFilters(clearAll());
            }}
          />
          {rows}
        </section>
      }
    />
  );
}

/** AppProps hold the injected dependencies; mountApp passes browserDeps(). */
export interface AppProps {
  readonly deps: AppDeps;
}

/**
 * App shows the bond page when the landing URL names a bond (`?bond=<ISIN>`, decision 0006), and the
 * screener otherwise.
 */
export function App({ deps }: AppProps) {
  const [bond] = useState(() => readBond(deps.history.query()));
  return bond === null ? (
    <ScreenerApp deps={deps} />
  ) : (
    <BondScreen deps={deps} isin={bond.isin} list={bond.list} />
  );
}

/**
 * ScreenerApp reads the landing URL and preferences once, then runs one query lifecycle while
 * mounted: it is created and started (bonds page 1 and facets) when the page mounts and disposed
 * when it unmounts.
 */
function ScreenerApp({ deps }: AppProps) {
  const [landing] = useState(() => landingOf(deps));
  const [lifecycle, setLifecycle] = useState<QueryLifecycle | null>(null);
  useEffect(() => {
    const created = createQueryLifecycle(deps, landing.inputs);
    setLifecycle(created);
    created.start();
    return () => {
      created.dispose();
    };
  }, [deps, landing]);
  return lifecycle === null ? null : (
    <Screener deps={deps} lifecycle={lifecycle} landing={landing} />
  );
}
