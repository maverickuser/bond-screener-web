// I-WEB-38 to I-WEB-40 (decision 0045; LLD 4.2 "Trading"): the price, yield and trading chart on the
// bond page and in the list's dialog. Each day is at one x position in all three panes, as the API
// sent it; a day is chosen by pointer, tap, touch drag and keyboard; no two labels overlap and two
// dates of a row are at least 4 px apart at every width; the periods, filters, states and table
// work, and axe-core finds no violation in either theme.
//
// The chart is found by class, never by accessible name: in Firefox a role query by name and a
// style-heavy evaluation or an axe scan of the same page crash it (CI, PRs #30 and #31).
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { dayReadout } from '../../src/domain/tradingChart';
import type { ChartDayView } from '../../src/domain/viewTypes';
import everyDay from './fixtures/volumes-every-day.json' with { type: 'json' };
import fridayMonday from './fixtures/volumes-friday-monday.json' with { type: 'json' };
import hiddenYield from './fixtures/volumes-hidden-yield.json' with { type: 'json' };
import highPrice from './fixtures/volumes-6m-high-price.json' with { type: 'json' };
import notTraded from './fixtures/volumes-not-traded.json' with { type: 'json' };
import sizeFilter from './fixtures/volumes-size-filter.json' with { type: 'json' };
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, heldInTurn, openScreener, type OpenOptions, type Traffic } from './mockApi';

/** PLACES are where the chart is shown. */
const PLACES = ['page', 'dialog'] as const;
type Place = (typeof PLACES)[number];

/** MIN_DATE_GAP is the space in px that keeps two dates of one row from reading as one number. */
const MIN_DATE_GAP = 4;

/** BOX_PADDING is the chart box's 0.5rem of side padding, which holds the outermost labels. */
const BOX_PADDING = 8;

/** answering gives every volumes call `body`. */
function answering(body: unknown): OpenOptions {
  return { answer: (call) => (call.endpoint === 'volumes' ? { body } : undefined) };
}

/** openChart opens the chart on the bond page, or in the dialog from the first volume figure. */
async function openChart(
  page: Page,
  baseURL: string | undefined,
  place: Place,
  options: OpenOptions = {},
): Promise<{ chart: Locator; traffic: Traffic }> {
  const path = place === 'page' ? `/?bond=${DETAIL_ISIN}` : '/';
  const traffic = await openScreener(page, originOf(baseURL), undefined, { ...options, path });
  if (place === 'dialog') {
    await page.locator('.volume-link').first().click();
  }
  const chart = page.locator(place === 'page' ? '#bond-trading' : '.chart-dialog');
  await expect(chart.locator('.trading-chart')).toBeVisible();
  return { chart, traffic };
}

/** volumeQueries returns the query of each volumes call so far. */
function volumeQueries(traffic: Traffic): string[] {
  return traffic.calls
    .filter((call) => call.endpoint === 'volumes')
    .map((call) => call.params.toString());
}

/** readoutOf returns the readout of a fixture's day at `index` (from the end when negative). */
function readoutOf(series: { readonly chart: { readonly days: unknown } }, index: number): string {
  const day = (series.chart.days as readonly ChartDayView[]).at(index);
  return day === undefined ? 'no such day' : dayReadout(day);
}

