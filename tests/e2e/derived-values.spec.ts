// I-WEB-19 (decision 0012; LLD 4.2, "Derived values: wording"): on the bond page, the How to buy
// card shows the price-age line (emphasised for the stale fixture), the matured line for the matured
// fixture and the thin-trading line, and the detail shows the outstanding face value with its basis
// line (part 1, W-3). The Cash flows section shows the purchase rows and "In plain words" for 1 and
// then 4 bonds from the 4-bond fixture, and the chart's statistics line for the bond and then the
// issuer (part 2, W-4); axe-core finds no violation in either theme. I-WEB-20: the null cases show
// the "not known" sentences and "Not on record", and no number the fixture did not send. Elements
// are found by id or class, never by accessible name, on pages axe scans (in Firefox the two
// together crash the page; LLD 4.2, "Keyboard and semantics").
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, FIXTURES, openScreener } from './mockApi';

/** The bonds of the derived-values fixtures. */
const PARTIAL = FIXTURES.bondDetailPartialRedemption.bond.isin;
const MATURED = FIXTURES.bondDetailMatured.bond.isin;
const STALE = FIXTURES.bondDetailStale.bond.isin;
const NO_FACE_VALUE = FIXTURES.bondDetailNoFaceValue.bond.isin;

/** CAVEAT is "In plain words" sentence 4, shown whenever the API sent youPay. */
const CAVEAT =
  'This uses the last traded price. The price you pay may differ, the seller may add interest built up since the last payment, and each payment goes to whoever holds the bond on its record date.';

/** NO_PRICE is "In plain words" sentence 1 without youPay. */
const NO_PRICE =
  'There is no trade price on record for this bond, so what you would pay today is not known.';

/** NO_PAYMENT is "In plain words" sentence 2 without youReceive and with no payment listed. */
const NO_PAYMENT =
  'No future payment of this bond is on record, so what you would receive is not known.';

/** PRICE_WARNING is what the price-age line adds when the API marks the price stale. */
const PRICE_WARNING =
  'The price may have changed since, so check the current price with your broker before you order.';

/** card returns the bond page's How to buy card. */
function card(page: Page): Locator {
  return page.locator('#bond-detail .how-to-buy');
}

/** faceValue returns the value of the detail's "Outstanding face value" field. */
function faceValue(page: Page): Locator {
  return page
    .locator('#bond-detail .detail-field')
    .filter({ has: page.locator('dt', { hasText: 'Outstanding face value' }) })
    .locator('dd');
}

/** purchaseRows returns the Cash flows section's purchase rows, each as its label and value. */
function purchaseRows(page: Page): Locator {
  return page.locator('#bond-cash-flows .purchase-rows > div');
}

/** plainWords returns the paragraphs of the bond page's "In plain words". */
function plainWords(page: Page): Locator {
  return page.locator('.bond-main .plain-words p');
}

