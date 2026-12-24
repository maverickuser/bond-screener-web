// The URL codec (LLD 3.3, AC-18): the only file that reads location or changes history. The query
// string uses the API's parameter names in canonical order, so a shared link is the query the page
// sends; unknown or invalid parameters are dropped on read and never written.
import { canonicalQuery } from '../domain/canonicalQuery';
import {
  BACKINGS,
  INTEREST_FREQUENCIES,
  ISSUER_TYPES,
  RATING_AGENCIES,
  RATING_GRADES,
  REPAYMENT_PRIORITIES,
  SHARES_LISTED,
  STRUCTURES,
  TAX_TREATMENTS,
} from '../domain/enums';
import {
  canonicalPrice,
  canonicalRange,
  emptyFilters,
  filterParams,
  MAX_INDUSTRIES,
  MAX_INDUSTRY_LENGTH,
  MAX_ISSUER_LENGTH,
  MAX_ISSUERS,
  MAX_SEARCH_LENGTH,
  type BoundRange,
  type PriceRange,
  type RangeKind,
  type ScreenerFilters,
} from '../domain/filters';
import { DEFAULT_SORT, effectiveOrder, isSortKey, type ScreenerSort } from '../domain/sort';
import { BOND_PARAM, FROM_LIST, FROM_PARAM, ISIN_PATTERN } from '../domain/bondPage';

// The API limits live in domain, so the filter rail refuses the same input this reader drops.
export {
  MAX_INDUSTRIES,
  MAX_INDUSTRY_LENGTH,
  MAX_ISSUER_LENGTH,
  MAX_ISSUERS,
  MAX_SEARCH_LENGTH,
} from '../domain/filters';

/** URL_SETTLE_MS is the debounce window of URL writes, the query lifecycle's 250 ms (LLD 4.1). */
export const URL_SETTLE_MS = 250;

/** UrlState is what the URL holds: the filters and the sort. */
export interface UrlState {
  readonly filters: ScreenerFilters;
  readonly sort: ScreenerSort;
}

/** HistoryPort is the browser history as the URL writer needs it; tests pass a fake. */
export interface HistoryPort {
  /** query returns the current query string without its leading "?". */
  query(): string;
  /** replace replaces the current entry's query string. */
  replace(query: string): void;
  /** push adds a history entry with the query string. */
  push(query: string): void;
}