/** sidewaysScroll returns how far the page scrolls sideways. */
function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test('I-WEB-38: the bond page shows the tiles and each day at one x position in three panes', async ({
  page,
  baseURL,
}) => {
  const { chart, traffic } = await openChart(page, baseURL, 'page', answering(everyDay));
  await expect(chart.locator('h2')).toHaveText('Price, yield and trading');
  await expect(chart.locator('.chart-tile')).toHaveText([
    'Last price₹1,000.60on 27 Nov 2026−0.04% since 28 Aug 2026',
    'Yield to maturity8.15%+0.02 percentage points since 28 Aug 2026',
    'Bonds traded12,62,481typical day 66',
    'Days traded66 of 66last trade 27 Nov 2026',
  ]);
  expect(volumeQueries(traffic)).toEqual(['']);
  // The chart that it replaces is gone: the period table, the usual-range band, the statistics line
  await expect(chart.locator('table')).toHaveCount(1);
  await expect(chart.locator('[class*="liquidity"]')).toHaveCount(0);

  // Each day's place from the left of each pane's plot, in percent, and each drawing's width
  const panes = await chart.locator('.chart-plot').evaluateAll((plots) =>
    plots.map((plot) => {
      const box = plot.getBoundingClientRect();
      const line = plot.querySelector('.chart-line')?.getBoundingClientRect();
      return {
        left: box.left,
        width: box.width,
        line: line === undefined ? null : [line.left, line.width],
        days: [...plot.querySelectorAll('.chart-strip, .chart-day')].map((day) => {
          const column = day.getBoundingClientRect();
          return ((column.left + column.width / 2 - box.left) / box.width) * 100;
        }),
      };
    }),
  );
  expect(panes).toHaveLength(3);
  for (const { left, width, line, days } of panes) {
    expect([left, width]).toEqual([panes[0]?.left, panes[0]?.width]);
    if (line !== null) {
      expect(line[0]).toBeCloseTo(left, 0);
      expect(line[1]).toBeCloseTo(width, 0);
    }
    expect(days).toHaveLength(66);
    everyDay.chart.days.forEach((day, index) => {
      expect(Math.abs((days[index] ?? 0) - day.xPercent)).toBeLessThan(0.1);
    });
  }

  await expect(chart.locator('.chart-bar-above')).toHaveCount(3);
  await expect(chart.locator('.chart-top')).toHaveText(['▲1.5K', '▲12.3 lakh', '▲22.3K']);
  await expect(chart.locator('.chart-pane').last()).toContainText(
    'typical day 66 · blue bars cut short',
  );
  const plot = await chart.locator('.chart-plot-volume').boundingBox();
  const typical = await chart.locator('.chart-typical').boundingBox();
  const typicalAt = (plot?.y ?? 0) + (plot?.height ?? 0) * (1 - 0.6055);
  expect(Math.abs((typical?.y ?? 0) - typicalAt)).toBeLessThanOrEqual(2);
  await expect(chart.locator('.chart-basis')).toHaveText(
    "BSE price includes interest earned since the last payment (checked against BSE's reported trades)",
  );
});

test('I-WEB-38: the issuer choice asks for the issuer and shows two tiles and the volume pane', async ({
  page,
  baseURL,
}) => {
  const { chart, traffic } = await openChart(page, baseURL, 'page');
  await chart.locator('input[type="radio"]').nth(1).check();
  await expect(chart.locator('.chart-tile dt')).toHaveText(['Bonds traded', 'Days traded']);
  await expect(chart.locator('.chart-pane')).toHaveCount(1);
  await expect(chart.locator('.chart-basis')).toHaveCount(0);
  expect(volumeQueries(traffic)).toEqual(['', 'scope=ISSUER']);
});

test('I-WEB-38: a lone day behind a tick label still shows its dot, and a dashed line crosses the gap', async ({
  page,
  baseURL,
}) => {
  // As on the live site on 2027-01-02: two trades, the first at the top price label on a phone
  const first = { xPercent: 16, yPercent: 7 };
  const last = { xPercent: 27.4, yPercent: 93 };
  const price = {
    ...everyDay.chart.price,
    segments: [first, last].map((point) => ({ dot: true, points: [point] })),
    ticks: [
      { value: 960.07, yPercent: 88 },
      { value: 1077.93, yPercent: 12 },
    ],
    end: last,
  };
  const body = { ...everyDay, chart: { ...everyDay.chart, price } };
  await page.setViewportSize({ width: 390, height: 900 });
  const { chart } = await openChart(page, baseURL, 'page', answering(body));
  // The two days are joined by a dashed line, which the note explains (decision 0047)
  await expect(chart.locator('.chart-plot-price .chart-gap')).toHaveAttribute(
    'd',
    'M 16 7 L 27.4 93',
  );
  await expect(chart.locator('.chart-gap-note')).toHaveText(
    'Dashed line: days with no price or yield, usually because the bond did not trade.',
  );
  const plot = chart.locator('.chart-plot-price');
  await plot.scrollIntoViewIfNeeded();
  const at = await plot.evaluate((node, { xPercent, yPercent }) => {
    const box = node.getBoundingClientRect();
    const label = [...node.querySelectorAll('.chart-tick-label')].at(-1)?.getBoundingClientRect();
    const x = box.left + (box.width * xPercent) / 100;
    const y = box.top + (box.height * yPercent) / 100;
    const behind =
      label !== undefined && x > label.left && x < label.right && y > label.top && y < label.bottom;
    return { x, y, behind };
  }, first);
  expect(at.behind).toBe(true);

  // The colour painted at the dot's centre is the line's, not the label's or its halo's
  const png = await page.screenshot({
    clip: { x: Math.round(at.x) - 1, y: Math.round(at.y) - 1, width: 2, height: 2 },
  });
  const colours = await plot.evaluate(
    async (node, bytes) => {
      const context = new OffscreenCanvas(1, 1).getContext('2d');
      const path = node.querySelector('.chart-dot');
      if (context === null || path === null) {
        return null;
      }
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
      context.drawImage(image, 0, 0, 1, 1);
      const painted = [...context.getImageData(0, 0, 1, 1).data];
      context.fillStyle = getComputedStyle(path).stroke;
      context.fillRect(0, 0, 1, 1);
      return { painted, line: [...context.getImageData(0, 0, 1, 1).data] };
    },
    [...png],
  );
  expect(colours).not.toBeNull();
  colours?.line.forEach((value, index) => {
    expect(Math.abs((colours.painted[index] ?? 0) - value)).toBeLessThanOrEqual(12);
  });
});

