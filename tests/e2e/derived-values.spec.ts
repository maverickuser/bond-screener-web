// I-WEB-19 part 1 (decision 0012; LLD 4.2, "Derived values: wording"): on the bond page, the How to
// buy card shows the price-age line (emphasised for the stale fixture), the matured line for the
// matured fixture and the thin-trading line, and the detail shows the outstanding face value with
// its basis line, all as the fixtures send them; axe-core finds no violation in either theme. W-4
// adds the Cash flows cases. Elements are found by id or class, never by accessible name, on pages
// axe scans (in Firefox the two together crash the page; LLD 4.2, "Keyboard and semantics").
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { FIXTURES, openScreener } from './mockApi';

/** The bonds of three derived-values fixtures; W-4's I-WEB-20 uses the one without a face value. */
const PARTIAL = FIXTURES.bondDetailPartialRedemption.bond.isin;
const MATURED = FIXTURES.bondDetailMatured.bond.isin;
const STALE = FIXTURES.bondDetailStale.bond.isin;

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
