// I-WEB-22 (decision 0017; LLD 4.2, "Yield: wording"): the bond page shows the YTM first among the
// key figures with its price date and, in Bond details, the street and average-price yields, the
// settlement date, the accrued interest and the price with accrued interest, all as the fixture
// sent them. Fixtures whose yield is OUT_OF_RANGE, MISSING_FUTURE_AMOUNTS or NOT_YET_COMPUTED show
// the short text and the long text in the popover, never a number. The stale fixture says its price
// is old. axe-core finds no violation in either theme. I-WEB-23 (the list's YTM column) follows the bond page tests.
// Elements are found by class or id, never by accessible name, on pages axe scans (in Firefox the two
// together crash the page; LLD 4.2, "Keyboard and semantics").
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { callsSince, expect, originOf, test, urlSearch } from './helpers';
import { DETAIL_ISIN, FIXTURES, openScreener } from './mockApi';

/** NONE is a figure the API sends without a number, for `reason`. */
function none(reason: string) {
  return { value: null, percent: null, reason };
}

/** missingAmounts is the main fixture whose yield is unavailable: NSDL's amounts are not all in. */
const MISSING_AMOUNTS = {
  ...FIXTURES.bondDetail,
  yieldToMaturity: {
    ...FIXTURES.bondDetail.yieldToMaturity,
    status: 'UNAVAILABLE',
    reason: 'MISSING_FUTURE_AMOUNTS',
    settlementDate: null,
    accruedInterest: null,
    dirtyPrice: null,
    vwapPrice: null,
    streetYieldCompounding: null,
    xirr: none('MISSING_FUTURE_AMOUNTS'),
    streetYield: none('MISSING_FUTURE_AMOUNTS'),
    vwapYield: none('MISSING_FUTURE_AMOUNTS'),
  },
};

/** open opens the bond page of `isin`, answering its details with `body` when one is given. */
async function openBond(page: Page, origin: string, isin: string, body?: unknown): Promise<void> {
  await openScreener(page, origin, undefined, {
    path: `/?bond=${isin}`,
    ...(body === undefined
      ? {}
      : {
          answer: (call) => (call.endpoint === 'bond' && call.isin === isin ? { body } : undefined),
        }),
  });
  await expect(page.locator('.bond-key')).toBeVisible();
}

test('I-WEB-22: the YTM is the first key figure with its price date, and the details rows follow', async ({
  page,
  baseURL,
}) => {
  await openBond(page, originOf(baseURL), DETAIL_ISIN);

  const first = page.locator('.bond-key > div').first();
  await expect(first.locator('dt')).toContainText('YTM');
  await expect(first.locator('dd')).toHaveText('7.69%Price of 27 Nov 2026');
  const details = page.locator('#bond-details');
  await expect(details).toContainText('Street yield (quarterly compounding)7.51%');
  await expect(details).toContainText("Yield on the day's average price7.62%");
  await expect(details).toContainText('Settlement date30 Nov 2026');
  await expect(details).toContainText('Accrued interest₹1,812.5');
  await expect(details).toContainText('Price with accrued interest₹1,01,822.5');
});

test('I-WEB-22: an old price is named on the YTM, and a street yield without a pattern says why', async ({
  page,
  baseURL,
}) => {
  await openBond(page, originOf(baseURL), FIXTURES.bondDetailStale.bond.isin);

  const first = page.locator('.bond-key > div').first();
  await expect(first.locator('dd')).toHaveText('8.12%Price of 1 Jul 2026, 150 days ago');
  await expect(first.locator('dd strong')).toHaveText('Price of 1 Jul 2026, 150 days ago');
  const details = page.locator('#bond-details');
  await expect(details).toContainText('Street yieldIrregular payments');
  await expect(details).toContainText('The payments are not at a regular interval');
});