for (const place of PLACES) {
  test(`I-WEB-39: a day is read by hover or tap, under a tick label too, and by keyboard, on the ${place}`, async ({
    page,
    baseURL,
    hasTouch,
  }) => {
    // Tall enough for every pane, so moving the focus scrolls nothing: after a scroll WebKit sends
    // the resting pointer's day again, over the one the keys chose (docs/plans/tech-debt.md)
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 1280, height: 1600 });
    const { chart } = await openChart(page, baseURL, place, answering(everyDay));
    const readout = chart.locator('.chart-readout');
    await expect(readout).toHaveText(readoutOf(everyDay, -1));
    await expect(chart.locator('.chart-cursor, .chart-tooltip')).toHaveCount(0);

    // The middle of the top price label: the day behind it is the one chosen (critique C21)
    const label = chart.locator('.chart-plot-price .chart-tick-label').last();
    await label.scrollIntoViewIfNeeded();
    const at = await label.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const strips = [...(node.closest('.chart-plot')?.querySelectorAll('.chart-strip') ?? [])];
      const index = strips.findIndex((strip) => strip.getBoundingClientRect().right > x);
      return { x, y: box.top + box.height / 2, index };
    });
    await (hasTouch ? page.touchscreen.tap(at.x, at.y) : page.mouse.move(at.x, at.y));
    await expect(readout).toHaveText(readoutOf(everyDay, at.index));
    await expect(chart.locator('.chart-cursor')).toHaveCount(3);
    await expect(chart.locator('.chart-tooltip')).toBeVisible();

    // From the keyboard: the chosen day is the one Tab stop, and the arrows go on from it
    await chart.locator('.chart-day[tabindex="0"]').focus();
    await page.keyboard.press('ArrowRight');
    await expect(readout).toHaveText(readoutOf(everyDay, at.index + 1));
    await page.keyboard.press('Home');
    await expect(readout).toHaveText(readoutOf(everyDay, 0));
    await page.keyboard.press('End');
    await expect(readout).toHaveText(readoutOf(everyDay, -1));
  });
}

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true });

  for (const place of PLACES) {
    test(`I-WEB-39: a sideways touch drag moves the chosen day, on the ${place}`, async ({
      page,
      baseURL,
      browserName,
    }) => {
      const { chart } = await openChart(page, baseURL, place, answering(everyDay));
      const readout = chart.locator('.chart-readout');
      const plot = chart.locator('.chart-plot-volume');
      await plot.scrollIntoViewIfNeeded();
      const box = await plot.boundingBox();
      if (box === null) {
        throw new Error('the volume pane is not shown');
      }
      const y = box.y + box.height / 2;
      const xOf = (index: number): number =>
        box.x + (box.width * (everyDay.chart.days[index]?.xPercent ?? 0)) / 100;
      const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;

      /** touch sends one step of the drag at day `index`. */
      async function touch(step: 'start' | 'move', index: number): Promise<void> {
        const x = xOf(index);
        if (cdp !== null) {
          // A real touch: the browser captures the pointer to the column it started on
          await cdp.send('Input.dispatchTouchEvent', {
            type: step === 'start' ? 'touchStart' : 'touchMove',
            touchPoints: [{ x, y }],
          });
          return;
        }
        // Playwright can only tap in WebKit and Firefox: send the events to what is at the point
        await page.evaluate(
          ([type, left, top]) => {
            document
              .elementFromPoint(left, top)
              ?.dispatchEvent(
                new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 7 }),
              );
          },
          [step === 'start' ? 'pointerdown' : 'pointerover', x, y] as const,
        );
      }

      await touch('start', 20);
      await expect(readout).toHaveText(readoutOf(everyDay, 20));
      for (const index of [22, 25, 30]) {
        await touch('move', index);
        await expect(readout).toHaveText(readoutOf(everyDay, index));
      }
    });
  }
});

