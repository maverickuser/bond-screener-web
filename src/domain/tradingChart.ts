// The trading chart's text (LLD 3.1 and 4.2, decision 0045): its tiles, a day's readout and
// accessible name, the table, the price-basis and size-filter lines, the paths of a line's segments and gaps, and the gaps' note. Every
// figure, date and position is the API's `chart`, shown as sent. A template is chosen by a `null`, a
// boolean, an enum or an empty list; nothing here computes (the module rules of U-WEB-16 ban
// arithmetic in this file).
import { formatBpsAsPoints, formatChange, formatDate, formatNumber, formatRupees } from './format';
import { NOT_APPLICABLE, priceBasisText, yieldPercentText, yieldShortReason } from './yield';
import type {
  ChartDayView,
  ChartLastPriceView,
  ChartSegmentView,
  ChartYieldView,
  ChartYtmTileView,
  IsoDate,
  TradingChartView,
  VolumeScope,
  VolumesView,
} from './viewTypes';

/** NO_PRICE is the "Last price" tile's text when no traded day has a close. */
const NO_PRICE = 'No price on record';

/** MISSING is the table's text for a value the API sent as null. */
const MISSING = '–';

/** ChartTile is one figure above the chart: its label, its value and the lines under the value. */
export interface ChartTile {
  readonly label: string;
  readonly value: string;
  readonly lines: readonly string[];
}

/**
 * changeLines returns the one line "+1.25% since 24 Sep 2026", or no line when the API sent no
 * change or no day it is measured from. `word` words the change with its unit.
 */
function changeLines(
  change: number | null,
  word: (change: number) => string,
  since: IsoDate | null,
): string[] {
  return change === null || since === null ? [] : [`${word(change)} since ${formatDate(since)}`];
}

/** lastPriceTile returns the last close with its own date, which can be before the last trade. */
function lastPriceTile(price: ChartLastPriceView | null): ChartTile {
  const label = 'Last price';
  if (price === null) {
    return { label, value: NO_PRICE, lines: [] };
  }
  return {
    label,
    value: formatRupees(price.value),
    lines: [
      `on ${formatDate(price.date)}`,
      ...changeLines(price.changePercent, (change) => `${formatChange(change)}%`, price.since),
    ],
  };
}

/** ytmTile returns the latest yield, or "Not applicable" with the short reason and no number. */
function ytmTile(ytm: ChartYtmTileView): ChartTile {
  const label = 'Yield to maturity';
  const percent = yieldPercentText(ytm);
  if (percent === null) {
    const reason = yieldShortReason(ytm.reason);
    return { label, value: NOT_APPLICABLE, lines: reason === null ? [] : [reason] };
  }
  return {
    label,
    value: percent,
    lines: changeLines(
      ytm.changeBps,
      (bps) => `${formatBpsAsPoints(bps)} percentage points`,
      ytm.since,
    ),
  };
}

/**
 * chartTiles returns the figures above the chart, in order: last price, yield to maturity, bonds
 * traded and days traded. The issuer scope and a window without a trade have only the last two. A
 * line whose value is null is left out.
 */
export function chartTiles(
  chart: Pick<TradingChartView, 'hasTrade' | 'tiles'>,
  scope: VolumeScope,
): ChartTile[] {
  const { bondsTraded, daysTraded, lastPrice, ytm } = chart.tiles;
  const bondTiles =
    scope === 'BOND' && chart.hasTrade
      ? [lastPriceTile(lastPrice), ...(ytm === null ? [] : [ytmTile(ytm)])]
      : [];
  return [
    ...bondTiles,
    {
      label: 'Bonds traded',
      value: formatNumber(bondsTraded.total),
      lines:
        bondsTraded.typical === null ? [] : [`typical day ${formatNumber(bondsTraded.typical)}`],
    },
    {
      label: 'Days traded',
      value: `${formatNumber(daysTraded.traded)} of ${formatNumber(daysTraded.marketDays)}`,
      lines:
        daysTraded.lastTradedDay === null
          ? []
          : [`last trade ${formatDate(daysTraded.lastTradedDay)}`],
    },
  ];
}

/** countText words one count the API sent: "1 trade" or "3 trades". */
function countText(count: number, one: string, many: string): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}

/** readoutYield words a day's yield; a hidden one never shows a number. */
function readoutYield(ytm: ChartYieldView): string {
  const percent = yieldPercentText(ytm);
  return percent === null ? 'YTM not applicable' : `YTM ${percent}`;
}

/**
 * dayReadout returns a day's figures in one line: "24 Dec 2026: 125 bonds traded, price ₹1,001.50, YTM
 * 7.69%, 3 trades, turnover ₹1,25,187.50", or "24 Dec 2026: No trade". A value the API sent as null
 * is left out, never 0.
 */
export function dayReadout(day: ChartDayView): string {
  const date = formatDate(day.date);
  if (!day.traded) {
    return `${date}: No trade`;
  }
  const parts = [
    countText(day.units, 'bond traded', 'bonds traded'),
    day.closePrice === null ? null : `price ${formatRupees(day.closePrice)}`,
    day.ytm === null ? null : readoutYield(day.ytm),
    day.numberOfTrades === null ? null : countText(day.numberOfTrades, 'trade', 'trades'),
    day.turnover === null ? null : `turnover ${formatRupees(day.turnover)}`,
  ];
  return `${date}: ${parts.filter((part) => part !== null).join(', ')}`;
}

