// I-WEB-01 and I-WEB-02 (LLD 4.1, 4.2; AC-1, AC-3, AC-4): the built site against the mocked API on
// Chromium, WebKit and Firefox, with the page's clock fixed so the layout never depends on the day.
import { expect, test, type Page } from '@playwright/test';
import { FIXTURES, openScreener, PAGE_2_TOKEN } from './mockApi';

/** isinsOf returns the ISINs of a fixture page, in the API's order. */
function isinsOf(page: { readonly items: readonly { readonly isin: string }[] }): string[] {
  return page.items.map((bond) => bond.isin);
}

/** shownIsins returns the ISINs of the rows on screen, in order. */
function shownIsins(page: Page): Promise<string[]> {
  return page.locator('.bond-row .bond-isin').allTextContents();
}

/** originOf returns the origin of the configured base URL. */
function originOf(baseURL: string | undefined): string {
  return new URL(baseURL ?? '').origin;
}

test('I-WEB-01: the default load shows the first 50 rows in API order and the facets counts with one bonds and one facets request', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));

  await expect(page.locator('.bond-row')).toHaveCount(50);
  expect(await shownIsins(page)).toEqual(isinsOf(FIXTURES.bondsPage1));
  await expect(page.getByText('60 bonds match')).toBeVisible();
  await expect(page.getByText('80% rated A or better')).toBeVisible();
  await expect(page.getByRole('button', { name: 'AAA 12', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'CRISIL 15', exact: true })).toBeVisible();
  await expect(page.getByRole('note')).toHaveCount(0);
  await page.waitForLoadState('networkidle');

  expect(traffic.calls.map((call) => call.endpoint)).toEqual(['bonds', 'facets']);
  expect(traffic.calls.map((call) => call.params.toString())).toEqual(['', '']);
  expect(traffic.foreign).toEqual([]);
});

// The stale banner changes the layout above the rows, so infinite scroll runs with it hidden and
// shown (13 days after the fixtures' latest trade date).
for (const [label, now, banner] of [
  ['without', new Date('2026-11-28T06:00:00Z'), 0],
  ['with', new Date('2026-12-10T06:00:00Z'), 1],
] as const) {
  test(`I-WEB-02: scrolling to the end requests the next page with its token and appends it, rows always equal to the API (${label} the stale banner)`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL), now);
    await expect(page.locator('.bond-row')).toHaveCount(50);
    await expect(page.getByRole('note')).toHaveCount(banner);

    await page.locator('.bond-row').last().scrollIntoViewIfNeeded();
    await expect(page.locator('.bond-row')).toHaveCount(60);

    expect(await shownIsins(page)).toEqual([
      ...isinsOf(FIXTURES.bondsPage1),
      ...isinsOf(FIXTURES.bondsPage2),
    ]);
    await expect(page.locator('.scroll-sentinel')).toHaveCount(0);
    await page.waitForLoadState('networkidle');
    const bonds = traffic.calls.filter((call) => call.endpoint === 'bonds');
    expect(bonds.map((call) => call.params.get('pageToken'))).toEqual([null, PAGE_2_TOKEN]);
    expect(traffic.calls.filter((call) => call.endpoint !== 'bonds')).toHaveLength(1);
    expect(traffic.foreign).toEqual([]);
  });
}
