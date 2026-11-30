// The stale rule (LLD 3.1, AC-14): the data is stale when its latest trade date is more than 7 days
// before today in Asia/Kolkata. The current time is a parameter; the domain never reads the clock.
import { parseIsoDate } from './format';
import type { IsoDate } from './viewTypes';

/** STALE_AFTER_DAYS is the largest age in days that is not stale. */
export const STALE_AFTER_DAYS = 7;

/** MS_PER_DAY is the length of a UTC calendar day, used only to count days between two dates. */
const MS_PER_DAY = 86_400_000;

/** KOLKATA_DATE gives the calendar date in Asia/Kolkata as numeric year, month and day parts. */
const KOLKATA_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

/** kolkataDayNumber returns the days since the epoch of the date in Asia/Kolkata at `now`. */
function kolkataDayNumber(now: Date): number {
  const parts = KOLKATA_DATE.formatToParts(now);
  const part = (type: 'year' | 'month' | 'day'): number =>
    Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day')) / MS_PER_DAY;
}

/**
 * staleness returns the age in days of the latest trade date when it is more than 7 days before
 * today in Asia/Kolkata (the stale banner shows), otherwise null: also for a null or malformed date.
 */
export function staleness(latestTradeDate: IsoDate | null, now: Date): number | null {
  const parts = latestTradeDate === null ? null : parseIsoDate(latestTradeDate);
  if (parts === null) {
    return null;
  }
  const [year, month, day] = parts;
  const age = kolkataDayNumber(now) - Date.UTC(year, month - 1, day) / MS_PER_DAY;
  return age > STALE_AFTER_DAYS ? age : null;
}
