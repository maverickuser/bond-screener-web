/// <reference lib="dom" />
// I-WEB-10 (LLD 4.2 Responsive; AC-19): rows are cards at 700 px and a table above it; the filters
// open as a drawer at 900 px, whose "Show N bonds" uses the facets total, and sit in the rail above
// it; at 360 px the page never scrolls horizontally. Runs on Chromium, WebKit (desktop and the
// `webkit-iphone` project's iPhone profile) and Firefox, with the page's clock fixed.
// The DOM library types the callbacks that run in the page (page.evaluate).
import { type Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { FIXTURES, openScreener } from './mockApi';

/** HEIGHT is the viewport height of every width tested. */
const HEIGHT = 800;

/** MATCHING is the facets fixture's match count, which "Show N bonds" shows. */
const MATCHING = FIXTURES.facets.totals.matching;

/**
 * horizontalOverflow returns how far the page scrolls sideways: the document's scroll width beyond
 * its client width, and the scroll offset left after asking the window to scroll right.
 */
async function horizontalOverflow(page: Page): Promise<{ extra: number; scrolledTo: number }> {
  return page.evaluate(() => {
    const root = document.documentElement;
    window.scrollTo(10_000, window.scrollY);
    const scrolledTo = window.scrollX;
    window.scrollTo(0, window.scrollY);
    return { extra: root.scrollWidth - root.clientWidth, scrolledTo };
  });
}

test('I-WEB-10: at 700 px rows are cards with labelled fields, and at 701 px a table', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 700, height: HEIGHT });
  await openScreener(page, originOf(baseURL));

  await expect(page.locator('.bond-card')).toHaveCount(FIXTURES.bondsPage1.items.length);
  await expect(page.getByRole('treegrid')).toHaveCount(0);
  const first = page.locator('.bond-card').first();
  await expect(first.locator('dt').first()).toBeVisible();
  await expect(first.getByRole('button')).toHaveAttribute('aria-expanded', 'false');

  await page.setViewportSize({ width: 701, height: HEIGHT });
  await expect(page.getByRole('treegrid')).toBeVisible();
  await expect(page.locator('.bond-card')).toHaveCount(0);
});

test('I-WEB-10: at 900 px the filters open as a drawer whose "Show N bonds" uses the facets total, and at 901 px sit in the rail', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 900, height: HEIGHT });
  await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row').first()).toBeVisible();

  await expect(page.getByRole('complementary', { name: 'Filters' })).toHaveCount(0);
  const button = page.getByRole('button', { name: 'Filters', exact: true });
  await expect(button).toHaveAttribute('aria-haspopup', 'dialog');
  await button.click();
  const drawer = page.getByRole('dialog', { name: 'Filters' });
  await expect(drawer).toHaveAttribute('aria-modal', 'true');
  await expect(drawer.getByRole('button', { name: 'AAA 12', exact: true })).toBeVisible();
  const show = drawer.getByRole('button', { name: `Show ${MATCHING} bonds`, exact: true });
  await expect(show).toBeVisible();
  await show.click();
  await expect(drawer).toHaveCount(0);
  await expect(button).toBeFocused();

  await page.setViewportSize({ width: 901, height: HEIGHT });
  await expect(page.getByRole('complementary', { name: 'Filters' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toHaveCount(0);
});

test('I-WEB-10: at 360 px nothing scrolls horizontally, with cards, an open detail, the drawer and grouped cards', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: HEIGHT });
  await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-card')).toHaveCount(FIXTURES.bondsPage1.items.length);
  expect(await horizontalOverflow(page)).toEqual({ extra: 0, scrolledTo: 0 });

  await page.locator('.bond-card').first().getByRole('button').click();
  await expect(page.locator('.bond-card').first().locator('.detail-field').first()).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual({ extra: 0, scrolledTo: 0 });

  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual({ extra: 0, scrolledTo: 0 });
  await page.getByRole('button', { name: 'Close filters' }).click();

  await page.getByRole('button', { name: 'Group by issuer' }).click();
  await expect(page.locator('.group-card')).toHaveCount(FIXTURES.groupsPage1.groups.length - 1);
  await page.locator('.group-card > button').first().click();
  await expect(page.locator('.group-more button')).toBeVisible();
  expect(await horizontalOverflow(page)).toEqual({ extra: 0, scrolledTo: 0 });
});