/** dayName returns the accessible name of a day's column: its readout, and whether it is outside the range. */
export function dayName(day: ChartDayView): string {
  return day.outsideRange === true ? `${dayReadout(day)}, outside your range` : dayReadout(day);
}

/** chartTableHeads returns the table's column headings; the issuer scope has the first two only. */
export function chartTableHeads(scope: VolumeScope): readonly string[] {
  return scope === 'ISSUER'
    ? ['Date', 'Bonds traded']
    : ['Date', 'Bonds traded', 'Price', 'YTM', 'Trades', 'Turnover'];
}

/** ChartTableRow is one day of the table: its date cell, and the cells after it. */
export interface ChartTableRow {
  readonly date: string;
  readonly cells: readonly string[];
}

/**
 * chartTableRow returns a day's row under chartTableHeads. A missing value is "–" and a hidden yield
 * "Not applicable"; the date of a day outside the reader's range says so.
 */
export function chartTableRow(day: ChartDayView, scope: VolumeScope): ChartTableRow {
  const shown = formatDate(day.date);
  const date = day.outsideRange === true ? `${shown} (outside your range)` : shown;
  const units = formatNumber(day.units);
  if (scope === 'ISSUER') {
    return { date, cells: [units] };
  }
  return {
    date,
    cells: [
      units,
      day.closePrice === null ? MISSING : formatRupees(day.closePrice),
      day.ytm === null ? MISSING : (yieldPercentText(day.ytm) ?? NOT_APPLICABLE),
      day.numberOfTrades === null ? MISSING : formatNumber(day.numberOfTrades),
      day.turnover === null ? MISSING : formatRupees(day.turnover),
    ],
  };
}

/** chartPriceBasisText returns the line on what the price includes, or null without one (always for the issuer scope). */
export function chartPriceBasisText(
  chart: Pick<TradingChartView, 'priceBasis' | 'priceBasisSource'>,
  scope: VolumeScope,
): string | null {
  return scope === 'ISSUER' ? null : priceBasisText(chart.priceBasis, chart.priceBasisSource);
}

/** rangeText words the reader's size range: " (100 to 500)", " (at least 100)" or " (at most 500)". */
function rangeText(range: VolumesView['range']): string {
  if (range === null || (range.min === null && range.max === null)) {
    return '';
  }
  if (range.min === null) {
    return ` (at most ${formatNumber(range.max)})`;
  }
  return range.max === null
    ? ` (at least ${formatNumber(range.min)})`
    : ` (${formatNumber(range.min)} to ${formatNumber(range.max)})`;
}

/** sizeFilterText returns how many traded days are in the reader's range, or null without a size filter. */
export function sizeFilterText(
  sizeFilter: TradingChartView['sizeFilter'],
  range: VolumesView['range'],
): string | null {
  if (sizeFilter === null) {
    return null;
  }
  const { inRange, tradedDays } = sizeFilter;
  const verb = inRange === 1 ? 'is' : 'are';
  return `${formatNumber(inRange)} of ${formatNumber(tradedDays)} traded days ${verb} within your range${rangeText(range)}; any others are outlined.`;
}

/**
 * segmentPath returns a segment's SVG path data in the pane's 0 to 100 box, each point as sent. A
 * `dot` segment is a zero-length line, which round caps draw as a dot; a pane's `end` marker is one too,
 * as `{ dot: true, points: [end] }`.
 */
export function segmentPath(segment: ChartSegmentView): string {
  const points = segment.points.map((point) => `${point.xPercent} ${point.yPercent}`).join(' L ');
  return segment.dot ? `M ${points} h0` : `M ${points}`;
}

/**
 * gapPaths returns the path across each gap of a line: from a segment's last point to the next one's
 * first, both as sent (decision 0047).
 */
export function gapPaths(segments: readonly ChartSegmentView[]): string[] {
  return segments.slice(1).flatMap((next, index) => {
    const from = [...(segments[index]?.points ?? [])].pop();
    const to = next.points[0];
    return from === undefined || to === undefined
      ? []
      : [segmentPath({ dot: false, points: [from, to] })];
  });
}

/** GAP_NOTE explains the dashed line: its days have no value, so it is not a price or a yield. */
const GAP_NOTE =
  'Dashed line: days with no price or yield, usually because the bond did not trade.';

/** gapNote returns GAP_NOTE when a line of the bond's chart crosses a gap, or null. */
export function gapNote(
  chart: Pick<TradingChartView, 'price' | 'yield'>,
  scope: VolumeScope,
): string | null {
  const lines = scope === 'ISSUER' ? [] : [chart.price, chart.yield];
  const gaps = lines.flatMap((pane) => (pane === null ? [] : gapPaths(pane.segments)));
  return gaps.length === 0 ? null : GAP_NOTE;
}

/** DayTooltip is the chosen day's figures as the tooltip's three lines; details can be empty. */
export interface DayTooltip {
  readonly date: string;
  readonly main: string;
  readonly details: string;
}

/** dayTooltip words a day in short, without its turnover; a value the API sent as null is left out. */
export function dayTooltip(day: ChartDayView): DayTooltip {
  const date = formatDate(day.date);
  if (!day.traded) {
    return { date, main: 'No trade', details: '' };
  }
  const details = [
    day.closePrice === null ? null : formatRupees(day.closePrice),
    day.ytm === null ? null : readoutYield(day.ytm),
    day.numberOfTrades === null ? null : countText(day.numberOfTrades, 'trade', 'trades'),
  ];
  return {
    date,
    main: countText(day.units, 'bond traded', 'bonds traded'),
    details: details.filter((part) => part !== null).join(' · '),
  };
}
