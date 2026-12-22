// I-WEB-12 (LLD 3.3, 3.4; AC-18): the column choice, compact rows, grouping and the volume period
// are stored in the browser and survive a reload, outside the URL; Hide filters is not stored; a
// corrupt store gives the defaults. The page's clock is fixed.
import { type Page } from '@playwright/test';
import { callsSince, expect, originOf, test } from './helpers';
import { openScreener } from './mockApi';

/** INCOME_HEADER is the Income set's extra column. */
const INCOME_HEADER = 'Income per ₹1 lakh face value / yr';

/** toolbarToggle returns a toolbar toggle button by its label. */
function toolbarToggle(page: Page, name: string) {
  return page.getByRole('group', { name: 'Results options' }).getByRole('button', { name });
}

test('I-WEB-12: column choice, compact rows, grouping and the volume period survive a reload, while Hide filters and the URL do not change', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await page.getByRole('button', { name: 'Columns' }).click();
  const menu = page.getByRole('dialog', { name: 'Columns' });
  await menu.getByRole('button', { name: 'Income' }).click();
  await menu.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('columnheader', { name: INCOME_HEADER })).toBeVisible();
  await toolbarToggle(page, 'Compact rows').click();
  await page.getByLabel('Traded volume period').selectOption('3M');
  await expect.poll(() => callsSince(traffic, 2)).toEqual(['bonds volumePeriod=3M']);
  await toolbarToggle(page, 'Group by issuer').click();
  await expect(page.locator('.group-row')).toHaveCount(2);
  await toolbarToggle(page, 'Hide filters').click();
  await expect(page.getByRole('complementary', { name: 'Filters' })).toHaveCount(0);
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual(['bonds volumePeriod=3M', 'bonds groupBy=issuer&volumePeriod=3M']);
  const before = traffic.calls.length;

  await page.reload();

  await expect(page.locator('.group-row')).toHaveCount(2);
  await expect(toolbarToggle(page, 'Group by issuer')).toHaveAttribute('aria-pressed', 'true');
  await expect(toolbarToggle(page, 'Compact rows')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.results')).toHaveClass(/\bcompact\b/);
  await expect(page.getByRole('columnheader', { name: INCOME_HEADER })).toBeVisible();
  await expect(page.getByLabel('Traded volume period')).toHaveValue('3M');
  await expect(toolbarToggle(page, 'Hide filters')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('complementary', { name: 'Filters' })).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  expect(callsSince(traffic, before)).toEqual(['bonds groupBy=issuer&volumePeriod=3M', 'facets ']);
});

test('I-WEB-12: the Risk set and a per-column checkbox change the columns without an API call, and the choice survives a reload', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await page.getByRole('button', { name: 'Columns' }).click();
  const menu = page.getByRole('dialog', { name: 'Columns' });

  await menu.getByRole('button', { name: 'Risk' }).click();

  const risk = [
    'Bond',
    'Rating',
    'Coupon · pays',
    'Matures',
    'Price · face value',
    'YTM',
    /^Traded volume/,
    'Security',
    'Rated on · outlook',
    'Issuer type',
  ];
  await expect(page.getByRole('columnheader')).toHaveText(risk);
  await expect(menu.getByRole('button', { name: 'Risk' })).toHaveAttribute('aria-pressed', 'true');
  await expect(menu.getByRole('checkbox', { name: 'Bond' })).toBeDisabled();

  await menu.getByRole('checkbox', { name: 'Rated on · outlook' }).uncheck();

  const chosen = risk.filter((header) => header !== 'Rated on · outlook');
  await expect(page.getByRole('columnheader')).toHaveText(chosen);
  await expect(menu.getByRole('button', { name: 'Risk' })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.bond-row').first().locator('td')).toHaveCount(chosen.length);
  await menu.getByRole('button', { name: 'Done' }).click();
  expect(traffic.calls).toHaveLength(2);

  await page.reload();

  await expect(page.getByRole('columnheader')).toHaveText(chosen);
  expect(callsSince(traffic, 2)).toEqual(['bonds ', 'facets ']);
});

test('I-WEB-12: a corrupt stored preference gives the defaults', async ({ page, baseURL }) => {
  // The script runs in the page, before the app reads the store; corrupt JSON is cut short.
  await page.addInitScript({ content: `localStorage.setItem('bs-prefs', '{"columns": [');` });
  const traffic = await openScreener(page, originOf(baseURL));

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(toolbarToggle(page, 'Group by issuer')).toHaveAttribute('aria-pressed', 'false');
  await expect(toolbarToggle(page, 'Compact rows')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('columnheader')).toHaveText([
    'Bond',
    'Rating',
    'Coupon · pays',
    'Matures',
    'Price · face value',
    'YTM',
    /^Traded volume/,
  ]);
  await expect(page.getByLabel('Traded volume period')).toHaveValue('1M');
  expect(callsSince(traffic, 0)).toEqual(['bonds ', 'facets ']);
});

test('I-WEB-12: a column choice saved before the YTM column existed shows YTM once, and an unticked YTM stays hidden', async ({
  page,
  baseURL,
}) => {
  // An old-style value: no version marker, a custom list without ytm. The script sets it only on the
  // first load, so the later reload sees what the app saved.
  await page.addInitScript({
    content: `if (!localStorage.getItem('bs-prefs')) { localStorage.setItem('bs-prefs', JSON.stringify({ columns: ['bond', 'price', 'volume'] })); }`,
  });
  await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByRole('columnheader')).toHaveText([
    'Bond',
    'Price · face value',
    'YTM',
    /^Traded volume/,
  ]);

  await page.getByRole('button', { name: 'Columns' }).click();
  const menu = page.getByRole('dialog', { name: 'Columns' });
  await menu.getByRole('checkbox', { name: 'YTM' }).uncheck();
  await menu.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('columnheader', { name: 'YTM' })).toHaveCount(0);

  await page.reload();
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByRole('columnheader')).toHaveText([
    'Bond',
    'Price · face value',
    /^Traded volume/,
  ]);
});
