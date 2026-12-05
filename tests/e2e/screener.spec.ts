// I-WEB-01 and I-WEB-02 (LLD 4.1, 4.2; AC-1, AC-3, AC-4): the built site against the mocked API on
// Chromium, WebKit and Firefox, with the page's clock fixed so the layout never depends on the day.
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  type ApiCall,
  FIXED_NOW,
  FIXTURES,
  GROUP_PAGE_2_TOKEN,
  openScreener,
  PAGE_2_TOKEN,
  PAGED_GROUP_KEY,
} from './mockApi';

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

// W16c: an expanded issuer group pages by a button rather than the sentinel, in the table and in
// the cards layout, operated from the keyboard.

/** GROUP_ISSUER is the issuer of the group whose expansion has two pages. */
const GROUP_ISSUER = FIXTURES.groupsPage1.groups[0]?.issuerName ?? '';

/** isGroupPage2 matches the call for the paged group's second page. */
function isGroupPage2(call: ApiCall): boolean {
  return (
    call.params.get('group') === PAGED_GROUP_KEY &&
    call.params.get('pageToken') === GROUP_PAGE_2_TOKEN
  );
}

/**
 * expandPagedGroup groups the list by issuer in `layout` and expands the paged group from the
 * keyboard; it returns the locator of that group's ISINs, with its first page shown.
 */
async function expandPagedGroup(page: Page, layout: 'table' | 'cards'): Promise<Locator> {
  await page.getByRole('button', { name: 'Group by issuer' }).click();
  const groupToggle =
    layout === 'table'
      ? page.locator('.group-row', { hasText: GROUP_ISSUER })
      : page.locator('.group-card > button', { hasText: GROUP_ISSUER });
  await groupToggle.focus();
  await page.keyboard.press('Enter');
  // The paged group's bonds; the single-bond group is a plain bond row of another issuer.
  const groupIsins = page.locator('.bond-isin', { hasText: /^INE900G/ });
  await expect(groupIsins).toHaveCount(50);
  return groupIsins;
}

for (const [layout, width] of [
  ['table', 1280],
  ['cards', 360],
] as const) {
  test(`I-WEB-02: "Show more bonds in <issuer>" requests the expanded group's next page with its token and appends it, rows always equal to the API (${layout})`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const traffic = await openScreener(page, originOf(baseURL));
    const groupIsins = await expandPagedGroup(page, layout);

    await page.getByRole('button', { name: `Show more bonds in ${GROUP_ISSUER}` }).focus();
    await page.keyboard.press('Enter');
    await expect(groupIsins).toHaveCount(53);
    expect(await groupIsins.allTextContents()).toEqual([
      ...isinsOf(FIXTURES.groupPage1),
      ...isinsOf(FIXTURES.groupPage2),
    ]);
    await expect(page.locator('.bond-isin')).toHaveCount(54);
    await expect(page.getByRole('button', { name: /more bonds/ })).toHaveCount(0);
    // Focus moves to the first appended row (or card button) when the last page arrives.
    await expect(page.locator(':focus')).toContainText(isinsOf(FIXTURES.groupPage2)[0] ?? '-');

    await page.waitForLoadState('networkidle');
    const groupCalls = traffic.calls.filter((call) => call.params.has('group'));
    expect(groupCalls.map((call) => call.params.get('group'))).toEqual([
      PAGED_GROUP_KEY,
      PAGED_GROUP_KEY,
    ]);
    expect(groupCalls.map((call) => call.params.get('pageToken'))).toEqual([
      null,
      GROUP_PAGE_2_TOKEN,
    ]);
    expect(traffic.calls.filter((call) => call.params.get('groupBy') === 'issuer')).toHaveLength(1);
    expect(traffic.foreign).toEqual([]);
  });
}

test('I-WEB-02: a failed group page shows the alert and Retry on the same focused button, and Retry appends the page', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    failOnce: isGroupPage2,
  });
  const groupIsins = await expandPagedGroup(page, 'table');

  const more = page.locator('.group-more button');
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText(`Could not load more bonds in ${GROUP_ISSUER}.`);
  await expect(more).toHaveAccessibleName(`Retry loading more bonds in ${GROUP_ISSUER}`);
  await expect(more).toBeFocused();
  expect(await groupIsins.allTextContents()).toEqual(isinsOf(FIXTURES.groupPage1));

  await page.keyboard.press('Enter');
  await expect(groupIsins).toHaveCount(53);
  expect(await groupIsins.allTextContents()).toEqual([
    ...isinsOf(FIXTURES.groupPage1),
    ...isinsOf(FIXTURES.groupPage2),
  ]);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(traffic.calls.filter(isGroupPage2)).toHaveLength(2);
  expect(traffic.foreign).toEqual([]);
});
