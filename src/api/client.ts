// The screener API client (LLD 3.2, AC-3): the only file that calls fetch. Calls are relative,
// same-origin GETs with credentials omitted, answered within 10 seconds, and every failure is an
// ApiError, except an AbortError from a superseded request and any other unexpected error from
// fetch, which are rethrown untouched.
import type {
  BondDetailView,
  BondPageView,
  BondPositionView,
  FacetsView,
  VolumesView,
} from '../domain/viewTypes';
import { ApiError, errorForStatus, type ApiErrorKind } from './errors';
import {
  bondDetailUrl,
  bondsUrl,
  facetsUrl,
  positionUrl,
  volumesUrl,
  type BondDetailRequest,
  type BondsRequest,
  type FacetsRequest,
  type PositionRequest,
  type VolumesRequest,
} from './queries';
import { isBondDetail, isBondPage, isBondPosition, isFacets, isVolumes } from './shape';

/** TIMEOUT_MS is how long a call may take, body included, before it is aborted as a timeout. */
export const TIMEOUT_MS = 10_000;

/** ScreenerClient reads the screener endpoints; app injects HttpScreenerClient. */
export interface ScreenerClient {
  /** listBonds returns one page of bonds or issuer groups, or throws ApiError. */
  listBonds(request: BondsRequest, signal: AbortSignal): Promise<BondPageView>;
  /** getFacets returns the counts, histograms and totals, or throws ApiError. */
  getFacets(request: FacetsRequest, signal: AbortSignal): Promise<FacetsView>;
  /** getBondDetail returns one bond's details for a quantity, or throws ApiError (404: notFound). */
  getBondDetail(request: BondDetailRequest, signal: AbortSignal): Promise<BondDetailView>;
  /** getVolumes returns a bond's or its issuer's volume series, or throws ApiError. */
  getVolumes(request: VolumesRequest, signal: AbortSignal): Promise<VolumesView>;
  /** getPosition returns a bond's place in the list and its neighbours, or throws ApiError. */
  getPosition(request: PositionRequest, signal: AbortSignal): Promise<BondPositionView>;
}

/** FetchFn is the part of fetch the client uses; tests pass a fake. */
export type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/** Timers schedule and cancel the timeout; tests pass fake timers. */
export interface Timers {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** ClientOptions are the client's dependencies; each defaults to the browser's. */
export interface ClientOptions {
  readonly fetch?: FetchFn;
  readonly timers?: Timers;
}

/** browserFetch is the page's fetch. */
const browserFetch: FetchFn = (url, init) => fetch(url, init);

/** browserTimers are the page's timers. */
const browserTimers: Timers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** HttpScreenerClient is the ScreenerClient over fetch. */
export class HttpScreenerClient implements ScreenerClient {
  private readonly fetchFn: FetchFn;
  private readonly timers: Timers;

  /** Creates a client with injected fetch and timers, the browser's by default. */
  constructor(options: ClientOptions = {}) {
    this.fetchFn = options.fetch ?? browserFetch;
    this.timers = options.timers ?? browserTimers;
  }

  /** listBonds calls GET /v1/screener/bonds with the request's canonical query. */
  listBonds(request: BondsRequest, signal: AbortSignal): Promise<BondPageView> {
    return this.getJson(bondsUrl(request), signal, isBondPage);
  }

  /** getFacets calls GET /v1/screener/facets with the filters and issuerSearch only. */
  getFacets(request: FacetsRequest, signal: AbortSignal): Promise<FacetsView> {
    return this.getJson(facetsUrl(request), signal, isFacets);
  }

  /** getBondDetail calls GET /v1/screener/bonds/{isin} with quantity when it is not 1. */
  getBondDetail(request: BondDetailRequest, signal: AbortSignal): Promise<BondDetailView> {
    return this.getJson(bondDetailUrl(request), signal, isBondDetail);
  }

  /** getVolumes calls GET /v1/screener/bonds/{isin}/volumes with the values that are not defaults. */
  getVolumes(request: VolumesRequest, signal: AbortSignal): Promise<VolumesView> {
    return this.getJson(volumesUrl(request), signal, isVolumes);
  }

  /** getPosition calls GET /v1/screener/bonds/{isin}/position with the flat list's query. */
  getPosition(request: PositionRequest, signal: AbortSignal): Promise<BondPositionView> {
    return this.getJson(positionUrl(request), signal, isBondPosition);
  }

  /**
   * getJson sends one GET to `url` and returns its body when `check` accepts it. The caller's
   * signal and the timeout both abort the call; only the timeout becomes an ApiError.
   */
  private async getJson<T>(
    url: string,
    signal: AbortSignal,
    check: (body: unknown) => body is T,
  ): Promise<T> {
    const controller = new AbortController();
    const forward = (): void => controller.abort(signal.reason);
    if (signal.aborted) {
      forward();
    } else {
      signal.addEventListener('abort', forward, { once: true });
    }
    let timedOut = false;
    const timer = this.timers.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);
    /** failure returns the error to throw for `error`; anything unexpected becomes `fallback`. */
    const failure = (error: unknown, fallback: ApiErrorKind | null): unknown => {
      if (timedOut) {
        return new ApiError('timeout');
      }
      if (signal.aborted) {
        return error;
      }
      if (error instanceof TypeError) {
        return new ApiError('network');
      }
      return fallback === null ? error : new ApiError(fallback);
    };
    try {
      let response: Response;
      try {
        response = await this.fetchFn(url, {
          method: 'GET',
          credentials: 'omit',
          signal: controller.signal,
        });
      } catch (error) {
        throw failure(error, null);
      }
      if (!response.ok) {
        throw errorForStatus(response.status);
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch (error) {
        throw failure(error, 'server');
      }
      if (!check(body)) {
        throw new ApiError('server');
      }
      return body;
    } finally {
      this.timers.clearTimeout(timer);
      signal.removeEventListener('abort', forward);
    }
  }
}
