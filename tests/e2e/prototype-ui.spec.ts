// I-WEB-15 (decision 0003; LLD 4.2 "Glossary", "Rating pill", "Row detail"): the header's glossary
// opens a modal that holds focus, closes by Esc and returns focus, and axe finds no violation with
// it open in either theme, in every browser; the start note shows under the title; the rating column shows a pill
// tinted by grade; the bond page, not the row detail, starts with the How to buy card (decision
// 0008). No axe rule is disabled.
import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

/** axeViolations runs axe-core with its default rules and returns each violation as "rule: target". */
async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}: ${node.target.join(' ')}`),
  );
}

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-15: the glossary opens as a modal, holds focus and closes by Esc in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await openScreener(page, originOf(baseURL));
    const button = page.getByRole('button', { name: 'New to bonds? Learn the terms' });

    await button.click();
    const dialog = page.getByRole('dialog', { name: 'Bond terms in plain words' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(dialog.locator('dt')).toHaveCount(12);

    await page.keyboard.press('Tab');
    await expect(dialog.locator('.glossary-terms')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-15: axe-core finds no violation with the glossary open in the ${theme} theme`, async ({
    page,
    baseURL,
  }) => {
    // Elements are found by class, never by accessible name: in Firefox a role query by name and
    // an axe scan of the same document crash the page (tech-debt.md), which is why this scan was
    // once skipped there. It now runs in every browser.
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await openScreener(page, originOf(baseURL));
    await page.locator('.site-title button').click();
    await expect(page.locator('.glossary dt')).toHaveCount(12);
    expect(await axeViolations(page)).toEqual([]);
  });
}

test('I-WEB-15: the start note and rating pills show in the list, and How to buy on the bond page only', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL));

  await expect(page.locator('.notice-info')).toContainText('Start with 1 bond.');
  await expect(page.locator('.bond-row').first().locator('.rating-pill')).toHaveCount(1);
  await expect(page.locator('.bond-row .rating-pill').first()).toHaveClass(
    /^rating-pill rating-pill-(aaa|aa|a|bbb|low|none)$/,
  );

  // The row detail has no How to buy card (decision 0008); its View full details link opens the
  // bond page, which starts with it
  await page.locator('.bond-row', { hasText: DETAIL_ISIN }).click();
  await expect(page.locator('.bond-detail')).toBeVisible();
  await expect(page.getByRole('region', { name: 'How to buy' })).toHaveCount(0);
  await page.getByRole('link', { name: 'View full details →' }).click();
  const card = page.getByRole('region', { name: 'How to buy' });
  await expect(card).toContainText('Listed bond. Buy it on the exchange through your broker.');
  await expect(card).toContainText('place a limit order');
  await expect(card.getByRole('button', { name: 'Copy ISIN' })).toBeVisible();
});

test('I-WEB-15: a closed filter section shows an arrow, and its info popover stays on screen', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL));
  const button = page.locator('.rail-section > .info > .info-button').first();
  await button.click();
  const popover = page.locator('.rail-section > .info > .info-popover');
  const box = await popover.boundingBox();
  const rail = await page.locator('.rail-column').boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(rail?.x ?? 0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
    (rail?.x ?? 0) + (rail?.width ?? 0),
  );
  const arrow = await page
    .locator('.rail-section summary')
    .first()
    .evaluate((element) => getComputedStyle(element, '::before').content);
  expect(arrow).toContain('▸');
});
