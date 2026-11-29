// Canonical query strings (LLD 3.1, AC-3, AC-18): equal screens give byte-identical URLs, so they
// share one CloudFront cache entry.
import { DEFAULT_SORT, defaultOrder, isSortKey } from './sort';
import { DEFAULT_VOLUME_PERIOD } from './volumePeriod';

/** QueryValue is one parameter: text, a flag, repeated values, or absent (undefined). */
export type QueryValue = string | boolean | readonly string[] | undefined;

/** QueryParams maps the API's parameter names to their values. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** DEFAULTS are the parameters with an API default, and that default as sent. order is per sort. */
const DEFAULTS: Readonly<Record<string, string>> = {
  includeMatured: 'false',
  hideDefaults: 'false',
  sort: DEFAULT_SORT.key,
  volumePeriod: DEFAULT_VOLUME_PERIOD,
};

/** valuesOf returns a parameter's non-empty values as sent; a flag is "true" or "false". */
function valuesOf(value: QueryValue): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (typeof value === 'boolean') {
    return [String(value)];
  }
  return (typeof value === 'string' ? [value] : value).filter((text) => text !== '');
}

/** defaultOf returns the value of `key` that the API assumes when it is absent, if any. */
function defaultOf(key: string, params: QueryParams): string | undefined {
  if (key !== 'order') {
    return DEFAULTS[key];
  }
  const sort = params['sort'];
  return defaultOrder(typeof sort === 'string' && isSortKey(sort) ? sort : DEFAULT_SORT.key);
}

/**
 * canonicalQuery returns the query string (without "?") for params: names sorted, each name's values
 * sorted and de-duplicated (code-unit order, never locale order), empty values and values equal to the
 * API's default omitted, and names and values percent-encoded. The result does not depend on the order
 * of names or values in params.
 */
export function canonicalQuery(params: QueryParams): string {
  const pairs: string[] = [];
  for (const key of Object.keys(params).sort()) {
    const fallback = defaultOf(key, params);
    const values = [...new Set(valuesOf(params[key]))].sort();
    for (const value of values) {
      if (value !== fallback) {
        pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
      }
    }
  }
  return pairs.join('&');
}
