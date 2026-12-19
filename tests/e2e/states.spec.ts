// I-WEB-08 (LLD 3.1, 4.2; AC-14, AC-15; decision 0012): a response the API marks `stale` shows the
// stale banner with the API's age, and one it does not mark shows none, whatever the page's clock
// says; a query nothing matches shows the empty state with the facets' suggestions, highest first,
// and "Clear all filters". The page's clock is fixed at the time each test names.
import { callsSince, expect, isinsOf, originOf, shownIsins, test, urlSearch } from './helpers';
import {
  type ApiCall,
  dataAgeAnswer,
  FIXTURES,
  FIXED_NOW,
  type MockAnswer,
  openScreener,
} from './mockApi';

// The fixtures' latest trade date is 27 Nov 2026. Each clock is chosen so that a count in the
// browser would disagree with the API: 13 days on 10 Dec, but the API says 7 and not stale; 1 day
// on 28 Nov, but the API says 8 and stale.
for (const [now, age, stale] of [
  ['2026-12-10T06:00:00Z', 7, false],
  ['2026-11-28T06:00:00Z', 8, true],
] as const) {
  test(`I-WEB-08: at ${now} an API age of ${age} days with stale ${stale} ${stale ? 'shows' : 'hides'} the stale banner`, async ({
    page,
    baseURL,
  }) => {
    await openScreener(page, originOf(baseURL), new Date(now), {
      answer: dataAgeAnswer(age, stale),
    });
    await expect(page.locator('.bond-row')).toHaveCount(50);

    const note = page.locator('.notice-warn');
    if (stale) {
      await expect(note).toHaveText(
        `Prices as of 27 Nov 2026, the latest trade on record (${age} days ago).`,
      );
    } else {
      await expect(page.getByRole('note', { name: 'Tip' })).toBeVisible();
      await expect(note).toHaveCount(0);
    }
  });
}

test('I-WEB-08: the notices close by their buttons, one line each, and stay closed after a reload (decision 0010)', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL), FIXED_NOW, { answer: dataAgeAnswer(13, true) });
  await expect(page.locator('.bond-row')).toHaveCount(50);
  const notices = page.locator('.notice');
  await expect(notices).toHaveCount(2);
  // Each notice is a single line at a wide window: its text box is one line of 14 px at 1.4
  for (const height of await page
    .locator('.notice-text')
    .evaluateAll((texts) => texts.map((text) => text.getBoundingClientRect().height))) {
    expect(height).toBeLessThan(30);
  }

  await page.locator('.notice-warn .notice-close').click();
  await expect(page.locator('.notice-info .notice-close')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(notices).toHaveCount(0);
  await expect(page.locator('.search-box input')).toBeFocused();

  await page.reload();
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(notices).toHaveCount(0);
});

/** NO_MATCH is a link to filters nothing matches: below BBB, pays monthly, coupon 9% and above. */
const NO_MATCH = '/?couponMax=16&couponMin=9&interestFrequency=MONTHLY&ratingGrade=BELOW_BBB';

/** emptyAnswer answers every query with "Rating below BBB" with no rows and the empty facets. */
function emptyAnswer(call: ApiCall): MockAnswer | undefined {
  if (call.params.get('ratingGrade') !== 'BELOW_BBB') {
    return undefined;
  }
  return { body: call.endpoint === 'facets' ? FIXTURES.facetsEmpty : FIXTURES.bondsEmpty };
}

test('I-WEB-08: no matches show the empty state with the facets suggestions, highest first, and a suggestion removes its filter', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    path: NO_MATCH,
    answer: emptyAnswer,
  });
  const empty = page.getByRole('region', { name: 'No results' });

  await expect(empty.getByRole('heading')).toHaveText('No bonds match all of these');
  // Coupon: 3 in the bins plus 1 with no coupon; rating: 2; payout: 1, in the singular.
  await expect(empty.getByRole('listitem')).toHaveText([
    'Remove ‘Coupon ≥ 9%’ → 4 bonds',
    'Remove ‘Rating below BBB’ → 2 bonds',
    'Remove ‘Pays monthly’ → 1 bond',
  ]);
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await expect(page.getByText('0 bonds match')).toBeVisible();

  await empty.getByRole('button', { name: 'Remove ‘Coupon ≥ 9%’ → 4 bonds' }).click();

  const rest = 'interestFrequency=MONTHLY&ratingGrade=BELOW_BBB';
  await expect.poll(() => urlSearch(page)).toBe(rest);
  await expect.poll(() => callsSince(traffic, 2)).toEqual([`bonds ${rest}`, `facets ${rest}`]);
  await expect(empty.getByRole('listitem')).toHaveText([
    'Remove ‘Rating below BBB’ → 2 bonds',
    'Remove ‘Pays monthly’ → 1 bond',
  ]);
});

test('I-WEB-08: "Clear all filters" in the empty state clears every filter and loads the unfiltered rows', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    path: NO_MATCH,
    answer: emptyAnswer,
  });
  const empty = page.getByRole('region', { name: 'No results' });
  await expect(empty.getByRole('heading')).toHaveText('No bonds match all of these');

  await empty.getByRole('button', { name: 'Clear all filters' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  expect(await shownIsins(page)).toEqual(isinsOf(FIXTURES.bondsPage1));
  await expect(empty).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Active filters' })).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).search).toBe('');
  expect(callsSince(traffic, 2)).toEqual(['bonds ', 'facets ']);
});