/** Box is a label's place, with its text for a failure's message. */
interface Box {
  readonly text: string;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** labelsOf returns the labels shown: under and over the bars, and each line pane's ticks. */
function labelsOf(chart: Locator) {
  return chart.evaluate((root) => {
    const boxes = (selector: string): Box[] =>
      [...root.querySelectorAll(selector)]
        .filter((node) => node.getClientRects().length > 0)
        .map((node) => {
          const { left, right, top, bottom } = node.getBoundingClientRect();
          return { text: node.textContent, left, right, top, bottom };
        });
    return {
      plot: boxes('.chart-plot-volume')[0],
      dates: boxes('.chart-date'),
      months: boxes('.chart-month'),
      tops: boxes('.chart-top'),
      ticks: boxes('.chart-tick-label'),
    };
  });
}

/** overlaps returns each pair of `boxes` that share a pixel. */
function overlaps(boxes: readonly Box[]): string[] {
  return boxes.flatMap((a, index) =>
    boxes
      .slice(index + 1)
      .filter(
        (b) =>
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5,
      )
      .map((b) => `${a.text} and ${b.text}`),
  );
}

/** tooClose returns each pair of neighbours in one row with less than MIN_DATE_GAP between them. */
function tooClose(boxes: readonly Box[]): string[] {
  const sorted = [...boxes].sort((a, b) => a.top - b.top || a.left - b.left);
  return sorted.flatMap((box, index) => {
    const next = sorted[index + 1];
    return next !== undefined &&
      Math.abs(next.top - box.top) < 1 &&
      next.left - box.right < MIN_DATE_GAP
      ? [`${box.text} and ${next.text}: ${(next.left - box.right).toFixed(1)} px`]
      : [];
  });
}

/** LAYOUTS are the fixtures with the tightest labels, and the widths each is checked at. */
const LAYOUTS = [
  // 790 and 791 px are either side of the change between the phone's row and the two rows
  { name: 'every day traded', series: everyDay, widths: [360, 701, 790, 791, 1280] },
  { name: 'a Friday and its Monday', series: fridayMonday, widths: [360] },
  {
    name: 'a ₹10,12,345.67 price over 6 months',
    series: highPrice,
    widths: [360, 375, 701, 901, 1280],
  },
] as const;

for (const place of PLACES) {
  for (const { name, series, widths } of LAYOUTS) {
    test(`I-WEB-39: no labels overlap or run together with ${name}, on the ${place}`, async ({
      page,
      baseURL,
    }) => {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        const { chart } = await openChart(page, baseURL, place, answering(series));
        await expect(chart.locator('.chart-day')).toHaveCount(series.chart.days.length);
        await page.evaluate(() => document.fonts.ready);
        const { plot, dates, months, tops, ticks } = await labelsOf(chart);
        if (plot === undefined) {
          throw new Error('the volume pane is not shown');
        }
        const at = `at ${width} px`;
        const days = series.chart.days;
        const wide = width > 790;
        expect(dates, at).toHaveLength(
          days.filter((day) => (wide ? day.labelRow !== null : day.phoneLabel)).length,
        );
        expect(ticks, at).toHaveLength(6);
        expect(overlaps([...dates, ...months, ...tops]), at).toEqual([]);
        expect(overlaps(ticks), at).toEqual([]);
        expect(tooClose(dates), at).toEqual([]);
        expect(tooClose(months), at).toEqual([]);
        for (const label of [...months, ...ticks]) {
          expect(label.left, `${label.text} ${at}`).toBeGreaterThanOrEqual(plot.left - 0.5);
          expect(label.right, `${label.text} ${at}`).toBeLessThanOrEqual(plot.right + 0.5);
        }
        for (const label of [...dates, ...tops]) {
          const { left, right, text } = label;
          expect(left, `${text} ${at}`).toBeGreaterThanOrEqual(plot.left - BOX_PADDING);
          expect(right, `${text} ${at}`).toBeLessThanOrEqual(plot.right + BOX_PADDING);
        }
        expect(plot.right - plot.left, at).toBeGreaterThanOrEqual(width < 701 ? 260 : 560);
        expect(await sidewaysScroll(page), at).toBe(0);
        // Two tiles in a row, or all four, and each value on one line
        const tiles = await chart.locator('.chart-tile').evaluateAll((nodes) =>
          nodes.map((node) => {
            const value = document.createRange();
            value.selectNode(node.querySelector('dd')?.firstChild ?? node);
            return { top: node.getBoundingClientRect().top, lines: value.getClientRects().length };
          }),
        );
        expect(new Set(tiles.map((tile) => Math.round(tile.top))).size, at).toBe(
          width > 900 ? 1 : 2,
        );
        expect(
          tiles.map((tile) => tile.lines),
          at,
        ).toEqual([1, 1, 1, 1]);
      }
    });
  }
}

