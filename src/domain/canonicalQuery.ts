// Canonical query strings (LLD 3.1, AC-3, AC-18): equal screens give byte-identical URLs, so they
// share one CloudFront cache entry.
import { DEFAULT_SORT, defaultOrder, isSortKey } from './sort';
import { DEFAULT_VOLUME_PERIOD } from './volumePeriod';

/** QueryValue is one parameter: text, a flag, repeated values, or absent (undefined). */
export type QueryValue = string | boolean | readonly string[] | undefined;

/** QueryParams maps the API's parameter names to their values. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/**
 * DEFAULTS are the screener's parameters with an API default, and that default as sent; order is per
 * sort. Another endpoint passes its own defaults to canonicalQuery, so a name it shares with another
 * endpoint is never dropped by that endpoint's default.
 */
const DEFAULTS: Readonly<Record<string, string>> = {
  includeMatured: 'false',
  hideDefaults: 'false',
  creditEnhanced: 'false',
  industryNotKnown: 'false',
  sort: DEFAULT_SORT.key,
  volumePeriod: DEFAULT_VOLUME_PERIOD,
};

/** LONE_SURROGATE matches a UTF-16 surrogate without its pair, which encodeURIComponent rejects. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/**
 * wellFormed replaces each lone surrogate (as pasted text can hold) with U+FFFD, as
 * String.prototype.toWellFormed does; the TypeScript lib (ES2023) does not declare that method.
 */
function wellFormed(text: string): string {
  return text.replace(LONE_SURROGATE, '\uFFFD');
}

/** valuesOf returns a parameter's non-empty, well-formed values as sent; a flag is "true" or "false". */
function valuesOf(value: QueryValue): readonly string[] {
  if (value === undefined) {
    return [];
  }
  if (typeof value === 'boolean') {
    return [String(value)];
  }
  return (typeof value === 'string' ? [value] : value)
    .filter((text) => text !== '')
    .map(wellFormed);
}

/** defaultOf returns the value of `key` that the API assumes when it is absent, if any. */
function defaultOf(
  key: string,
  params: QueryParams,
  defaults: Readonly<Record<string, string>>,
): string | undefined {
  if (key !== 'order') {
    return defaults[key];
  }
  const sort = params['sort'];
  return defaultOrder(typeof sort === 'string' && isSortKey(sort) ? sort : DEFAULT_SORT.key);
}

/**
 * canonicalQuery returns the query string (without "?") for params: names sorted, each name's values
 * sorted and de-duplicated (code-unit order, never locale order), empty values and values equal to the
 * API's default omitted, and names and values percent-encoded. The result does not depend on the order
 * of names or values in params. `defaults` are the endpoint's (the screener's when left out).
 */
export function canonicalQuery(
  params: QueryParams,
  defaults: Readonly<Record<string, string>> = DEFAULTS,
): string {
  const pairs: string[] = [];
  for (const key of Object.keys(params).sort()) {
    const fallback = defaultOf(key, params, defaults);
    const values = [...new Set(valuesOf(params[key]))].sort();
    for (const value of values) {
      if (value !== fallback) {
        pairs.push(`${encodeURIComponent(wellFormed(key))}=${encodeURIComponent(value)}`);
      }
    }
  }
  return pairs.join('&');
}
