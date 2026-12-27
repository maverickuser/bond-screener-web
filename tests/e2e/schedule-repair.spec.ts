// I-WEB-29 and I-WEB-30 (decision 0021; LLD 4.2 "Schedule repair"): a repaired and a mismatched
// bond show their marks on the list, in the row's Cash flow and on the bond page, as sent; a mark
// opens by mouse, keyboard and tap without opening its row or card.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { FIXTURES, openScreener } from './mockApi';

const REPAIRED = FIXTURES.bondDetailRepaired;
const MISMATCH = FIXTURES.bondDetailMismatch;

/** open opens `path` with the list and the details of the two noted bonds answered. */
async function open(page: Page, origin: string, path = '/'): Promise<void> {
  await openScreener(page, origin, undefined, {
    path,
    answer: (call) => {
      if (call.endpoint === 'bonds') {
        return { body: FIXTURES.bondsSchedule };
      }
      const detail = [REPAIRED, MISMATCH].find((body) => body.bond.isin === call.isin);
      return call.endpoint === 'bond' && detail !== undefined ? { body: detail } : undefined;
    },
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-29: list marks and the row's Cash flow, in the ${theme} theme`, async ({
    page,
    baseURL,
    isMobile,
  }) => {
    test.skip(isMobile, 'the table layout');
    await page.emulateMedia({ colorScheme: theme });
    await open(page, originOf(baseURL));
    const rows = page.locator('.bond-row');
    await expect(rows.nth(1).locator('td.col-ytm .cell-main')).toHaveText('Not applicable');
    // One mark, though the schedule note has the same text (decision 0039)
    await expect(rows.nth(1).locator('td.col-ytm .info-button')).toHaveCount(1);
    const mark = rows.last().locator('td.col-ytm .info-button');
    const popover = rows.last().locator('.info-popover');

    await mark.click();
    await expect(popover).toContainText(MISMATCH.bond.scheduleNote.text);
    await expect(popover).toBeInViewport({ ratio: 1 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(mark).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(popover).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.detail-row')).toHaveCount(0);

    await rows.first().locator('.row-toggle').click();
    await page.locator('.row-cash-flow summary').click();
    const table = page.locator('.row-cash-table');
    await expect(table.locator('.repair-tag')).toHaveText(['Added', 'Corrected']);
    await expect(table).toContainText('NSDL lists ₹1,500.00 per bond');
    await expect(table.locator('tfoot')).toContainText('₹1,03,625.00');
  });

  test(`I-WEB-29: the bond page of a repaired bond, in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme });
    await open(page, originOf(baseURL), `/?bond=${REPAIRED.bond.isin}`);
    const flows = page.locator('#bond-cash-flows');
    await expect(page.locator('.bond-key > div').first()).toContainText('Schedule repaired');
    await expect(flows.locator('.repair-tag')).toHaveText(['Added', 'Corrected']);
    await expect(flows.locator('tfoot')).toContainText('₹1,03,625.00');
    await flows.locator('.repair .info-button').first().click();
    await expect(flows.locator('.info-popover')).toBeInViewport({ ratio: 1 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test("I-WEB-30: a tap opens a card's mark without opening the card, then the bond page's", async ({
  page,
  baseURL,
  isMobile,
}) => {
  test.skip(!isMobile, 'touch only');
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, originOf(baseURL));
  const card = page.locator('.bond-card').first();
  await expect(card.locator('.info-mark')).toHaveCount(1);
  const schedule = card.locator('.info-mark .info-button');

  await schedule.tap();
  await expect(card.locator('.info-popover')).toContainText(REPAIRED.bond.scheduleNote.text);
  await expect(card.locator(':scope > button')).toHaveAttribute('aria-expanded', 'false');
  // On touch the button itself is 44 px; its negative margins keep the line's height (decision 0041)
  const hit = await schedule.evaluate((button) => {
    button.scrollIntoView({ block: 'center' });
    const box = button.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    return (
      box.width >= 44 &&
      box.height >= 44 &&
      [box.left + 2, box.right - 2].every(
        (x) => button.ownerDocument.elementFromPoint(x, middle)?.closest('button') === button,
      )
    );
  });
  expect(hit).toBe(true);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await schedule.tap();
  await expect(card.locator('.info-popover')).toHaveCount(0);

  await page.goto(`/?bond=${REPAIRED.bond.isin}`);
  const first = page.locator('.bond-key > div').first();
  await first.getByRole('button', { name: /^Schedule repaired/ }).tap();
  await expect(first.locator('.info-popover')).toContainText(REPAIRED.bond.scheduleNote.text);
});