/** openBond opens the bond page of `isin` on the mocked API. */
async function openBond(page: Page, baseURL: string | undefined, isin: string): Promise<void> {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${isin}` });
  await expect(card(page)).toBeVisible();
}

test('I-WEB-19: a stale, thinly traded price is emphasised and warned of', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, STALE);
  const priceAge = card(page).locator('.how-to-buy-price-age');
  await expect(priceAge).toHaveText(
    `Its last trade was on 1 Jul 2026 (150 days ago). ${PRICE_WARNING}`,
  );
  await expect(priceAge.locator('strong')).toHaveCount(1);
  await expect(priceAge).toHaveClass(/how-to-buy-note/);
  await expect(card(page).locator('.how-to-buy-thin')).toHaveText(
    'No units traded on BSE in the 3 months up to 27 Nov 2026. You may find few sellers when you buy, and few buyers when you sell.',
  );
  await expect(card(page).locator('.how-to-buy-matured')).toHaveCount(0);
  await expect(faceValue(page)).toHaveText(
    "₹1,000 per bondFrom the exchange's record of the last trade on 1 Jul 2026",
  );
});

test('I-WEB-19: a matured bond says so, with its full redemption', async ({ page, baseURL }) => {
  await openBond(page, baseURL, MATURED);
  await expect(card(page).locator('.how-to-buy-matured')).toHaveText(
    'This bond matured on 15 Oct 2026; it may no longer trade.',
  );
  await expect(card(page).locator('.how-to-buy-price-age')).toContainText(
    'Its last trade was on 12 Oct 2026 (47 days ago).',
  );
  await expect(card(page).locator('.how-to-buy-thin')).toHaveCount(0);
  await expect(faceValue(page)).toHaveText('₹0 per bondFully redeemed: due on 15 Oct 2026');
});

test('I-WEB-19: a recent price is shown plainly, with the part repayment', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, PARTIAL);
  const priceAge = card(page).locator('.how-to-buy-price-age');
  await expect(priceAge).toHaveText('Its last trade was on 27 Nov 2026 (1 day ago).');
  await expect(priceAge.locator('strong')).toHaveCount(0);
  await expect(priceAge).not.toHaveClass(/how-to-buy-note/);
  await expect(card(page).locator('.how-to-buy-matured, .how-to-buy-thin')).toHaveCount(0);
  await expect(faceValue(page)).toHaveText(
    '₹600 per bondAfter the part repayment due on 10 Jun 2026',
  );
  await expect(faceValue(page).locator('.detail-field-sub')).toHaveText(
    'After the part repayment due on 10 Jun 2026',
  );
});

for (const theme of ['light', 'dark'] as const) {
  for (const isin of [STALE, MATURED]) {
    test(`I-WEB-19: axe-core finds no violation on ${isin}'s lines in the ${theme} theme`, async ({
      page,
      baseURL,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await openBond(page, baseURL, isin);
      await expect(card(page).locator('.how-to-buy-note').first()).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test('I-WEB-19: the Cash flows show the purchase rows and plain words for 1, then 4 bonds', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, DETAIL_ISIN);
  await expect(page.locator('#bond-cash-flows .purchase-summary h3').first()).toHaveText(
    'For 1 bond',
  );
  await expect(purchaseRows(page)).toHaveText([
    'You payabout ₹1,00,010.00',
    'Total you receive₹1,03,625.00',
    'You earn₹3,615.00',
  ]);
  await expect(plainWords(page)).toHaveText([
    'Today, you pay about ₹1,00,010.00 for 1 bond, at the last traded price of ₹1,00,010.00 on 27 Nov 2026 (1 day ago).',
    'If you hold it until 15 Feb 2028, you receive ₹1,03,625.00 in all from the payments on record that are still due. Of that, ₹3,625.00 is interest and ₹1,00,000.00 is face value paid back.',
    'You get back more than you paid, by about ₹3,615.00.',
    CAVEAT,
  ]);

  await page.locator('#bond-cash-flows .row-quantity input').fill('4');
  await expect(page.locator('#bond-cash-flows .purchase-summary h3').first()).toHaveText(
    'For 4 bonds',
  );
  await expect(purchaseRows(page)).toHaveText([
    'You payabout ₹4,00,040.00',
    'Total you receive₹4,14,500.00',
    'You earn₹14,460.00',
  ]);
  await expect(plainWords(page)).toHaveText([
    'Today, you pay about ₹4,00,040.00 for 4 bonds, at the last traded price of ₹1,00,010.00 on 27 Nov 2026 (1 day ago).',
    'If you hold them until 15 Feb 2028, you receive ₹4,14,500.00 in all from the payments on record that are still due. Of that, ₹14,500.00 is interest and ₹4,00,000.00 is face value paid back.',
    'You get back more than you paid, by about ₹14,460.00.',
    CAVEAT,
  ]);
});

