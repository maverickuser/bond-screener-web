// I-WEB-08 (LLD 3.1, 4.2; AC-14, AC-15): data whose latest trade date is more than 7 days before
// today in Asia/Kolkata shows the stale banner; a query nothing matches shows the empty state with
// the facets' suggestions, highest first, and "Clear all filters". The page's clock is fixed at the
// time each test names.
import { callsSince, expect, isinsOf, originOf, shownIsins, test, urlSearch } from './helpers';
import { type ApiCall, FIXTURES, FIXED_NOW, type MockAnswer, openScreener } from './mockApi';

// The fixtures' latest trade date is 27 Nov 2026. Today is the date in Asia/Kolkata (UTC+5:30).
for (const [now, banner] of [
  ['2026-11-28T06:00:00Z', null],
  ['2026-12-04T18:00:00Z', null],
  ['2026-12-04T19:00:00Z', 8],
  ['2026-12-10T06:00:00Z', 13],
] as const) {
  test(`I-WEB-08: at ${now} the stale banner is ${banner === null ? 'hidden' : `shown, ${banner} days`}`, async ({
    page,
    baseURL,
  }) => {
    await openScreener(page, originOf(baseURL), new Date(now));
    await expect(page.locator('.bond-row')).toHaveCount(50);

    const note = page.locator('.notice-warn');
    if (banner === null) {
      await expect(note).toHaveCount(0);
    } else {
      await expect(note).toHaveText(
        `Prices as of 27 Nov 2026, the latest trade on record (${banner} days ago).`,
      );
    }
  });
}

test('I-WEB-08: the notices close by their buttons, one line each, and stay closed after a reload (decision 0010)', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL), new Date('2026-12-10T06:00:00Z'));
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