test('I-WEB-40: each period and a size range send one call, and a period aborts the one it replaces', async ({
  page,
  baseURL,
}) => {
  const held = heldInTurn((call) => call.params.get('period') === '1M', [{ body: everyDay }]);
  const { chart, traffic } = await openChart(page, baseURL, 'page', { answer: held.answer });
  const period = (text: string): Locator => chart.locator('button', { hasText: text });
  const daysTraded = chart.locator('.chart-tile').last();
  await expect(period('3M')).toHaveAttribute('aria-pressed', 'true');
  await expect(daysTraded).toContainText('37 of 66');

  await period('1M').click();
  await expect(period('1M')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => volumeQueries(traffic)).toEqual(['', 'period=1M']);
  // Well under the client's own 10 s timeout, which also ends an unanswered call
  const aborted = page.waitForEvent('requestfailed', {
    predicate: (request) => request.url().endsWith('period=1M'),
    timeout: 5_000,
  });
  await period('6M').click();
  await aborted;
  held.release();
  await expect(daysTraded).toContainText('72 of 132');
  await period('3M').click();
  await expect(daysTraded).toContainText('37 of 66');
  expect(volumeQueries(traffic)).toEqual(['', 'period=1M', 'period=6M', '']);

  await chart.locator('.chart-more > summary').click();
  await expect(chart.locator('.chart-filters legend').first()).toHaveText(
    'Your own dates (instead of a period)',
  );
  await chart.locator('.chart-filters input[type="number"]').nth(0).fill('5');
  await chart.locator('.chart-filters input[type="number"]').nth(1).fill('10');
  await chart.locator('.chart-filters button[type="submit"]').click();
  await expect(chart.locator('.chart-size-filter')).toHaveText(
    '18 of 37 traded days are within your range (5 to 10); any others are outlined.',
  );
  await expect(chart.locator('.chart-bar-outside')).toHaveCount(
    sizeFilter.chart.days.filter((day) => day.traded && day.outsideRange === true).length,
  );
  expect(volumeQueries(traffic).slice(4)).toEqual(['maxUnits=10&minUnits=5']);
});

test('I-WEB-40: the reader’s own dates replace the period', async ({ page, baseURL }) => {
  const { chart, traffic } = await openChart(page, baseURL, 'page', answering(everyDay));
  await chart.locator('.chart-more > summary').click();
  await chart.locator('.chart-filters input[type="date"]').first().fill('2026-10-01');
  await chart.locator('.chart-filters button[type="submit"]').click();
  await expect.poll(() => volumeQueries(traffic)).toHaveLength(2);
  expect(volumeQueries(traffic)[1]).toContain('from=2026-10-01');
  await expect(chart.locator('button[aria-pressed="true"]')).toHaveCount(0);
});

