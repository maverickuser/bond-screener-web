// The result states (LLD 4.1, 4.2, AC-14 to AC-16): the stale banner, the empty state with its
// suggestions, and the list area's busy and error states. Presentational: app passes the lifecycle's
// state and the clock's current time; nothing here reads the clock or calls the API.
import type { ScreenerFilters } from '../domain/filters';
import { formatDate, formatNumber } from '../domain/format';
import { staleness } from '../domain/staleness';
import { emptyStateSuggestions } from '../domain/suggestions';
import { clearAll, removeTag } from '../domain/tags';
import type { FacetsView, IsoDate } from '../domain/viewTypes';

/** BUSY_RETRYING is shown while a call waits to be resent after a 429 or 503 (LLD 4.1). */
export const BUSY_RETRYING = 'Busy, retrying';

/** bondCount returns "1 bond" or "1,234 bonds". */
function bondCount(count: number): string {
  return `${formatNumber(count)} ${count === 1 ? 'bond' : 'bonds'}`;
}

/** StaleBannerProps hold the data's latest trade date and the current time from the injected clock. */
export interface StaleBannerProps {
  readonly latestTradeDate: IsoDate | null;
  readonly now: Date;
}

/**
 * StaleBanner says how old the data is when its latest trade date is more than 7 days before today
 * in Asia/Kolkata (AC-14); otherwise, and for a null date, it renders nothing.
 */
export function StaleBanner({ latestTradeDate, now }: StaleBannerProps) {
  const age = staleness(latestTradeDate, now);
  if (age === null) {
    return null;
  }
  return (
    <p className="stale-banner" role="note">
      {`The latest trade in this data is dated ${formatDate(latestTradeDate)} (${age} days ago). Prices are shown as recorded.`}
    </p>
  );
}

/** EmptyStateProps describe the filters, the facets (null before they load) and the change. */
export interface EmptyStateProps {
  readonly filters: ScreenerFilters;
  readonly facets: FacetsView | null;
  readonly onChange: (filters: ScreenerFilters) => void;
}

/**
 * EmptyState renders "No bonds match all of these", up to four "Remove ‘X’ → N bonds" buttons from
 * the facet counts (highest first; none before facets load) and "Clear all filters" (AC-15).
 */
export function EmptyState({ filters, facets, onChange }: EmptyStateProps) {
  const suggestions = facets === null ? [] : emptyStateSuggestions(filters, facets);
  return (
    <section className="empty-state" aria-label="No results">
      <h2>No bonds match all of these</h2>
      {suggestions.length > 0 && (
        <ul className="suggestions">
          {suggestions.map(({ tag, count }) => (
            <li key={tag.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(removeTag(filters, tag));
                }}
              >
                {`Remove ‘${tag.label}’ → ${bondCount(count)}`}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => {
          onChange(clearAll());
        }}
      >
        Clear all filters
      </button>
    </section>
  );
}

/** ListStatusProps are the list slice's status, retry reason and failure, and the two actions. */
export interface ListStatusProps {
  readonly status: 'idle' | 'loading' | 'loaded' | 'error';
  /** retrying is non-null only while loading: a retry is pending or in flight. */
  readonly retrying: 'busy' | 'network' | null;
  /** error is the failure after retries; `status` is the HTTP status when the server answered. */
  readonly error: { readonly kind: string; readonly status?: number } | null;
  readonly onRetry: () => void;
  readonly onClearFilters: () => void;
}

/**
 * ListStatus renders the list area's state (AC-16): "Busy, retrying" while a busy call waits or is
 * resent; after a failure, the error with Retry, or with "Clear filters" for a 400 (the server
 * refuses the combination, so retrying cannot help). Otherwise it renders nothing.
 */
export function ListStatus(props: ListStatusProps) {
  if (props.status === 'error') {
    const refused = props.error?.status === 400;
    return (
      <div className="list-error" role="alert">
        <p>
          {refused
            ? 'The screener cannot apply this combination of filters.'
            : 'Could not load the bonds.'}
        </p>
        <button type="button" onClick={refused ? props.onClearFilters : props.onRetry}>
          {refused ? 'Clear filters' : 'Retry'}
        </button>
      </div>
    );
  }
  if (props.status === 'loading' && props.retrying === 'busy') {
    return (
      <p className="list-busy" role="status">
        {BUSY_RETRYING}
      </p>
    );
  }
  return null;
}
