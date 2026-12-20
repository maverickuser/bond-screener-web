// I-WEB-17 (decision 0007): the bond page's Trading section asks for the bond's 3-month daily
// volume series once, draws each bar at the API's height with the usual range as two dashed lines,
// and asks again for the issuer's 12 months by month when the reader picks them, drawing that
// answer. 12 months of daily bars stay inside the plot on a phone, a failed series offers Try
// again, and axe-core finds no violation on the chart in either theme. Decision 0012: the statistics
// line under the chart changes with the scope and period choices, as the fixtures send it.
import AxeBuilder from '@axe-core/playwright';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

// The Trading section is found by id, not by accessible name: in Firefox a role query by name
// followed by a style-heavy evaluation (axe, getComputedStyle over every bar) crashes the page
// (CI, PRs #30 and #31; tech-debt.md).

test('I-WEB-17: the chart draws the bond’s series, then the issuer’s 12 months by month', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}`,
  });
  const trading = page.locator('#bond-trading');
  const figure = trading.getByRole('figure');
  await expect(figure).toContainText(
    'This bond: 218 traded on BSE from 28 Aug 2026 to 27 Nov 2026, in daily bars.',
  );
  const bars = figure.locator('.liquidity-bar');
  await expect(bars).toHaveCount(66);
  await expect(bars.nth(64)).toHaveAttribute('aria-label', '26 Nov 2026: 20 traded');
  // The tallest bar fills the plot; the API's 50% bar is half its height
  const tallest = await bars.nth(64).boundingBox();
  const half = await bars.nth(3).boundingBox();
  expect(Math.abs((half?.height ?? 0) * 2 - (tallest?.height ?? 0))).toBeLessThanOrEqual(2);
  await expect(figure.locator('.liquidity-band')).toHaveCount(2);
  await expect(figure).toContainText('Dashed lines: the usual range, 0 to 6 per bar');
  const statistics = trading.locator('.liquidity-statistics');
  await expect(statistics).toHaveText(
    'Since its first trade in this window on 31 Aug 2026, traded on 37 of 65 BSE market days. Longest stretch without a trade: 1 market day. Last trade: 26 Nov 2026.',
  );

  await trading.getByLabel('All 2 of the issuer’s bonds').check();
  await trading.getByLabel('Over').selectOption('12M');
  await trading.getByLabel('Bars').selectOption('MONTH');
  await expect(figure).toContainText('All 2 of the issuer’s bonds: 300 traded on BSE');
  await expect(bars).toHaveCount(3);
  await expect(statistics).toHaveText(
    "Since the first trade of any of the issuer's bonds in this window on 1 Sep 2026, one or more of them traded on 41 of 64 BSE market days. Longest stretch without a trade: 4 market days. Last trade: 27 Nov 2026.",
  );
  // The issuer's band reaches 100%: its line is drawn above the bars, below the caption, unclipped
  const caption = await figure.locator('figcaption').boundingBox();
  const lines = await figure.locator('.liquidity-band').all();
  const high = await lines[1]?.boundingBox();
  const plotBox = await figure.locator('.liquidity-plot').boundingBox();
  expect(caption).not.toBeNull();
  expect(high).not.toBeNull();
  expect(plotBox).not.toBeNull();
  if (caption === null || high === null || high === undefined || plotBox === null) {
    return;
  }
  expect(high.height).toBeGreaterThanOrEqual(2);
  expect(high.y).toBeLessThan(plotBox.y);
  expect(high.y).toBeGreaterThanOrEqual(caption.y + caption.height);
  expect(
    await figure.locator('.liquidity-plot').evaluate((node) => getComputedStyle(node).overflow),
  ).toBe('visible');
  await expect(bars.nth(0)).toHaveAttribute('aria-label', '1 Sep 2026 to 30 Sep 2026: 60 traded');

  const series = traffic.calls.filter((call) => call.endpoint === 'volumes');
  expect(series[0]?.isin).toBe(DETAIL_ISIN);
  expect(series[0]?.params.toString()).toBe('');
  expect(series.at(-1)?.params.toString()).toBe('bucket=MONTH&period=12M&scope=ISSUER');
});

test('I-WEB-17: 12 months of daily bars stay inside the plot at 360 px', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  const trading = page.locator('#bond-trading');
  await trading.getByLabel('Over').selectOption('12M');
  const figure = trading.getByRole('figure');
  await expect(figure.locator('.liquidity-bar')).toHaveCount(261);
  await expect(trading.locator('.liquidity-statistics')).toHaveText(
    'Since its first trade in this window on 1 Dec 2025, traded on 156 of 260 BSE market days. Longest stretch without a trade: 1 market day. Last trade: 26 Nov 2026.',
  );
  const plot = await figure.locator('.liquidity-plot').boundingBox();
  const list = await figure.locator('.liquidity-bars').boundingBox();
  const last = await figure.locator('.liquidity-bar').last().boundingBox();
  expect(plot).not.toBeNull();
  expect(list).not.toBeNull();
  expect(last).not.toBeNull();
  if (plot === null || list === null || last === null) {
    return;
  }
  expect(list.width).toBeLessThanOrEqual(plot.width);
  // The bars are painted: no separator covers them at this width, and the tallest has its height
  const painted = await figure
    .locator('.liquidity-bar')
    .evaluateAll((bars) =>
      bars.map((bar) => [getComputedStyle(bar).boxShadow, bar.getBoundingClientRect().height]),
    );
  expect(painted.every(([shadow]) => shadow === 'none')).toBe(true);
  expect(Math.max(...painted.map(([, height]) => Number(height)))).toBeGreaterThan(100);
  expect(last.x + last.width).toBeLessThanOrEqual(plot.x + plot.width + 0.5);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('I-WEB-17: a failed series offers Try again, which asks once more and draws it', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}`,
    failOnce: (call) => call.endpoint === 'volumes',
  });
  const trading = page.locator('#bond-trading');
  await expect(trading.getByRole('alert')).toContainText('The chart could not be loaded.');
  await trading.getByRole('button', { name: 'Try again' }).click();
  await expect(trading.getByRole('figure')).toContainText('This bond: 218 traded');
  expect(traffic.calls.filter((call) => call.endpoint === 'volumes')).toHaveLength(2);
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-17: axe-core finds no violation on the chart in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    await expect(page.getByRole('figure')).toContainText('This bond: 218 traded');
    const results = await new AxeBuilder({ page }).include('.liquidity').analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-17: a volume figure opens the chart dialog, clean under axe-core, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openScreener(page, originOf(baseURL));
    await page.locator('.volume-link').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.liquidity-figure')).toBeVisible();
    await expect(page.locator('.detail-row, .bond-card .detail-field')).toHaveCount(0);
    const results = await new AxeBuilder({ page }).include('.chart-dialog').analyze();
    expect(results.violations).toEqual([]);
    // The table under the chart is a Tab stop of the dialog, and closing returns to the figure
    const summary = dialog.locator('.liquidity-table summary');
    await dialog.getByRole('button', { name: 'Clear' }).focus();
    await page.keyboard.press('Tab');
    await expect(summary).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('.volume-link').first()).toBeFocused();
  });
}

test('I-WEB-21: chosen days and a volume range are sent on Apply (decision 0016)', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}`,
  });
  const chart = page.locator('.chart-filters');
  await chart.getByLabel('From').fill('2026-10-01');
  await chart.getByLabel('At least').fill('5');
  await chart.getByRole('button', { name: 'Apply' }).click();

  await expect
    .poll(() => traffic.calls.filter((call) => call.endpoint === 'volumes').length)
    .toBe(2);
  await expect(page.getByLabel('Over')).toHaveValue('');
});
