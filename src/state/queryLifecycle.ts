// The query lifecycle (LLD 4.1, AC-3, AC-16): changes are debounced 250 ms, then the changed calls
// are sent (bonds page 1 and facets in parallel for a filter change, bonds only for sort, period and
// grouping, facets only for issuer search). Superseded calls are aborted and their responses
// discarded; 429/503 and network errors are retried through withRetries while the state says
// "retrying"; paging, group expansion and each further page of a group are one bonds call each.
// Framework-free: app subscribes.
import { ApiError, type ApiErrorKind } from '../api/errors';
import type { ScreenerClient } from '../api/client';
import type { BondsMode, BondsRequest } from '../api/queries';
import { withRetries, type Sleep } from '../api/retries';
import type { ScreenerFilters } from '../domain/filters';
import type { ScreenerSort } from '../domain/sort';
import type { BondPageView, FacetsView } from '../domain/viewTypes';
import type { VolumePeriod } from '../domain/volumePeriod';
import type { RandomSource } from './random';
import type { Timers } from './url';

/** QUERY_DEBOUNCE_MS is the debounce window of a change before its calls are sent (LLD 4.1). */
export const QUERY_DEBOUNCE_MS = 250;

/** QueryInputs are what the calls are built from. */
export interface QueryInputs {
  readonly filters: ScreenerFilters;
  readonly sort: ScreenerSort;
  readonly volumePeriod: VolumePeriod;
  /** grouped lists one row per issuer (`groupBy=issuer`). */
  readonly grouped: boolean;
  /** issuerSearch narrows the facets' issuers list; empty sends none. */
  readonly issuerSearch: string;
}

/** RetryReason says why a call is being retried: busy (429 or 503) or a network error. */
export type RetryReason = 'busy' | 'network';

/** Failure is why a call failed after its retries; `status` is set when the server answered. */
export interface Failure {
  readonly kind: ApiErrorKind | 'unexpected';
  readonly status?: number;
}

/** LoadStatus is the state of one result: nothing asked, loading (or retrying), loaded or failed. */
export type LoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

/** Slice is one result with its status; `retrying` is set while a retry is pending or in flight. */
export interface Slice<T> {
  readonly status: LoadStatus;
  readonly retrying: RetryReason | null;
  readonly data: T | null;
  readonly error: Failure | null;
}

/** PagingState is the state of the next-page call below the list. */
export interface PagingState {
  readonly status: 'idle' | 'loading' | 'error';
  readonly retrying: RetryReason | null;
  readonly error: Failure | null;
}

/** GroupSlice is an expanded issuer group: its bonds so far and the state of its next-page call. */
export interface GroupSlice extends Slice<BondPageView> {
  readonly paging: PagingState;
}

/** LifecycleState is the snapshot app renders. A new object on every change. */
export interface LifecycleState {
  readonly inputs: QueryInputs;
  /** list holds the rows (or issuer groups) of every page loaded so far and the last nextToken. */
  readonly list: Slice<BondPageView>;
  readonly paging: PagingState;
  readonly facets: Slice<FacetsView>;
  /** groups holds each expanded issuer group's bonds, and its next-page call, by groupKey. */
  readonly groups: Readonly<Record<string, GroupSlice>>;
}

/** LifecycleDeps are the lifecycle's dependencies; tests pass a fake client and fake timers. */
export interface LifecycleDeps {
  readonly client: ScreenerClient;
  readonly timers: Timers;
  readonly random: RandomSource;
  readonly debounceMs?: number;
}

/** QueryLifecycle is the state machine of LLD 4.1. */
export interface QueryLifecycle {
  getState(): LifecycleState;
  /** subscribe calls `listener` after every state change and returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** start sends bonds and facets for the initial inputs now, without the debounce. */
  start(): void;
  setFilters(filters: ScreenerFilters): void;
  setSort(sort: ScreenerSort): void;
  setVolumePeriod(volumePeriod: VolumePeriod): void;
  setGrouped(grouped: boolean): void;
  setIssuerSearch(issuerSearch: string): void;
  /** loadMore requests the next page when the list is loaded, has a nextToken and no page call runs; it is also the page Retry. */
  loadMore(): void;
  /** retry resends the failed bonds and facets calls. */
  retry(): void;
  /** expand loads one issuer group's bonds with one bonds call; again after an error, it retries. */
  expand(groupKey: string): void;
  /**
   * loadMoreInGroup requests a loaded group's next page with its nextToken when no call of that
   * group runs, and appends its rows; it is also that page's Retry.
   */
  loadMoreInGroup(groupKey: string): void;
  collapse(groupKey: string): void;
  /** dispose cancels the debounce, aborts every call and drops the listeners; later commands do nothing. */
  dispose(): void;
}

