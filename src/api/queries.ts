// Request paths of the two screener endpoints (LLD 3.2, AC-3): relative, same-origin, with canonical
// query strings, so equal screens share one CloudFront cache entry. Facets never carries list
// parameters (sort, order, volumePeriod, groupBy, group, pageToken), which the API refuses with 400.
import { canonicalQuery } from '../domain/canonicalQuery';
import { filterParams, type ScreenerFilters } from '../domain/filters';
import type { ScreenerSort } from '../domain/sort';
import type { SeriesPeriod, VolumeBucket, VolumeScope } from '../domain/viewTypes';
import type { VolumePeriod } from '../domain/volumePeriod';

/** BONDS_PATH and FACETS_PATH are the endpoints, relative to the site's origin. */
export const BONDS_PATH = '/v1/screener/bonds';
export const FACETS_PATH = '/v1/screener/facets';

/**
 * BondsMode is the shape of a bonds list: one row per bond, one row per issuer (`groupBy=issuer`),
 * or the bonds of one expanded issuer group (`group=<groupKey>`).
 */
export type BondsMode =
  | { readonly kind: 'bonds' }
  | { readonly kind: 'groups' }
  | { readonly kind: 'group'; readonly groupKey: string };

/** BondsRequest is one bonds call; pageToken is the previous page's nextToken, absent for page 1. */
export interface BondsRequest {
  readonly filters: ScreenerFilters;
  readonly sort: ScreenerSort;
  readonly volumePeriod: VolumePeriod;
  readonly mode: BondsMode;
  readonly pageToken?: string;
}

/** FacetsRequest is one facets call; issuerSearch narrows the issuers list. */
export interface FacetsRequest {
  readonly filters: ScreenerFilters;
  readonly issuerSearch?: string;
}

/** toBondsQuery returns the canonical bonds query string (without "?"); defaults are omitted. */
export function toBondsQuery(
  filters: ScreenerFilters,
  sort: ScreenerSort,
  volumePeriod: VolumePeriod,
  mode: BondsMode,
  pageToken?: string,
): string {
  return canonicalQuery({
    ...filterParams(filters),
    sort: sort.key,
    order: sort.order,
    volumePeriod,
    groupBy: mode.kind === 'groups' ? 'issuer' : undefined,
    group: mode.kind === 'group' ? mode.groupKey : undefined,
    pageToken,
  });
}

/** PositionRequest is one position call: the bond and the list it is placed in (decision 0018). */
export interface PositionRequest {
  readonly isin: string;
  readonly filters: ScreenerFilters;
  readonly sort: ScreenerSort;
  readonly volumePeriod: VolumePeriod;
}

/** toPositionQuery returns the bonds query of the flat list: no grouping and no page token. */
export function toPositionQuery(
  filters: ScreenerFilters,
  sort: ScreenerSort,
  volumePeriod: VolumePeriod,
): string {
  return toBondsQuery(filters, sort, volumePeriod, { kind: 'bonds' });
}

/** toFacetsQuery returns the canonical facets query string: the filters and issuerSearch only. */
export function toFacetsQuery(filters: ScreenerFilters, issuerSearch?: string): string {
  return canonicalQuery({ ...filterParams(filters), issuerSearch });
}

/** BondDetailRequest is one bond details call: the ISIN and the number of bonds to work out. */
export interface BondDetailRequest {
  readonly isin: string;
  readonly quantity: number;
}

/**
 * bondDetailUrl returns the relative URL of a bond details request; quantity 1, the API's default,
 * is left out so the common page shares one cache entry. The ISIN is encoded as a path segment.
 */
export function bondDetailUrl(request: BondDetailRequest): string {
  const path = `${BONDS_PATH}/${encodeURIComponent(request.isin)}`;
  return withQuery(path, canonicalQuery({ quantity: String(request.quantity) }, DETAIL_DEFAULTS));
}

/** DETAIL_DEFAULTS are the bond details call's parameter defaults (DPS decision 0014). */
const DETAIL_DEFAULTS = { quantity: '1' } as const;

/** VOLUMES_DEFAULTS are the volume series call's parameter defaults (DPS decision 0015). */
const VOLUMES_DEFAULTS = { scope: 'BOND', period: '3M', bucket: 'DAY' } as const;

/** VolumesRequest is one volume series call (decision 0007): the bond, scope, period and bucket. */
export interface VolumesRequest {
  readonly isin: string;
  readonly scope: VolumeScope;
  readonly period: SeriesPeriod;
  readonly bucket: VolumeBucket;
  /** from and to are the reader's own first and last day, instead of the period; '' is unset. */
  readonly from?: string;
  readonly to?: string;
  /** minUnits and maxUnits are the reader's own range per bar; '' is unset. */
  readonly minUnits?: string;
  readonly maxUnits?: string;
}

/** volumesUrl returns the relative URL of a volume series request; the API's defaults are left out. */
export function volumesUrl(request: VolumesRequest): string {
  const path = `${BONDS_PATH}/${encodeURIComponent(request.isin)}/volumes`;
  const { scope, bucket, from = '', to = '', minUnits = '', maxUnits = '' } = request;
  // The API refuses a period beside chosen days
  const period = from === '' && to === '' ? request.period : '';
  const params = { scope, period, bucket, from, to, minUnits, maxUnits };
  return withQuery(path, canonicalQuery(params, VOLUMES_DEFAULTS));
}

/** withQuery joins a path and a query string, leaving out "?" when the query is empty. */
function withQuery(path: string, query: string): string {
  return query === '' ? path : `${path}?${query}`;
}

/** positionUrl returns the relative URL of a position request, the ISIN as one path segment. */
export function positionUrl(request: PositionRequest): string {
  const path = `${BONDS_PATH}/${encodeURIComponent(request.isin)}/position`;
  return withQuery(path, toPositionQuery(request.filters, request.sort, request.volumePeriod));
}

/** bondsUrl returns the relative URL of a bonds request. */
export function bondsUrl(request: BondsRequest): string {
  const { filters, sort, volumePeriod, mode, pageToken } = request;
  return withQuery(BONDS_PATH, toBondsQuery(filters, sort, volumePeriod, mode, pageToken));
}

/** facetsUrl returns the relative URL of a facets request. */
export function facetsUrl(request: FacetsRequest): string {
  return withQuery(FACETS_PATH, toFacetsQuery(request.filters, request.issuerSearch));
}
