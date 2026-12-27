// I-WEB-16 (decision 0006): a row detail's View full details link (decision 0008) opens the bond's own page at /?bond=<ISIN>, which
// sends one details call and one list call for the issuer's bonds, shows every section from the
// answers as sent, asks the API again for another number of bonds and shows its amounts, keeps the
// section links in a bar on top while scrolling, and returns to the screener by Back. An ISIN outside
// the universe shows the not-found state. axe-core finds no violation on the page in either theme.
import AxeBuilder from '@axe-core/playwright';
import positionMiddle from './fixtures/position-middle.json' with { type: 'json' };
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

test('I-WEB-16: the row detail opens the bond page, which loads its details and the issuer’s bonds', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  // A table row on a desktop, a card's button on a phone: both open the same row detail
  await page.locator('.bond-row, .bond-card > button', { hasText: DETAIL_ISIN }).click();
  await page.getByRole('link', { name: 'View full details →' }).click();

  // The link carries the list it came from, here unfiltered (decision 0018)
  await expect(page).toHaveURL(`/?bond=${DETAIL_ISIN}&from=list`);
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

  await expect(page.getByRole('region', { name: 'Bond details' })).toContainText(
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
  await expect(flows.getByRole('row').nth(3)).toHaveText(
    'Total of these payments₹3,625.00₹1,00,000.00₹1,03,625.00',
  );
  // Decision 0012: the purchase rows follow the payments; "In plain words" is near the top (0013)
  await expect(flows.locator('.purchase-rows > div')).toHaveText([
    'You payabout ₹1,00,010.00',
    'Total you receive₹1,03,625.00',
    'You earn₹3,615.00',
  ]);
  await expect(page.getByRole('region', { name: 'In plain words' })).toContainText(
    'You get back more than you paid, by about ₹3,615.00.',
  );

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
  await expect(flows.getByRole('row').nth(1)).toHaveText(
    '15 Nov 2027Interest₹7,250.00₹0.00₹7,250.00',
  );
  await expect(flows.getByRole('row').nth(3)).toHaveText(
    'Total of these payments₹14,500.00₹4,00,000.00₹4,14,500.00',
  );
  await expect(flows.getByRole('heading', { level: 3, name: 'For 4 bonds' })).toBeVisible();
  await expect(flows.locator('.purchase-rows > div')).toHaveText([
    'You payabout ₹4,00,040.00',
    'Total you receive₹4,14,500.00',
    'You earn₹14,460.00',
  ]);
  await expect(page.getByRole('region', { name: 'In plain words' })).toContainText(
    'You get back more than you paid, by about ₹14,460.00.',
  );
  const quantities = traffic.calls
    .filter((call) => call.endpoint === 'bond')
    .map((call) => call.params.get('quantity'));
  expect(quantities).toEqual([null, '4']);
});

const LONG_NAME = 'NATIONAL BANK FOR AGRICULTURE AND RURAL DEVELOPMENT';

for (const width of [null, 360, 641] as const) {
  test(`I-WEB-16: the section links stay on top and jump below the bar${width === null ? '' : ` at ${width} px with a long name`}`, async ({
    page,
    baseURL,
  }) => {
    if (width !== null) {
      await page.setViewportSize({ width, height: 700 });
    }
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    const bar = page.getByRole('banner');
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Example Issuer 001 Limited');
    if (width !== null) {
      // The longest real issuer names; the bar's height must not grow with them
      await page.locator('.bond-head h1, .bond-bar-name').evaluateAll((nodes, name) => {
        for (const node of nodes) {
          node.textContent = name;
        }
      }, LONG_NAME);
    }
    const jumps = [
      ['Collateral', 'Security and collateral'],
      ['Cash flows', 'Cash flows'],
      ['Other bonds', 'Bonds from this issuer'],
    ] as const;
    for (const [link, name] of jumps) {
      await page
        .getByRole('navigation', { name: 'Sections' })
        .getByRole('link', { name: link, exact: true })
        .click();
      const heading = page.getByRole('heading', { level: 2, name });
      await expect(heading).toBeInViewport();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      const box = await bar.boundingBox();
      const top = await heading.boundingBox();
      expect(box).not.toBeNull();
      expect(top).not.toBeNull();
      if (box === null || top === null) {
        return;
      }
      expect(box.y).toBe(0);
      expect(top.y).toBeGreaterThanOrEqual(box.y + box.height);
    }
  });
}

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
    // No query by accessible name on a page axe scans: in Firefox, a named role query and an axe
    // scan of the same document crash the page (CI, PR #30); the sections are found by id instead
    await expect(page.locator('#bond-issuer')).toContainText('this bond');
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const width of [360, 641, 700] as const) {
  test(`I-WEB-16: axe-core finds no violation at ${width} px with a long name`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Example Issuer 001 Limited');
    await page.locator('.bond-head h1, .bond-bar-name').evaluateAll((nodes, name) => {
      for (const node of nodes) {
        node.textContent = name;
      }
    }, LONG_NAME);
    await expect(page.locator('#bond-details')).toContainText('IssuerExample Issuer 001 Limited');
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const width of [360, 1280] as const) {
  test(`I-WEB-16: each key figure's popover shows whole at ${width} px`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    const buttons = page.locator('.bond-key .info-button');
    await expect(buttons).toHaveCount(5);
    for (let index = 0; index < 5; index += 1) {
      await buttons.nth(index).click();
      const popover = page.locator('.bond-key .info-popover');
      await expect(popover).toBeInViewport({ ratio: 1 });
      // Nothing clips it: its last line is what a click at its foot would hit
      const hit = await popover.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(box.left + 8, box.bottom - 4));
      });
      expect(hit).toBe(true);
      await page.keyboard.press('Escape');
    }
  });
}

test('I-WEB-26: Previous and Next fit 360 px with 44 px targets', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}&from=list`,
    answer: (call) =>
      call.endpoint === 'position'
        ? { body: { ...positionMiddle, isin: DETAIL_ISIN, position: 12345, total: 12345 } }
        : undefined,
  });
  const links = page.locator('.bond-list-nav a');
  await expect(links).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    const box = await links.nth(index).boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
