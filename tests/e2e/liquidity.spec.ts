// I-WEB-17 (decision 0007): the bond page's Trading section asks for the bond's 3-month daily
// volume series once, draws each bar at the API's height with the usual range as two dashed lines,
// and asks again for the issuer's 12 months by month when the reader picks them, drawing that
// answer. axe-core finds no violation on the chart in either theme.
import AxeBuilder from '@axe-core/playwright';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

test('I-WEB-17: the chart draws the bond’s series, then the issuer’s 12 months by month', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}`,
  });
  const trading = page.getByRole('region', { name: 'Trading' });
  const figure = trading.getByRole('figure');
  await expect(figure).toContainText(
    'This bond: 30 traded on BSE from 28 Aug 2026 to 27 Nov 2026.',
  );
  const bars = figure.locator('.liquidity-bar');
  await expect(bars).toHaveCount(5);
  await expect(bars.nth(3)).toHaveAttribute('aria-label', '26 Nov 2026: 20 traded');
  // The tallest bar fills the plot; the API's 50% bar is half its height
  const tallest = await bars.nth(3).boundingBox();
  const half = await bars.nth(1).boundingBox();
  expect(Math.abs((half?.height ?? 0) * 2 - (tallest?.height ?? 0))).toBeLessThanOrEqual(2);
  await expect(figure.locator('.liquidity-band')).toHaveCount(2);
  await expect(figure).toContainText('Dashed lines: the usual range, 0 to 10 per bar');

  await trading.getByLabel('All 2 of the issuer’s bonds').check();
  await trading.getByLabel('Over').selectOption('12M');
  await trading.getByLabel('Bars').selectOption('MONTH');
  await expect(figure).toContainText('All 2 of the issuer’s bonds: 300 traded on BSE');
  await expect(bars).toHaveCount(3);
  await expect(bars.nth(0)).toHaveAttribute('aria-label', '1 Sep 2026 to 30 Sep 2026: 60 traded');

  const series = traffic.calls.filter((call) => call.endpoint === 'volumes');
  expect(series[0]?.isin).toBe(DETAIL_ISIN);
  expect(series[0]?.params.toString()).toBe('');
  expect(series.at(-1)?.params.toString()).toBe('bucket=MONTH&period=12M&scope=ISSUER');
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-17: axe-core finds no violation on the chart in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    await expect(page.getByRole('figure')).toContainText('This bond: 30 traded');
    const results = await new AxeBuilder({ page }).include('.liquidity').analyze();
    expect(results.violations).toEqual([]);
  });
}
