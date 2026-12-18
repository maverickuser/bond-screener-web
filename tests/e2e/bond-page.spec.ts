// I-WEB-16 (decision 0006): a row detail's link opens the bond's own page at /?bond=<ISIN>, which
// sends one details call and one list call for the issuer's bonds, shows every section from the
// answers as sent, asks the API again for another number of bonds and shows its amounts, keeps the
// section links in a bar on top while scrolling, and returns to the screener by Back. An ISIN outside
// the universe shows the not-found state. axe-core finds no violation on the page in either theme.
import AxeBuilder from '@axe-core/playwright';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

test('I-WEB-16: the row detail opens the bond page, which loads its details and the issuer’s bonds', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  // A table row on a desktop, a card's button on a phone: both open the same row detail
  await page.locator('.bond-row, .bond-card > button', { hasText: DETAIL_ISIN }).click();
  await page.getByRole('link', { name: /Open the bond page/ }).click();

  await expect(page).toHaveURL(`/?bond=${DETAIL_ISIN}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Example Issuer 001 Limited');
  const detailCalls = traffic.calls.filter((call) => call.endpoint === 'bond');
  expect(detailCalls.map((call) => [call.isin, call.params.toString()])).toEqual([
    [DETAIL_ISIN, ''],
  ]);
  await expect(page.getByRole('region', { name: 'Bonds from this issuer' })).toContainText(
    `${DETAIL_ISIN} (this bond)`,
  );
  const issuerCall = traffic.calls.filter((call) => call.endpoint === 'bonds').at(-1);
  expect(issuerCall?.params.getAll('issuer')).toEqual(['Example Issuer 001 Limited']);
  expect(issuerCall?.params.get('sort')).toBe('maturity');

  await expect(page.getByRole('region', { name: 'Overview' })).toContainText(
    'Issue date10 Jun 2021',
  );
  await expect(page.getByRole('region', { name: 'Security and collateral' })).toContainText(
    '110% of principal and interest',
  );
  await expect(page.getByRole('region', { name: 'Trading' }).getByRole('row')).toHaveText([
    'PeriodThis bondAll 2 of the issuer’s bonds',
    '1 week05',
    '1 month1240',
    '3 months3095',
    '6 months61180',
  ]);
  const flows = page.getByRole('region', { name: 'Cash flows' });
  await expect(flows.getByRole('row').nth(3)).toHaveText('Total you receive₹185₹1,000₹1,185');

  await page.goBack();
  await expect(page).toHaveURL('/');
  await expect(page.locator('.bond-row, .bond-card').first()).toBeVisible();
});

test('I-WEB-16: another number of bonds asks the API once and shows its amounts', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}`,
  });
  const flows = page.getByRole('region', { name: 'Cash flows' });
  await expect(flows).toContainText('for 1 bond,');

  await page.getByLabel('Number of bonds').fill('4');

  await expect(flows).toContainText('for 4 bonds,');
  await expect(flows.getByRole('row').nth(1)).toHaveText('10 Jun 2027Interest₹370₹0₹370');
  await expect(flows.getByRole('row').nth(3)).toHaveText('Total you receive₹740₹4,000₹4,740');
  const quantities = traffic.calls
    .filter((call) => call.endpoint === 'bond')
    .map((call) => call.params.get('quantity'));
  expect(quantities).toEqual([null, '4']);
});

test('I-WEB-16: the section links stay on top and jump to their sections', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  const bar = page.getByRole('banner');
  await page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('link', { name: 'Cash flows' })
    .click();
  await expect(page).toHaveURL(/#bond-cash-flows$/);
  const heading = page.getByRole('heading', { name: 'Cash flows' });
  await expect(heading).toBeInViewport();
  // The heading sits below the bar, not behind it, on a phone as on a desktop
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const box = await bar.boundingBox();
  const top = await heading.boundingBox();
  expect(box?.y).toBe(0);
  expect(top?.y ?? 0).toBeGreaterThanOrEqual((box?.y ?? 0) + (box?.height ?? 0));
});

test('I-WEB-16: an ISIN outside the universe shows the not-found state', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL), undefined, { path: '/?bond=INE999Z99999' });
  await expect(page.getByRole('status')).toHaveText(
    'No bond with ISIN INE999Z99999 is in the screener. Back to all bonds',
  );
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-16: axe-core finds no violation on the bond page in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    await expect(page.getByRole('region', { name: 'Bonds from this issuer' })).toContainText(
      'this bond',
    );
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
