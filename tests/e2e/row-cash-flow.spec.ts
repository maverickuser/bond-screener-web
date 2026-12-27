// I-WEB-18 (decision 0008): a row detail matches the reference design's row expansion. Opening the
// row sends no call; its Cash flow section, closed at first, sends one details call when opened,
// shows the payments the API sent, and asks again for another number of bonds. The detail ends with
// "View full details →" and has no How to buy card. axe-core finds no violation with it open.
// Decision 0012: under the payments, the purchase rows and "In plain words" for 4 bonds.
import AxeBuilder from '@axe-core/playwright';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

test('I-WEB-18: the row Cash flow asks the API once opened, and again for 4 bonds', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await page.locator('.bond-row', { hasText: DETAIL_ISIN }).click();
  const detail = page.locator('.bond-detail');
  await expect(detail).toBeVisible();
  await expect(detail.getByRole('region', { name: 'How to buy' })).toHaveCount(0);
  await expect(detail.locator(':scope > :last-child')).toHaveText('View full details →');
  const bondCalls = () => traffic.calls.filter((call) => call.endpoint === 'bond');
  expect(bondCalls()).toHaveLength(0);

  const section = detail.locator('details.row-cash-flow');
  await expect(section).not.toHaveAttribute('open');
  await section.locator('summary').click();
  const table = section.getByRole('table');
  await expect(table).toBeVisible();
  expect(bondCalls().map((call) => [call.isin, call.params.toString()])).toEqual([
    [DETAIL_ISIN, ''],
  ]);
  await expect(table.locator('tfoot')).toContainText('Total of these payments');

  await section.getByLabel('Number of bonds').fill('4');
  await expect(table.locator('caption')).toContainText('for 4 bonds');
  expect(bondCalls().map((call) => call.params.toString())).toEqual(['', 'quantity=4']);
  // Decision 0012: the purchase rows and "In plain words" for 4 bonds, as the fixture sends them
  await expect(section.locator('.purchase-summary h2').first()).toHaveText('For 4 bonds');
  await expect(section.locator('.purchase-rows > div')).toHaveText([
    'You payabout ₹4,00,040.00',
    'Total you receive₹4,14,500.00',
    'You earn₹14,460.00',
  ]);
  await expect(section.locator('.plain-words p')).toHaveText([
    'Today, you pay about ₹4,00,040.00 for 4 bonds, at the last traded price of ₹1,00,010.00 on 27 Nov 2026 (1 day ago).',
    'If you hold them until 15 Feb 2028, you receive ₹4,14,500.00 in all from the payments on record that are still due. Of that, ₹14,500.00 is interest and ₹4,00,000.00 is face value paid back.',
    'You get back more than you paid, by about ₹14,460.00.',
    'This uses the last traded price. The price you pay may differ, the seller may add interest built up since the last payment, and each payment goes to whoever holds the bond on its record date.',
  ]);
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-18: axe-core finds no violation with the row Cash flow open in the ${theme} theme`, async ({
    page,
    baseURL,
    browserName,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openScreener(page, originOf(baseURL));
    await page.locator('.bond-row', { hasText: DETAIL_ISIN }).click();
    const section = page.locator('details.row-cash-flow');
    await section.locator('summary').click();
    await expect(section.getByRole('table')).toBeVisible();
    // Firefox's page crashes under axe in CI (tech debt, PR #27); the scan runs in Chromium and WebKit
    if (browserName !== 'firefox') {
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    }
  });
}