for (const [name, isin, body, short, long] of [
  [
    'OUT_OF_RANGE',
    FIXTURES.bondDetailQuantity4.bond.isin,
    FIXTURES.bondDetailQuantity4,
    'Unusual price',
    'This price gives a yield outside the range shown',
  ],
  [
    'MISSING_FUTURE_AMOUNTS',
    DETAIL_ISIN,
    MISSING_AMOUNTS,
    'Not yet published',
    'Not yet published by NSDL: some future payment amounts are missing',
  ],
  [
    'NOT_YET_COMPUTED',
    FIXTURES.bondDetailPartialRedemption.bond.isin,
    FIXTURES.bondDetailPartialRedemption,
    'Not yet worked out',
    'This yield has not been worked out yet.',
  ],
] as const) {
  test(`I-WEB-22: ${name} shows its short text and a long popover, never a number`, async ({
    page,
    baseURL,
  }) => {
    await openBond(page, originOf(baseURL), isin, body);

    const first = page.locator('.bond-key > div').first();
    await expect(first.locator('dd')).toHaveText(short);
    await expect(first).not.toContainText('%');
    await first.locator('.info-button').click();
    await expect(first.locator('.info-popover')).toContainText(long);
    await expect(first.locator('.info-popover .info-example')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(
      page.locator('#bond-details .detail-field', { hasText: 'Street yield' }),
    ).toContainText(short);
  });
}

for (const theme of ['light', 'dark'] as const) {
  for (const [name, isin, body] of [
    ['an available yield', DETAIL_ISIN, undefined],
    ['an unusual price', FIXTURES.bondDetailQuantity4.bond.isin, FIXTURES.bondDetailQuantity4],
    ['an old price', FIXTURES.bondDetailStale.bond.isin, undefined],
  ] as const) {
    test(`I-WEB-22: axe-core finds no violation with ${name} in the ${theme} theme`, async ({
      page,
      baseURL,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await openBond(page, originOf(baseURL), isin, body);
      await expect(page.locator('#bond-details')).toContainText('Street yield');
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

/** YTM_TEXTS maps a reason in the list fixture to the short text the column must show. */
const YTM_TEXTS: Readonly<Record<string, string>> = {
  OUT_OF_RANGE: 'Unusual price',
  MISSING_FUTURE_AMOUNTS: 'Not yet published',
  NOT_YET_COMPUTED: 'Not yet worked out',
};

test("I-WEB-23: the YTM column shows the fixture's percents and reasons in the API's order, and its header sorts", async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row')).toHaveCount(50);

  const expected = FIXTURES.bondsPage1.items.map((item) =>
    item.ytm.percent === null
      ? (YTM_TEXTS[item.ytm.reason ?? ''] ?? 'Not on record')
      : `${item.ytm.percent.toFixed(2)}%`,
  );
  const column = page.locator('.bond-row td.col-ytm');
  await expect(column).toHaveText(expected);

  const header = page.locator('th.col-ytm');
  await header.getByRole('button', { name: 'YTM', exact: true }).click();
  await expect.poll(() => callsSince(traffic, 2)).toEqual(['bonds sort=ytm']);
  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(page.getByLabel('Sort by')).toHaveValue('ytm');
  await expect(column).toHaveText(expected);

  await header.getByRole('button', { name: 'YTM', exact: true }).click();
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual(['bonds sort=ytm', 'bonds order=asc&sort=ytm']);
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(page.getByLabel('Sort by').locator('option:checked')).toHaveText('YTM low to high');
  await expect.poll(() => urlSearch(page)).toBe('order=asc&sort=ytm');
});

test('I-WEB-23: a link with sort=ytm opens sorted by YTM, and at 700 px the card shows "YTM"', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 700, height: 900 });
  const traffic = await openScreener(page, originOf(baseURL), undefined, { path: '/?sort=ytm' });

  await expect(page.locator('.bond-card')).toHaveCount(FIXTURES.bondsPage1.items.length);
  expect(callsSince(traffic, 0)).toContain('bonds sort=ytm');
  await expect(page.getByLabel('Sort by')).toHaveValue('ytm');
  const first = page.locator('.bond-card').first();
  await expect(first.locator('dt', { hasText: /^YTM$/ })).toBeVisible();
  await expect(first.locator('dd').nth(4)).toHaveText('6.53%');
});

const TOO_CLOSE_SHORT = 'Too close to maturity';
const TOO_CLOSE_LONG =
  'This bond matures within about 3 months of this price, so even a tiny price difference swings the yearly yield widely; no yield is shown.';

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-28: the list says "Too close to maturity" in the API's order, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openScreener(page, originOf(baseURL), undefined, {
      answer: (call) => (call.endpoint === 'bonds' ? { body: FIXTURES.bondsTooClose } : undefined),
    });

    await expect(page.locator('.bond-row td.col-ytm')).toHaveText([
      '6.66%',
      '6.53%',
      TOO_CLOSE_SHORT,
    ]);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test(`I-WEB-28: the bond page shows the short and long text and no number, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    const body = FIXTURES.bondDetailTooClose;
    await openBond(page, originOf(baseURL), body.bond.isin, body);

    const first = page.locator('.bond-key > div').first();
    await expect(first.locator('dd')).toHaveText(TOO_CLOSE_SHORT);
    await expect(first).not.toContainText('%');
    await first.locator('.info-button').click();
    await expect(first.locator('.info-popover')).toContainText(TOO_CLOSE_LONG);
    await page.keyboard.press('Escape');
    for (const label of ['Street yield', "Yield on the day's average price"]) {
      const field = page.locator('#bond-details .detail-field', { hasText: label });
      await expect(field).toContainText(TOO_CLOSE_SHORT);
      await expect(field).toContainText(TOO_CLOSE_LONG);
      await expect(field).not.toContainText('%');
    }
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-31: a bond with no payment schedule says "Not applicable", in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    const items = FIXTURES.bondsTooClose.items.map((item) => ({
      ...item,
      ytm: none('NO_CASH_FLOWS'),
    }));
    await openScreener(page, originOf(baseURL), undefined, {
      answer: (call) =>
        call.endpoint === 'bonds' ? { body: { ...FIXTURES.bondsTooClose, items } } : undefined,
    });
    const row = page.locator('.bond-row').last();
    const mark = row.locator('td.col-ytm .info-button');
    const popover = row.locator('.info-popover');
    await expect(row.locator('td.col-ytm .cell-main')).toHaveText('Not applicable');

    await mark.click();
    await expect(popover).toContainText('NSDL lists no upcoming payment schedule');
    await expect(popover).toBeInViewport({ ratio: 1 });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(mark).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(popover).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Space');
    await expect(popover).toBeVisible();
    await expect(page.locator('.detail-row')).toHaveCount(0);
  });

  test(`I-WEB-31: the bond page says "Not applicable" with its reason, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    const body = {
      ...FIXTURES.bondDetailTooClose,
      yieldToMaturity: {
        ...FIXTURES.bondDetailTooClose.yieldToMaturity,
        reason: 'NO_CASH_FLOWS',
        xirr: none('NO_CASH_FLOWS'),
        streetYield: none('NO_CASH_FLOWS'),
        vwapYield: none('NO_CASH_FLOWS'),
      },
    };
    await openBond(page, originOf(baseURL), body.bond.isin, body);
    const first = page.locator('.bond-key > div').first();
    await expect(first.locator('dd')).toContainText('Not applicable');
    await first.locator('dd .info-button').click();
    await expect(first.locator('dd .info-popover')).toContainText(
      "so a yield can't be worked out.",
    );
    await expect(first.locator('dd .info-popover')).toBeInViewport({ ratio: 1 });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