/** idleSlice is a slice with nothing asked. */
function idleSlice<T>(): Slice<T> {
  return { status: 'idle', retrying: null, data: null, error: null };
}

/** IDLE_PAGING is the paging state with no page call. */
const IDLE_PAGING: PagingState = { status: 'idle', retrying: null, error: null };

/** failureOf returns the Failure of an error thrown by a call. */
function failureOf(error: unknown): Failure {
  if (!(error instanceof ApiError)) {
    return { kind: 'unexpected' };
  }
  return error.status === undefined
    ? { kind: error.kind }
    : { kind: error.kind, status: error.status };
}

/**
 * abortableSleep returns a Sleep on `timers` that rejects with the signal's reason when `signal`
 * aborts, so a superseded call stops during its retry wait.
 */
export function abortableSleep(timers: Timers, signal: AbortSignal): Sleep {
  return (ms) =>
    new Promise<void>((resolve, reject) => {
      if (signal.aborted) {
        reject(signal.reason);
        return;
      }
      const onAbort = (): void => {
        timers.clearTimeout(handle);
        reject(signal.reason);
      };
      const handle = timers.setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      signal.addEventListener('abort', onAbort, { once: true });
    });
}

/** Query links the calls of one change: a failed call of a joint query fails both. */
interface Query {
  readonly joint: boolean;
}

