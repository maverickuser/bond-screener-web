// The traded-volume period (LLD 3.1): the API's volumePeriod enum, its default and its labels.

/** VOLUME_PERIODS are the API's volume periods, shortest first. */
export const VOLUME_PERIODS = [
  '1D',
  '1W',
  '1M',
  '2M',
  '3M',
  '4M',
  '5M',
  '6M',
  '7M',
  '8M',
  '9M',
  '10M',
  '11M',
  '12M',
] as const;

/** VolumePeriod is one volume period. */
export type VolumePeriod = (typeof VOLUME_PERIODS)[number];

/** DEFAULT_VOLUME_PERIOD is the API's default, which canonicalQuery omits. */
export const DEFAULT_VOLUME_PERIOD: VolumePeriod = '1M';

/** FIXED_LABELS are the labels that are not "N months". */
const FIXED_LABELS: Readonly<Partial<Record<VolumePeriod, string>>> = {
  '1D': '1 day',
  '1W': '1 week',
  '1M': '1 month',
};

/** isVolumePeriod reports whether text is one of the API's volume periods. */
export function isVolumePeriod(text: string): text is VolumePeriod {
  return (VOLUME_PERIODS as readonly string[]).includes(text);
}

/** volumePeriodLabel returns the period's label: "1 day", "1 week", "1 month", "2 months" … "12 months". */
export function volumePeriodLabel(period: VolumePeriod): string {
  return FIXED_LABELS[period] ?? `${period.slice(0, -1)} months`;
}
