// I-WEB-04 (LLD 4.1, 4.2; AC-10, AC-12, AC-18): the sort select and the column headers send `sort`
// and `order` in a bonds call only and write them to the URL; Back after a sort-only change sends
// only bonds; the volume-period select re-requests only bonds, relabels the Traded volume column and
// shows the answer's volumes. The page's clock is fixed, or paused where a test needs separate
// history entries.
import { expect, test, type Page } from '@playwright/test';
import { callsSince, originOf, settle, urlSearch } from './helpers';
import { FIXED_NOW, FIXTURES, openScreener } from './mockApi';

/** header returns the column header cell whose sort button has this exact name. */
function header(page: Page, name: string) {
  return page.locator('th').filter({ has: page.getByRole('button', { name, exact: true }) });
}

/** SORT_OPTIONS are the toolbar's options other than the default, each with its column header. */
const SORT_OPTIONS = [
  ['Coupon high to low', 'coupon', 'Coupon · pays', 'descending'],
  ['Maturity soonest', 'maturity', 'Matures', 'ascending'],
  ['Price in ₹ low to high', 'price', 'Price · face value', 'ascending'],
  ['Issuer A to Z', 'issuer', 'Bond', 'ascending'],
  ['Traded volume high to low', 'volume', 'Traded volume', 'descending'],
] as const;

for (const [label, key, column, ariaSort] of SORT_OPTIONS) {
  test(`I-WEB-04: choosing "${label}" sends only a bonds call with sort=${key}, writes it to the URL and marks the ${column} header ${ariaSort}`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL));
    await expect(page.locator('.bond-row')).toHaveCount(50);
    await expect(header(page, 'Rating')).toHaveAttribute('aria-sort', 'ascending');

    await page.getByLabel('Sort by').selectOption({ label });

    await expect.poll(() => callsSince(traffic, 2)).toEqual([`bonds sort=${key}`]);
    await expect.poll(() => urlSearch(page)).toBe(`sort=${key}`);
    await expect(header(page, column)).toHaveAttribute('aria-sort', ariaSort);
    await expect(page.locator('th[aria-sort]')).toHaveCount(1);
    await expect(page.locator('.bond-row')).toHaveCount(50);

    // Back to the default sort: the default is omitted from the call and the URL.
    await page.getByLabel('Sort by').selectOption({ label: 'Rating best first' });
    await expect.poll(() => callsSince(traffic, 2)).toEqual([`bonds sort=${key}`, 'bonds ']);
    await expect.poll(() => urlSearch(page)).toBe('');
    await expect(header(page, 'Rating')).toHaveAttribute('aria-sort', 'ascending');
    expect(traffic.foreign).toEqual([]);
  });
}

test('I-WEB-04: a column header sorts by its key with the default order, a second click reverses it, and the select names the reversed order', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await page.getByRole('button', { name: 'Coupon · pays', exact: true }).click();
  await expect.poll(() => callsSince(traffic, 2)).toEqual(['bonds sort=coupon']);
  await expect(header(page, 'Coupon · pays')).toHaveAttribute('aria-sort', 'descending');
  await expect(page.getByLabel('Sort by')).toHaveValue('coupon');

  await page.getByRole('button', { name: 'Coupon · pays', exact: true }).click();
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual(['bonds sort=coupon', 'bonds order=asc&sort=coupon']);
  await expect(header(page, 'Coupon · pays')).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.getByLabel('Sort by')).toHaveValue('coupon-reversed');
  await expect(page.getByLabel('Sort by').locator('option:checked')).toHaveText(
    'Coupon low to high',
  );
  await expect.poll(() => urlSearch(page)).toBe('order=asc&sort=coupon');

  // The Bond header sorts by issuer, A to Z first.
  await page.getByRole('button', { name: 'Bond', exact: true }).click();
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual(['bonds sort=coupon', 'bonds order=asc&sort=coupon', 'bonds sort=issuer']);
  await expect(header(page, 'Bond')).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.locator('th[aria-sort]')).toHaveCount(1);
  expect(traffic.foreign).toEqual([]);
});

test('I-WEB-04: Back after a sort-only change restores the sort with only a bonds call', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, { clock: 'paused' });
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await page.getByRole('button', { name: 'AA 24', exact: true }).click();
  await settle(page);
  await expect.poll(() => urlSearch(page)).toBe('ratingGrade=AA');
  await page.getByLabel('Sort by').selectOption({ label: 'Coupon high to low' });
  await settle(page);
  await expect.poll(() => urlSearch(page)).toBe('ratingGrade=AA&sort=coupon');
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual(['bonds ratingGrade=AA', 'facets ratingGrade=AA', 'bonds ratingGrade=AA&sort=coupon']);

  await page.goBack();
  await settle(page);

  expect(urlSearch(page)).toBe('ratingGrade=AA');
  await expect(page.getByLabel('Sort by')).toHaveValue('rating');
  await expect(header(page, 'Rating')).toHaveAttribute('aria-sort', 'ascending');
  await expect.poll(() => callsSince(traffic, 5)).toEqual(['bonds ratingGrade=AA']);
  await expect(page.getByRole('button', { name: 'AA 24', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(callsSince(traffic, 5)).toEqual(['bonds ratingGrade=AA']);
  expect(traffic.foreign).toEqual([]);
});

/** PERIOD_3M is the answer for volumePeriod=3M: page 1 with each bond's 3-month volume. */
const PERIOD_3M = {
  ...FIXTURES.bondsPage1,
  volumePeriod: '3M',
  items: FIXTURES.bondsPage1.items.map((bond, index) => ({ ...bond, tradedVolume: 1000 + index })),
};

test('I-WEB-04: the volume-period select re-requests only bonds, relabels the Traded volume column and shows the answer volumes, leaving the URL alone', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: (call) => (call.params.get('volumePeriod') === '3M' ? { body: PERIOD_3M } : undefined),
  });
  const volume = header(page, 'Traded volume');
  await expect(volume.getByLabel('Traded volume period')).toHaveValue('1M');
  await expect(volume.locator('option:checked')).toHaveText('1 month');
  await expect(page.locator('.bond-row').first().locator('td.col-volume')).toHaveText('199');

  await volume.getByLabel('Traded volume period').selectOption({ label: '3 months' });

  await expect.poll(() => callsSince(traffic, 2)).toEqual(['bonds volumePeriod=3M']);
  await expect(volume.locator('option:checked')).toHaveText('3 months');
  await expect(page.locator('.bond-row').first().locator('td.col-volume')).toHaveText('1,000');
  await expect(page.locator('.bond-row').nth(49).locator('td.col-volume')).toHaveText('1,049');
  expect(urlSearch(page)).toBe('');
  expect(callsSince(traffic, 2)).toEqual(['bonds volumePeriod=3M']);
  expect(traffic.foreign).toEqual([]);
});