/** createQueryLifecycle returns the lifecycle for `initial` inputs; nothing is sent before a change or start(). */
export function createQueryLifecycle(deps: LifecycleDeps, initial: QueryInputs): QueryLifecycle {
  const { client, timers, random } = deps;
  const debounceMs = deps.debounceMs ?? QUERY_DEBOUNCE_MS;
  let state: LifecycleState = {
    inputs: initial,
    list: idleSlice(),
    paging: IDLE_PAGING,
    facets: idleSlice(),
    groups: {},
  };
  const listeners = new Set<() => void>();
  /** calls holds the controller of the call in flight for each slot: bonds, facets, page, group:<key>. */
  const calls = new Map<string, AbortController>();
  /** queries holds the query each bonds or facets call belongs to. */
  const queries = new Map<string, Query>();
  const dirty = { bonds: false, facets: false };
  let timer: unknown = undefined;
  let disposed = false;

  const update = (next: Partial<LifecycleState>): void => {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  };

  const abort = (slot: string): void => {
    calls.get(slot)?.abort();
    calls.delete(slot);
  };

  /** abortList aborts the bonds call, the page call and every group call, and collapses groups. */
  const abortList = (): void => {
    [...calls.keys()].filter((slot) => slot !== 'facets').forEach(abort);
  };

  /**
   * send runs `call` in `slot` with retries, aborting the slot's previous call. `onRetry` reports
   * each retry; `onDone` and `onFail` run only while the call is still current, so a superseded
   * response is discarded.
   */
  const send = <T>(
    slot: string,
    call: (signal: AbortSignal) => Promise<T>,
    onRetry: (reason: RetryReason) => void,
    onDone: (result: T) => void,
    onFail: (failure: Failure) => void,
  ): void => {
    abort(slot);
    const controller = new AbortController();
    calls.set(slot, controller);
    const { signal } = controller;
    const current = (): boolean => calls.get(slot) === controller;
    let lastKind: ApiErrorKind | null = null;
    const attempt = async (): Promise<T> => {
      try {
        return await call(signal);
      } catch (error) {
        lastKind = error instanceof ApiError ? error.kind : null;
        throw error;
      }
    };
    // withRetries sleeps once before each retry and only for a retried kind, so the sleep is the
    // retry signal and the last error's kind is its reason (LLD 3.2).
    const sleep = abortableSleep(timers, signal);
    const sleepAndReport: Sleep = (ms) => {
      if (current()) {
        onRetry(lastKind === 'network' ? 'network' : 'busy');
      }
      return sleep(ms);
    };
    withRetries(attempt, random, sleepAndReport).then(
      (result) => {
        if (current()) {
          calls.delete(slot);
          onDone(result);
        }
      },
      (error: unknown) => {
        if (current()) {
          calls.delete(slot);
          onFail(failureOf(error));
        }
      },
    );
  };

  const bondsRequest = (mode: BondsMode, pageToken?: string): BondsRequest => {
    const { filters, sort, volumePeriod } = state.inputs;
    return pageToken === undefined
      ? { filters, sort, volumePeriod, mode }
      : { filters, sort, volumePeriod, mode, pageToken };
  };

  /**
   * failQuery fails both calls of a joint query, aborting the other one; rows and counts are cleared.
   * The other call is left alone when a newer change has superseded it (sent or still debouncing).
   */
  const failQuery = (query: Query, slot: 'bonds' | 'facets', failure: Failure): void => {
    const error = { status: 'error', retrying: null, data: null, error: failure } as const;
    if (!query.joint) {
      update(slot === 'bonds' ? { list: error } : { facets: error });
      return;
    }
    const other = slot === 'bonds' ? 'facets' : 'bonds';
    const linked = queries.get(other) === query && !dirty[other];
    if (linked) {
      abort(other);
    }
    if (slot === 'facets' && !linked) {
      update({ facets: error });
      return;
    }
    abortList();
    update({
      list: error,
      facets: slot === 'facets' || linked ? error : state.facets,
      paging: IDLE_PAGING,
      groups: {},
    });
  };

  /** markBondsLoading aborts the list calls and marks the list loading; its rows stay until replaced. */
  const markBondsLoading = (): void => {
    abortList();
    update({
      list: { ...state.list, status: 'loading', retrying: null, error: null },
      paging: IDLE_PAGING,
      groups: {},
    });
  };

  /** markFacetsLoading aborts the facets call and marks the counts loading. */
  const markFacetsLoading = (): void => {
    abort('facets');
    update({ facets: { ...state.facets, status: 'loading', retrying: null, error: null } });
  };

  const sendBonds = (query: Query): void => {
    markBondsLoading();
    queries.set('bonds', query);
    const request = bondsRequest(state.inputs.grouped ? { kind: 'groups' } : { kind: 'bonds' });
    send(
      'bonds',
      (signal) => client.listBonds(request, signal),
      (retrying) => update({ list: { ...state.list, retrying } }),
      (data) => update({ list: { status: 'loaded', retrying: null, data, error: null } }),
      (failure) => failQuery(query, 'bonds', failure),
    );
  };

  const sendFacets = (query: Query): void => {
    markFacetsLoading();
    queries.set('facets', query);
    const { filters, issuerSearch } = state.inputs;
    const request = issuerSearch === '' ? { filters } : { filters, issuerSearch };
    send(
      'facets',
      (signal) => client.getFacets(request, signal),
      (retrying) => update({ facets: { ...state.facets, retrying } }),
      (data) => update({ facets: { status: 'loaded', retrying: null, data, error: null } }),
      (failure) => failQuery(query, 'facets', failure),
    );
  };

  /** flush sends the calls the changes since the last flush need, as one query. */
  const flush = (): void => {
    timer = undefined;
    const query: Query = { joint: dirty.bonds && dirty.facets };
    const { bonds, facets } = dirty;
    dirty.bonds = false;
    dirty.facets = false;
    if (bonds) {
      sendBonds(query);
    }
    if (facets) {
      sendFacets(query);
    }
  };

  /**
   * change applies `inputs` and restarts the debounce. The affected results are marked loading and
   * their calls aborted at once, so an earlier result is never shown as current (AC-16).
   */
  const change = (inputs: Partial<QueryInputs>, bonds: boolean, facets: boolean): void => {
    update({ inputs: { ...state.inputs, ...inputs } });
    if (bonds) {
      dirty.bonds = true;
      markBondsLoading();
    }
    if (facets) {
      dirty.facets = true;
      markFacetsLoading();
    }
    if (timer !== undefined) {
      timers.clearTimeout(timer);
    }
    timer = timers.setTimeout(flush, debounceMs);
  };

  const loadMore = (): void => {
    const { list, paging } = state;
    const token = list.data?.nextToken;
    if (list.status !== 'loaded' || token == null || paging.status === 'loading') {
      return;
    }
    update({ paging: { status: 'loading', retrying: null, error: null } });
    const request = bondsRequest(
      state.inputs.grouped ? { kind: 'groups' } : { kind: 'bonds' },
      token,
    );
    send(
      'page',
      (signal) => client.listBonds(request, signal),
      (retrying) => update({ paging: { ...state.paging, retrying } }),
      (page) => {
        const before = state.list.data ?? page;
        const groups =
          before.groups === null ? page.groups : [...before.groups, ...(page.groups ?? [])];
        const data = { ...page, items: [...before.items, ...page.items], groups };
        update({ list: { ...state.list, data }, paging: IDLE_PAGING });
      },
      (error) => update({ paging: { status: 'error', retrying: null, error } }),
    );
  };

  const setGroup = (groupKey: string, slice: Slice<BondPageView>): void => {
    update({ groups: { ...state.groups, [groupKey]: { ...slice, paging: IDLE_PAGING } } });
  };

  /** patchGroup replaces an expanded group's slice with `next(group)`; a collapsed group is left out. */
  const patchGroup = (groupKey: string, next: (group: GroupSlice) => GroupSlice): void => {
    const group = state.groups[groupKey];
    if (group !== undefined) {
      update({ groups: { ...state.groups, [groupKey]: next(group) } });
    }
  };

  const expand = (groupKey: string): void => {
    const known = state.groups[groupKey];
    if (
      !state.inputs.grouped ||
      state.list.status !== 'loaded' ||
      (known && known.status !== 'error')
    ) {
      return;
    }
    setGroup(groupKey, { status: 'loading', retrying: null, data: null, error: null });
    const request = bondsRequest({ kind: 'group', groupKey });
    send(
      `group:${groupKey}`,
      (signal) => client.listBonds(request, signal),
      (retrying) => setGroup(groupKey, { status: 'loading', retrying, data: null, error: null }),
      (data) => setGroup(groupKey, { status: 'loaded', retrying: null, data, error: null }),
      (error) => setGroup(groupKey, { status: 'error', retrying: null, data: null, error }),
    );
  };

  /**
   * loadMoreInGroup sends one bonds call with the group and its nextToken in the group's own slot,
   * so collapsing it or a list change aborts it, and appends the page's rows to the group's.
   */
  const loadMoreInGroup = (groupKey: string): void => {
    const group = state.groups[groupKey];
    const token = group?.data?.nextToken;
    if (group?.status !== 'loaded' || token == null || group.paging.status === 'loading') {
      return;
    }
    const setPaging = (paging: PagingState): void => {
      patchGroup(groupKey, (current) => ({ ...current, paging }));
    };
    setPaging({ status: 'loading', retrying: null, error: null });
    const request = bondsRequest({ kind: 'group', groupKey }, token);
    send(
      `group:${groupKey}`,
      (signal) => client.listBonds(request, signal),
      (retrying) => setPaging({ status: 'loading', retrying, error: null }),
      (next) => {
        patchGroup(groupKey, (current) => {
          const items = [...(current.data?.items ?? []), ...next.items];
          return { ...current, data: { ...next, items }, paging: IDLE_PAGING };
        });
      },
      (error) => setPaging({ status: 'error', retrying: null, error }),
    );
  };

  /** live wraps a command so it does nothing after dispose(). */
  const live =
    <A extends unknown[]>(command: (...args: A) => void) =>
    (...args: A): void => {
      if (!disposed) {
        command(...args);
      }
    };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start: live(() => {
      dirty.bonds = true;
      dirty.facets = true;
      if (timer !== undefined) {
        timers.clearTimeout(timer);
      }
      flush();
    }),
    setFilters: live((filters: ScreenerFilters) => change({ filters }, true, true)),
    setSort: live((sort: ScreenerSort) => change({ sort }, true, false)),
    setVolumePeriod: live((volumePeriod: VolumePeriod) => change({ volumePeriod }, true, false)),
    setGrouped: live((grouped: boolean) => change({ grouped }, true, false)),
    setIssuerSearch: live((issuerSearch: string) => change({ issuerSearch }, false, true)),
    loadMore: live(loadMore),
    retry: live(() => {
      const bonds = state.list.status === 'error';
      const facets = state.facets.status === 'error';
      const query: Query = { joint: bonds && facets };
      if (bonds) {
        sendBonds(query);
      }
      if (facets) {
        sendFacets(query);
      }
    }),
    expand: live(expand),
    loadMoreInGroup: live(loadMoreInGroup),
    collapse: live((groupKey: string) => {
      abort(`group:${groupKey}`);
      update({
        groups: Object.fromEntries(
          Object.entries(state.groups).filter(([key]) => key !== groupKey),
        ),
      });
    }),
    dispose: () => {
      disposed = true;
      if (timer !== undefined) {
        timers.clearTimeout(timer);
        timer = undefined;
      }
      [...calls.keys()].forEach(abort);
      listeners.clear();
    },
  };
}