/** Timers schedule and cancel the settle timer; tests pass fake timers. */
export interface Timers {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** UrlWriter writes the URL for each change and ends the debounce window on demand. */
export interface UrlWriter {
  write(filters: ScreenerFilters, sort: ScreenerSort): void;
  /** settle ends the debounce window now, for example after Back (popstate) or on unmount. */
  settle(): void;
}

/** single returns a single-valued parameter's value, or undefined when absent or repeated. */
function single(params: URLSearchParams, name: string): string | undefined {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

/** members returns the enum members the parameter names, each once, in the API's order. */
function members<T extends string>(params: URLSearchParams, name: string, all: readonly T[]): T[] {
  const given = params.getAll(name);
  return all.filter((member) => given.includes(member));
}

/** flag returns a "true" or "false" parameter as a boolean, and false for anything else. */
function flag(params: URLSearchParams, name: string): boolean {
  return single(params, name) === 'true';
}

/** range returns a range read from its two bounds: canonical when active, else the whole range. */
function range(params: URLSearchParams, names: [string, string], kind: RangeKind): BoundRange {
  const whole = emptyFilters()[kind];
  const read: BoundRange = [
    single(params, names[0]) ?? whole[0],
    single(params, names[1]) ?? whole[1],
  ];
  return canonicalRange(read, kind) ?? whole;
}

/** price returns the price range of priceMin and priceMax: canonical when valid, else open. */
function price(params: URLSearchParams): PriceRange {
  return (
    canonicalPrice([single(params, 'priceMin') ?? '', single(params, 'priceMax') ?? '']) ?? ['', '']
  );
}

/**
 * names returns a parameter's distinct values of 1 to maxLength code units in URL order, at most
 * maxCount; a value outside that length is dropped before the cap is applied.
 */
function names(
  params: URLSearchParams,
  name: string,
  maxLength: number,
  maxCount: number,
): string[] {
  const valid = params
    .getAll(name)
    .filter((value) => value.length >= 1 && value.length <= maxLength);
  return [...new Set(valid)].slice(0, maxCount);
}

/** searchText returns the search text, trimmed with inner whitespace collapsed; too long is dropped. */
function searchText(params: URLSearchParams): string {
  const text = (single(params, 'q') ?? '').trim().replace(/\s+/g, ' ');
  return text.length <= MAX_SEARCH_LENGTH ? text : '';
}

/**
 * sortOf returns the sort the URL names; an order equal to the key's default is left absent. A sort
 * that is present but invalid or repeated drops the order too, since it was meant for that sort.
 */
function sortOf(params: URLSearchParams): ScreenerSort {
  const keyText = single(params, 'sort');
  const key = keyText !== undefined && isSortKey(keyText) ? keyText : DEFAULT_SORT.key;
  if (params.has('sort') && key !== keyText) {
    return { key };
  }
  const order = single(params, 'order');
  if ((order === 'asc' || order === 'desc') && order !== effectiveOrder({ key })) {
    return { key, order };
  }
  return { key };
}

/**
 * readFilters returns the filters and sort of a query string (location.search, with or without
 * "?"). Unknown parameters, unknown enum values, off-grid or crossed ranges, repeated single-valued
 * parameters, search text over MAX_SEARCH_LENGTH, and issuers and industries past their limits are dropped.
 */
export function readFilters(search: string): UrlState {
  const params = new URLSearchParams(search);
  const filters: ScreenerFilters = {
    q: searchText(params),
    issuers: names(params, 'issuer', MAX_ISSUER_LENGTH, MAX_ISSUERS),
    ratingGrades: members(params, 'ratingGrade', RATING_GRADES),
    ratingAgencies: members(params, 'ratingAgency', RATING_AGENCIES),
    coupon: range(params, ['couponMin', 'couponMax'], 'coupon'),
    maturityYears: range(params, ['maturityMinYears', 'maturityMaxYears'], 'maturityYears'),
    includeMatured: flag(params, 'includeMatured'),
    issuerTypes: members(params, 'issuerType', ISSUER_TYPES),
    security: members(params, 'security', BACKINGS),
    seniority: members(params, 'seniority', REPAYMENT_PRIORITIES),
    interestFrequencies: members(params, 'interestFrequency', INTEREST_FREQUENCIES),
    structures: members(params, 'structure', STRUCTURES),
    hideDefaults: flag(params, 'hideDefaults'),
    price: price(params),
    creditEnhanced: flag(params, 'creditEnhanced'),
    industries: names(params, 'industry', MAX_INDUSTRY_LENGTH, MAX_INDUSTRIES),
    industryNotKnown: flag(params, 'industryNotKnown'),
    taxTreatments: members(params, 'taxTreatment', TAX_TREATMENTS),
    sharesListed: members(params, 'sharesListed', SHARES_LISTED),
  };
  return { filters, sort: sortOf(params) };
}

/** ListContext is the list a bond page was opened from: its filters, sort and canonical query. */
export interface ListContext extends UrlState {
  readonly query: string;
}

/** BondLanding is the bond page a URL opens, with the reader's list when the URL carries it. */
export interface BondLanding {
  readonly isin: string;
  readonly list: ListContext | null;
}

/** listContext returns the list of a URL with exactly one `from=list` (decision 0018), else null. */
function listContext(search: string): ListContext | null {
  if (single(new URLSearchParams(search), FROM_PARAM) !== FROM_LIST) {
    return null;
  }
  const { filters, sort } = readFilters(search);
  return { filters, sort, query: writeFilters(filters, sort) };
}

/**
 * readBond returns the bond page a query string opens (`bond=<ISIN>`, decision 0006), its ISIN
 * upper-cased, or null when there is none, more than one, or one that is not 12 letters or digits.
 */
export function readBond(search: string): BondLanding | null {
  const values = new URLSearchParams(search).getAll(BOND_PARAM);
  const [isin] = values;
  return values.length === 1 && isin !== undefined && ISIN_PATTERN.test(isin)
    ? { isin: isin.toUpperCase(), list: listContext(search) }
    : null;
}

/** rawQuery returns the canonical query of filters and sort, before the reader's checks. */
function rawQuery(filters: ScreenerFilters, sort: ScreenerSort): string {
  return canonicalQuery({ ...filterParams(filters), sort: sort.key, order: effectiveOrder(sort) });
}

/**
 * writeFilters returns the canonical query string (without "?") of filters and sort. It passes
 * through readFilters, so a value the reader would drop is never written or sent.
 */
export function writeFilters(filters: ScreenerFilters, sort: ScreenerSort): string {
  const checked = readFilters(rawQuery(filters, sort));
  return rawQuery(checked.filters, checked.sort);
}

/** canonicalSearch returns the canonical form of any query string, as writeFilters would write it. */
export function canonicalSearch(search: string): string {
  const read = readFilters(search);
  return writeFilters(read.filters, read.sort);
}

/**
 * createUrlWriter returns a writer that keeps the URL in step with the filters. On the first write a
 * non-canonical landing query is replaced by its canonical form, which adds no history entry. Then a
 * change while the URL is settled pushes an entry, so Back returns to the previous filter set;
 * changes within settleMs of the last write replace that entry; a query equal to the current one in
 * canonical form (however the browser encoded it) writes nothing.
 */
export function createUrlWriter(
  port: HistoryPort,
  timers: Timers,
  settleMs: number = URL_SETTLE_MS,
): UrlWriter {
  let pending: unknown = undefined;
  let landed = false;
  const settle = (): void => {
    if (pending !== undefined) {
      timers.clearTimeout(pending);
      pending = undefined;
    }
  };
  const write = (filters: ScreenerFilters, sort: ScreenerSort): void => {
    const query = writeFilters(filters, sort);
    const current = canonicalSearch(port.query());
    if (!landed) {
      landed = true;
      if (current !== port.query()) {
        port.replace(current);
      }
    }
    if (query === current) {
      return;
    }
    if (pending === undefined) {
      port.push(query);
    } else {
      timers.clearTimeout(pending);
      port.replace(query);
    }
    pending = timers.setTimeout(() => {
      pending = undefined;
    }, settleMs);
  };
  return { write, settle };
}

/** urlOf returns the same-document URL of a query: the current path, "?query" when non-empty, and the hash. */
function urlOf(query: string): string {
  return `${location.pathname}${query === '' ? '' : `?${query}`}${location.hash}`;
}

/** browserHistory returns the page's history and location as a HistoryPort, for app wiring. */
export function browserHistory(): HistoryPort {
  return {
    query: () => location.search.replace(/^\?/, ''),
    replace: (query) => history.replaceState(history.state, '', urlOf(query)),
    push: (query) => history.pushState(null, '', urlOf(query)),
  };
}
