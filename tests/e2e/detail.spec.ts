// I-WEB-06 (LLD 4.2; AC-13): a bond row opens and closes its detail by a click on the row, or Enter
// and Space on its first-cell button, in
// the table and as a card, with no API call; a bond with a recorded default shows the "Default on
// record" tag in the list and names the agency rating it D in the detail, whatever its lead rating;
// a group row shows its default count. The page's clock is fixed.
import { type Locator, type Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { DEFAULT_ISIN, openScreener } from './mockApi';

/** FIRST_ISIN is the first bond of page 1: ICRA rates it AA+, with no default on record. */
const FIRST_ISIN = 'INE001T07001';

/** field returns the detail's value for a label. */
function field(detail: Locator, label: string): Locator {
  const term = detail.page().locator('dt').getByText(label, { exact: true });
  return detail.locator('.detail-field').filter({ has: term }).locator('dd');
}

/** rowOf returns the bond row of an ISIN. */
function rowOf(page: Page, isin: string): Locator {
  return page.locator('.bond-row', { hasText: isin });
}

/** toggleOf returns the disclosure button in the first cell of an ISIN's bond row. */
function toggleOf(page: Page, isin: string): Locator {
  return rowOf(page, isin).locator('td').first().getByRole('button');
}

for (const how of ['click', 'Enter', 'Space'] as const) {
  test(`I-WEB-06: ${how} on a bond row opens its detail with the AC-13 fields and ${how} again closes it, with no API call`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL));
    const row = rowOf(page, FIRST_ISIN);
    const toggle = toggleOf(page, FIRST_ISIN);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    /** operate opens or closes the detail the test's way. */
    const operate = async (): Promise<void> => {
      if (how === 'click') {
        await row.click();
      } else {
        await toggle.focus();
        await page.keyboard.press(how === 'Enter' ? 'Enter' : ' ');
      }
    };

    await operate();

    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const detailId = (await toggle.getAttribute('aria-controls')) ?? '';
    const detail = page.locator(`[id="${detailId}"]`);
    await expect(detail).toBeVisible();
    for (const [label, value] of [
      ['ISIN', FIRST_ISIN],
      ['BSE scrip code', '950001'],
      ['Rating', 'AA+'],
      ['Rating agency', 'ICRA'],
      ['Rating date', '8 Jun 2026'],
      ['Outlook', 'Stable'],
      ['Security', 'Secured'],
      ['Repayment priority', 'Senior'],
      ['Issuer type', 'Government/PSU'],
      ['Last-day volume', '2'],
      ['Last price date', '27 Nov 2026'],
      ['Price of one bond', '₹1,00,010.00'],
      ['Face value', '₹1,00,000'],
      ['Income per ₹1 lakh face value / yr', '₹7,250.00'],
      ['BSE short name', '1EXL28'],
      ['Industry', 'Housing Finance Company'],
      ['Tax treatment', 'Taxable'],
      ["Issuer's shares", 'Shares not listed'],
    ] as const) {
      await expect(field(detail, label)).toHaveText(value);
    }
    // List rows carry no outstanding face value; the bond page shows it (decision 0012)
    await expect(detail).not.toContainText('Outstanding');
    await expect(
      detail.getByRole('table', { name: "Every agency's current rating" }),
    ).toBeVisible();
    await expect(detail).not.toContainText('Default on record');
    if (how !== 'click') {
      await expect(toggle).toBeFocused();
    }

    await operate();

    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.bond-detail')).toHaveCount(0);
    expect(traffic.calls.map((call) => call.endpoint)).toEqual(['bonds', 'facets']);
  });
}

test('I-WEB-06: several details may be open at once, each closed on its own', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL));
  await rowOf(page, FIRST_ISIN).click();
  await rowOf(page, DEFAULT_ISIN).click();
  await expect(page.locator('.bond-detail')).toHaveCount(2);

  await rowOf(page, FIRST_ISIN).click();

  await expect(page.locator('.bond-detail')).toHaveCount(1);
  await expect(toggleOf(page, DEFAULT_ISIN)).toHaveAttribute('aria-expanded', 'true');
});

test('I-WEB-06: a bond with a recorded default shows the tag in the list and names the agency rating it D in the detail, though its lead rating is AAA', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL));
  const row = rowOf(page, DEFAULT_ISIN);
  await expect(page.locator('.tag-default')).toHaveCount(1);
  await expect(row.locator('.tag-default')).toHaveText('Default on record');
  await expect(row.locator('td.col-rating')).toHaveText('AAA · CRISIL');

  await row.click();

  const detail = page.locator('.bond-detail');
  await expect(field(detail, 'Rating')).toHaveText('AAA');
  await expect(field(detail, 'Rating agency')).toHaveText('CRISIL');
  await expect(detail.locator('.detail-default')).toHaveText(
    /Default on record\s*ICRA rates this bond D/,
  );
  const ratings = detail.getByRole('table', { name: "Every agency's current rating" });
  await expect(ratings.locator('tbody tr')).toHaveCount(2);
  await expect(ratings.locator('tbody tr').nth(1)).toContainText('ICRA');
  await expect(ratings.locator('tbody tr').nth(1)).toContainText('D');
});

test('I-WEB-06: as a card at 360 px, the bond button opens and closes the detail by click, Enter and Space', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openScreener(page, originOf(baseURL));
  // The card's own button; the open detail adds the Cash flow section's buttons.
  const card = page.locator('.bond-card', { hasText: DEFAULT_ISIN }).locator(':scope > button');
  await expect(card).toHaveAttribute('aria-expanded', 'false');
  await expect(card).toContainText('Default on record');

  await card.click();
  await expect(card).toHaveAttribute('aria-expanded', 'true');
  const detail = page.locator(`[id="${(await card.getAttribute('aria-controls')) ?? ''}"]`);
  await expect(detail).toContainText('ICRA rates this bond D');
  await card.press('Enter');
  await expect(card).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.bond-detail')).toHaveCount(0);
  await card.press(' ');
  await expect(card).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.bond-detail')).toHaveCount(1);
});

test('I-WEB-06: a group row shows the API count of bonds with a default on record, and none when it is 0', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL));
  await page.getByRole('button', { name: 'Group by issuer' }).click();

  await expect(page.locator('.group-row', { hasText: 'Example Finance Limited' })).toContainText(
    'Example Finance Limited 6 bonds 2 with a default on record',
  );
  await expect(
    page.locator('.group-row', { hasText: 'Example Group Bank Limited' }),
  ).not.toContainText('default on record');
});