test('I-WEB-19: the chart states its statistics for the bond, then for the issuer', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, DETAIL_ISIN);
  const statistics = page.locator('#bond-trading .liquidity-statistics');
  await expect(statistics).toHaveText(
    'Since its first trade in this window on 31 Aug 2026, traded on 37 of 65 BSE market days. Longest stretch without a trade: 1 market day. Last trade: 26 Nov 2026.',
  );
  const trading = page.locator('#bond-trading');
  await trading.getByLabel('All 2 of the issuer’s bonds').check();
  await trading.getByLabel('Over').selectOption('12M');
  await trading.getByLabel('Bars').selectOption('MONTH');
  await expect(statistics).toHaveText(
    "Since the first trade of any of the issuer's bonds in this window on 1 Sep 2026, one or more of them traded on 41 of 64 BSE market days. Longest stretch without a trade: 4 market days. Last trade: 27 Nov 2026.",
  );
});

test('I-WEB-19: a matured bond with no payment listed still shows what the API sent', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, MATURED);
  await expect(page.locator('#bond-cash-flows')).toContainText('No future payment on record');
  await expect(purchaseRows(page)).toHaveText([
    'You payabout ₹1,000.50',
    'Total you receiveNot on record',
    'You earnNot on record',
  ]);
  await expect(plainWords(page)).toHaveText([
    'This bond matured on 15 Oct 2026; it may no longer trade.',
    'Today, you pay about ₹1,000.50 for 1 bond, at the last traded price of ₹1,000.50 on 12 Oct 2026 (47 days ago).',
    NO_PAYMENT,
    CAVEAT,
  ]);
});

test('I-WEB-19: a smaller return reads −₹ and "less than you paid", from youGetBack', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, PARTIAL);
  await expect(purchaseRows(page)).toHaveText([
    'You payabout ₹700.00',
    'Total you receive₹687.00',
    'You earn\u2212₹13.00',
  ]);
  await expect(plainWords(page)).toHaveText([
    'Today, you pay about ₹700.00 for 1 bond, at the last traded price of ₹700.00 on 27 Nov 2026 (1 day ago).',
    'If you hold it until 15 Feb 2028, you receive ₹687.00 in all from the payments on record that are still due. Of that, ₹87.00 is interest and ₹600.00 is face value paid back.',
    'You get back less than you paid, by about ₹13.00.',
    CAVEAT,
  ]);
});

test('I-WEB-19: the same return reads ₹0.00, and a total without its split has no split', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, STALE);
  await expect(purchaseRows(page)).toHaveText([
    'You payabout ₹1,000.00',
    'Total you receive₹1,000.00',
    'You earn₹0.00',
  ]);
  await expect(plainWords(page)).toHaveText([
    'Today, you pay about ₹1,000.00 for 1 bond, at the last traded price of ₹1,000.00 on 1 Jul 2026 (150 days ago).',
    'If you hold it until 1 Jul 2027, you receive ₹1,000.00 in all from the payments on record that are still due.',
    'You get back about what you paid.',
    CAVEAT,
  ]);
});

test('I-WEB-20: without a price, payments, face value or trades, nothing is made up', async ({
  page,
  baseURL,
}) => {
  await openBond(page, baseURL, NO_FACE_VALUE);
  await expect(faceValue(page)).toHaveText('Not on record');
  await expect(page.locator('#bond-cash-flows')).toContainText('No future payment on record');
  await expect(purchaseRows(page)).toHaveText([
    'You payNot on record: no trade price',
    'Total you receiveNot on record',
    'You earnNot on record',
  ]);
  await expect(plainWords(page)).toHaveText([NO_PRICE, NO_PAYMENT]);
  // The fixture sends no amount, so no purchase row or sentence holds a digit
  for (const text of [
    ...(await purchaseRows(page).allTextContents()),
    ...(await plainWords(page).allTextContents()),
  ]) {
    expect(text).not.toMatch(/[0-9]/);
  }
  await expect(page.locator('#bond-trading .liquidity-statistics')).toHaveText(
    'Not traded on any of the 66 BSE market days in this window.',
  );
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-19: axe-core finds no violation on the Cash flows for 4 bonds in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openBond(page, baseURL, DETAIL_ISIN);
    await page.locator('#bond-cash-flows .row-quantity input').fill('4');
    await expect(plainWords(page).first()).toContainText('for 4 bonds');
    await expect(page.locator('#bond-trading .liquidity-statistics')).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