test('I-WEB-40: a hidden yield shows no number, and a window without a trade no pane', async ({
  page,
  baseURL,
}) => {
  const answers = heldInTurn(
    (call) => call.endpoint === 'volumes',
    [{ body: hiddenYield }, { body: notTraded }],
  );
  answers.release();
  answers.release();
  const { chart } = await openChart(page, baseURL, 'page', { answer: answers.answer });
  const ytm = chart.locator('.chart-tile').nth(1);
  await expect(ytm).toContainText('Yield to maturityNot applicable');
  await expect(ytm).not.toContainText('%');

  await chart.locator('button', { hasText: '1W' }).click();
  await expect(chart).toContainText('No trade in this window');
  await expect(chart.locator('.chart-tile dt')).toHaveText(['Bonds traded', 'Days traded']);
  await expect(chart.locator('.chart-pane')).toHaveCount(0);
});

for (const place of PLACES) {
  test(`I-WEB-40: at 360 px the table scrolls in its own box, from the keyboard too, on the ${place}`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const { chart } = await openChart(page, baseURL, place, answering(highPrice));
    const table = chart.locator('.chart-table');
    await table.locator('summary').click();
    await expect(table.locator('thead th')).toHaveText([
      'Date',
      'Bonds traded',
      'Price',
      'YTM',
      'Trades',
      'Turnover',
    ]);
    await expect(table.locator('tbody tr')).toHaveCount(132);
    await expect(table.locator('tbody tr').last()).toContainText('₹10,12,345.67');
    const scrolled = (): Promise<number> => table.evaluate((node) => node.scrollLeft);
    // Each date stays on one line, so a row is as tall as one
    const row = await table.locator('tbody tr').first().boundingBox();
    expect(row?.height).toBeLessThan(45);
    expect(await table.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeGreaterThan(0);
    await table.locator('summary').focus();
    // Pressed again until it scrolls: WebKit drops a key pressed just after the table opened
    await expect(async () => {
      await page.keyboard.press('ArrowRight');
      await expect.poll(scrolled, { timeout: 500 }).toBeGreaterThan(0);
    }).toPass({ timeout: 5_000 });
    await expect(table.locator('summary')).toBeInViewport();
    expect(await sidewaysScroll(page)).toBe(0);
    if (place === 'dialog') {
      const body = chart.locator('.chart-dialog-body');
      expect(await body.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    }
  });
}

test('I-WEB-40: a failed call offers Try again, which asks once more and draws the answer', async ({
  page,
  baseURL,
}) => {
  const { chart, traffic } = await openChart(page, baseURL, 'page', {
    failOnce: (call) => call.endpoint === 'volumes',
  });
  await expect(chart.locator('[role="alert"]')).toContainText('The chart could not be loaded.');
  await chart.locator('[role="alert"] button').click();
  await expect(chart.locator('.chart-pane')).toHaveCount(3);
  await expect(chart.locator('[role="alert"]')).toHaveCount(0);
  expect(volumeQueries(traffic)).toEqual(['', '']);
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-40: axe-core finds no violation on the page's chart, all of it open, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    const { chart } = await openChart(page, baseURL, 'page');
    await chart.locator('.chart-more > summary').click();
    await chart.locator('.chart-table > summary').click();
    await chart.locator('.chart-day').nth(30).focus();
    await expect(chart.locator('.chart-tooltip')).toBeVisible();
    const results = await new AxeBuilder({ page }).include('#bond-trading').analyze();
    expect(results.violations).toEqual([]);
  });

  test(`I-WEB-40: a volume figure opens the dialog, clean under axe-core, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    const { chart } = await openChart(page, baseURL, 'dialog');
    await expect(chart.locator('.chart-pane')).toHaveCount(3);
    await expect(page.locator('.detail-row, .bond-card .detail-field')).toHaveCount(0);
    const results = await new AxeBuilder({ page }).include('.chart-dialog').analyze();
    expect(results.violations).toEqual([]);

    // The table is a Tab stop after the chosen day, and closing returns to the figure
    await chart.locator('.chart-day[tabindex="0"]').focus();
    await page.keyboard.press('Tab');
    await expect(chart.locator('.chart-table > summary')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.chart-dialog')).toHaveCount(0);
    await expect(page.locator('.volume-link').first()).toBeFocused();
  });
}
