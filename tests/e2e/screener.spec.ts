// I-WEB-01 and I-WEB-02 (LLD 4.1, 4.2; AC-1, AC-3, AC-4): the built site against the mocked API on
// Chromium, WebKit and Firefox, with the page's clock fixed so the layout never depends on the day.
import { type Locator, type Page } from '@playwright/test';
import { expect, isinsOf, originOf, shownIsins, test } from './helpers';
import {
  type ApiCall,
  dataAgeAnswer,
  FIXED_NOW,
  FIXTURES,
  GROUP_PAGE_2_TOKEN,
  openScreener,
  PAGE_2_TOKEN,
  PAGED_GROUP_KEY,
} from './mockApi';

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
  // Fresh data: no stale banner; the tip is the only notice
  await expect(page.locator('.notice-warn')).toHaveCount(0);
  await expect(page.getByRole('note')).toHaveCount(1);
  await page.waitForLoadState('networkidle');

  expect(traffic.calls.map((call) => call.endpoint)).toEqual(['bonds', 'facets']);
  expect(traffic.calls.map((call) => call.params.toString())).toEqual(['', '']);
});

// The stale banner changes the layout above the rows, so infinite scroll runs with it hidden and
// shown (the API marking the data 13 days old and stale).
for (const [label, answer, banner] of [
  ['without', undefined, 0],
  ['with', dataAgeAnswer(13, true), 1],
] as const) {
  test(`I-WEB-02: scrolling to the end requests the next page with its token and appends it, rows always equal to the API (${label} the stale banner)`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, { answer });
    await expect(page.locator('.bond-row')).toHaveCount(50);
    await expect(page.locator('.notice-warn')).toHaveCount(banner);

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
  if (layout === 'cards') {
    await page.getByRole('button', { name: 'View', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Group by issuer' }).click();
  const groupToggle =
    layout === 'table'
      ? page.locator('.group-row', { hasText: GROUP_ISSUER }).locator('.row-toggle')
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
    // Focus moves to the first appended row's button (or card button) when the last page arrives.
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
});
