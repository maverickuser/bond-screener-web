/// <reference lib="dom" />
// I-WEB-11 (LLD 4.2 Themes, Keyboard and semantics, Footer; AC-20): axe-core finds no violation,
// colour contrast included, in the light and the dark theme, across the page's states (the table
// with an open detail, an expanded issuer group with its "Show more bonds" row, the cards, the
// drawer, a popover, the columns menu, the error, empty and stale states); Tab reaches every control
// of the wide page and of the narrow page and its drawer, and the controls work from the keyboard;
// the footer says "Not investment advice." The page's clock is fixed. No axe rule is disabled.
// The DOM library types the callbacks that run in the page (page.evaluate).
import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { FIXTURES, isFirstPage, openScreener, type OpenOptions } from './mockApi';

/** THEMES are the two palettes, chosen as the system setting picks them (prefers-color-scheme). */
const THEMES = ['light', 'dark'] as const;

/**
 * axeViolations runs axe-core on the whole page with its default rules (WCAG 2.x A and AA, colour
 * contrast and best practices) and returns each violation as "rule: target", empty when clean.
 */
async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id}: ${node.target.join(' ')}`),
  );
}

/** open fixes the clock, mocks the API with `options` and opens the screener in `theme`. */
async function open(
  page: Page,
  baseURL: string | undefined,
  theme: (typeof THEMES)[number],
  options: OpenOptions = {},
): Promise<void> {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await openScreener(page, originOf(baseURL), undefined, options);
}

for (const theme of THEMES) {
  test(`I-WEB-11: axe finds no violation in the ${theme} theme: the table with an open detail, an expanded group, a popover and the columns menu`, async ({
    page,
    baseURL,
  }) => {
    await open(page, baseURL, theme);
    await expect(page.locator('.bond-row')).toHaveCount(50);
    await page.locator('.bond-row').first().click();
    await expect(page.locator('.detail-row')).toHaveCount(1);
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Group by issuer' }).click();
    await page.locator('.group-row').first().click();
    await expect(page.locator('.group-more button')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page
      .getByRole('button', { name: /^About / })
      .first()
      .click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Columns' }).click();
    await expect(page.getByRole('dialog', { name: 'Columns' })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });

  test(`I-WEB-11: axe finds no violation in the ${theme} theme: cards, an open card detail, grouped cards and the drawer at 360 px`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, baseURL, theme);
    await page.locator('.bond-card > button').first().click();
    await expect(page.locator('.bond-card .detail-field').first()).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Group by issuer' }).click();
    await page.locator('.group-card > button').first().click();
    await expect(page.locator('.group-more button')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });

  test(`I-WEB-11: axe finds no violation in the ${theme} theme: the stale banner, the empty state and the error state`, async ({
    page,
    baseURL,
  }) => {
    // 13 days after the fixtures' latest trade date, so the stale banner shows; nothing matches.
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await openScreener(page, originOf(baseURL), new Date('2026-12-10T06:00:00Z'), {
      answer: (call) =>
        call.endpoint === 'facets'
          ? { body: FIXTURES.facetsEmpty }
          : isFirstPage(call)
            ? { body: FIXTURES.bondsEmpty }
            : undefined,
    });
    await expect(page.getByRole('note')).toBeVisible();
    await expect(page.getByText('No bonds match all of these')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.goto('about:blank');
    await open(page, baseURL, theme, { answer: () => ({ status: 500 }) });
    await expect(page.getByText('Could not load the bonds.')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
}

/**
 * TABBABLE selects the elements that must be Tab stops, before visibility and inertness: every
 * enabled native control and link, whatever its tabindex (so a control taken out of the Tab order
 * is reported), the bond and group rows (LLD 4.2), and anything else given a tabindex of 0 or more.
 */
const TABBABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), .bond-row, .group-row, [tabindex]:not([tabindex="-1"])';

/**
 * tabKey returns the key that moves focus to every control: Tab, except in WebKit on macOS, where
 * Tab skips buttons and links unless the system's Full Keyboard Access is on and Option+Tab is the
 * platform's key for every control (as in Safari). WebKit on Linux, as in CI, uses Tab.
 */
function tabKey(browserName: string): string {
  return browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

/**
 * tabThrough presses `key` until focus comes back to an element it already reached (the drawer wraps)
 * or leaves the page, marking each focused element with `data-reached`; it returns how many stops.
 */
async function tabThrough(page: Page, key: string, limit = 400): Promise<number> {
  let stops = 0;
  for (; stops < limit; stops += 1) {
    await page.keyboard.press(key);
    const fresh = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!(focused instanceof HTMLElement) || focused === document.body) {
        return false;
      }
      if (focused.dataset['reached'] === 'yes') {
        return false;
      }
      focused.dataset['reached'] = 'yes';
      return true;
    });
    if (!fresh) {
      break;
    }
  }
  return stops;
}

/**
 * unreached returns the visible, non-inert Tab stops inside `scope` that Tab never focused, each
 * as its tag and accessible text, empty when every control was reached.
 */
async function unreached(page: Page, scope: string): Promise<string[]> {
  return page.evaluate(
    ([selector, within]) =>
      [...document.querySelectorAll<HTMLElement>(`${within} :is(${selector})`)]
        .filter(
          (element) =>
            element.closest('[inert]') === null &&
            element.getClientRects().length > 0 &&
            getComputedStyle(element).visibility !== 'hidden' &&
            element.dataset['reached'] !== 'yes',
        )
        .map(
          (element) =>
            `${element.tagName.toLowerCase()} "${(element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 60)}"`,
        ),
    [TABBABLE, scope] as const,
  );
}

/** SHORT_LIST answers the first bonds page with five bonds and no next page, to keep Tab short. */
const SHORT_LIST: OpenOptions = {
  answer: (call) =>
    isFirstPage(call) && !call.params.has('groupBy')
      ? {
          body: {
            ...FIXTURES.bondsPage1,
            items: FIXTURES.bondsPage1.items.slice(0, 5),
            nextToken: null,
          },
        }
      : undefined,
};

test('I-WEB-11: Tab reaches every control of the wide page, and a bond row and a group row work from the keyboard', async ({
  page,
  baseURL,
  browserName,
}) => {
  await open(page, baseURL, 'light', SHORT_LIST);
  await expect(page.locator('.bond-row')).toHaveCount(5);

  const stops = await tabThrough(page, tabKey(browserName));
  expect(stops).toBeGreaterThan(30);
  expect(await unreached(page, 'body')).toEqual([]);

  const row = page.locator('.bond-row').first();
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press(' ');
  await expect(row).toHaveAttribute('aria-expanded', 'false');

  await page.getByRole('button', { name: 'Group by issuer' }).focus();
  await page.keyboard.press('Enter');
  const group = page.locator('.group-row').first();
  await group.focus();
  await page.keyboard.press(' ');
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.group-more button')).toBeVisible();
  await page.locator('.group-more button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.group-more')).toHaveCount(0);
});

test('I-WEB-11: at 360 px Tab reaches every control of the page, and of the drawer opened from the keyboard', async ({
  page,
  baseURL,
  browserName,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page, baseURL, 'dark', SHORT_LIST);
  await expect(page.locator('.bond-card')).toHaveCount(5);

  await tabThrough(page, tabKey(browserName));
  expect(await unreached(page, 'body')).toEqual([]);

  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  await filters.focus();
  await page.keyboard.press('Enter');
  const drawer = page.getByRole('dialog', { name: 'Filters' });
  await expect(page.getByRole('button', { name: 'Close filters' })).toBeFocused();
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>('[role="dialog"] button')
      ?.setAttribute('data-reached', 'yes');
  });
  await tabThrough(page, tabKey(browserName));
  expect(await unreached(page, '.filter-drawer')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(filters).toBeFocused();
});

test('I-WEB-11: the footer says "Not investment advice." with its data note', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, 'light');

  await expect(page.getByRole('contentinfo')).toHaveText(
    'Not investment advice. Data is shown as recorded and may be incomplete or out of date.',
  );
});
