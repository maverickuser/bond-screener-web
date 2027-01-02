// I-WEB-11 (LLD 4.2 Themes, Keyboard and semantics, Footer; AC-20): axe-core finds no violation,
// colour contrast included, in the light and the dark theme, across the page's states (the table
// with an open detail, an expanded issuer group with its "Show more bonds" row, a group's loading
// and error lines, the cards, the drawer, a popover, the columns menu, the error, empty and stale
// states); Tab reaches every control of the wide page and of the narrow page and its drawer, with a
// group expanded too, and the controls work from the keyboard; the footer says "Not investment
// advice." The page's clock is fixed. No axe rule is disabled.
import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { expect, originOf, test } from './helpers';
import { FIXTURES, heldInTurn, isFirstPage, openScreener, type OpenOptions } from './mockApi';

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
    // Four axe runs over 50 rows can take longer than the default 30 s in Firefox on a slow CI runner
    test.setTimeout(90_000);
    await open(page, baseURL, theme);
    await expect(page.locator('.bond-row')).toHaveCount(50);
    await page.locator('.bond-row .row-toggle').first().click();
    await expect(page.locator('.detail-row')).toHaveCount(1);
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Group by issuer' }).click();
    await page.locator('.group-row .row-toggle').first().click();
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

    await page.getByRole('button', { name: 'View', exact: true }).click();
    await page.getByRole('button', { name: 'Group by issuer' }).click();
    await page.locator('.group-card > button').first().click();
    await expect(page.locator('.group-more button')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    // Located without its accessible name: in Playwright's Firefox, reading a dialog's
    // `ariaLabelledByElements` from Playwright's isolated world (getByRole with a name) and then from
    // the page (axe) crashes the page. axe's aria-dialog-name checks the drawer's name instead.
    const drawer = page.locator('.filter-drawer[role="dialog"]');
    await expect(drawer).toBeVisible();
    // Its name is "Filters", read from attributes and text only: aria-labelledby names the id of a
    // visible element whose text is "Filters".
    const titleId = (await drawer.getAttribute('aria-labelledby')) ?? '';
    expect(titleId).toMatch(/^\S+$/);
    const title = page.locator(`[id="${titleId}"]`);
    await expect(title).toBeVisible();
    await expect(title).toHaveText('Filters', { useInnerText: true });
    expect(await axeViolations(page)).toEqual([]);
  });

  test(`I-WEB-11: axe finds no violation in the ${theme} theme: the stale banner, the empty state and the error state`, async ({
    page,
    baseURL,
  }) => {
    // The API marks the data 13 days old and stale, so the stale banner shows; nothing matches.
    const age = { latestTradeAgeDays: 13, stale: true };
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await openScreener(page, originOf(baseURL), undefined, {
      answer: (call) =>
        call.endpoint === 'facets'
          ? { body: { ...FIXTURES.facetsEmpty, ...age } }
          : isFirstPage(call)
            ? { body: { ...FIXTURES.bondsEmpty, ...age } }
            : undefined,
    });
    await expect(page.locator('.notice-warn')).toBeVisible();
    await expect(page.getByText('No bonds match all of these')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);

    await page.goto('about:blank');
    await open(page, baseURL, theme, { answer: () => ({ status: 500 }) });
    await expect(page.getByText('Could not load the bonds.')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("I-WEB-11: axe finds no violation on an expanded group's loading line and its error line with Retry", async ({
  page,
  baseURL,
}) => {
  const isGroupCall = (call: { readonly params: URLSearchParams }): boolean =>
    call.params.has('group');
  const held = heldInTurn(isGroupCall, [{ status: 500 }]);
  await open(page, baseURL, 'light', { answer: held.answer });
  await page.getByRole('button', { name: 'Group by issuer' }).click();
  await page.locator('.group-row .row-toggle').first().click();

  await expect(page.getByText('Loading bonds…')).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);

  held.release();
  const line = page.locator('.group-status');
  await expect(line).toHaveText("Could not load this issuer's bonds. Retry");
  await expect(line.getByRole('button', { name: 'Retry' })).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});

/**
 * TABBABLE selects the elements that must be Tab stops, before visibility and inertness: every
 * enabled native control and link, whatever its tabindex (so a control taken out of the Tab order,
 * such as a row's button or "Show more bonds", is reported), and anything else given a tabindex of
 * 0 or more.
 */
const TABBABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * restartWalk removes the marks of an earlier Tab walk and focuses the page's first visible control,
 * marked as reached, so the next walk covers the page from the top: browsers resume Tab from where
 * focus was, and Firefox does not come back from the browser's own controls after the last one.
 */
async function restartWalk(page: Page): Promise<void> {
  await page.evaluate((selector) => {
    for (const element of document.querySelectorAll<HTMLElement>('[data-reached]')) {
      delete element.dataset['reached'];
    }
    const first = [...document.querySelectorAll<HTMLElement>(selector)].find(
      (element) => element.closest('[inert]') === null && element.getClientRects().length > 0,
    );
    first?.focus();
    if (first !== undefined) {
      first.dataset['reached'] = 'yes';
    }
  }, TABBABLE);
}

/**
 * tabKey returns the key that moves focus to every control: Tab, except in WebKit on macOS, where
 * Tab skips buttons and links unless the system's Full Keyboard Access is on and Option+Tab is the
 * platform's key for every control (as in Safari). WebKit on Linux, as in CI, uses Tab.
 */
function tabKey(browserName: string): string {
  return browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

/**
 * tabThrough presses `key` until focus comes back to an element it already reached, so the walk has
 * gone all the way round (focus leaves the page after the last control and Tab brings it back to the
 * first; the drawer wraps), marking each focused element with `data-reached`. Focus on the body, as
 * it is between two rounds, is passed through, at most twice in a row. It returns how many stops.
 */
async function tabThrough(page: Page, key: string, limit = 400): Promise<number> {
  let stops = 0;
  let idle = 0;
  for (; stops < limit && idle < 3; stops += 1) {
    await page.keyboard.press(key);
    const state = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!(focused instanceof HTMLElement) || focused === document.body) {
        return 'none';
      }
      if (focused.dataset['reached'] === 'yes') {
        return 'seen';
      }
      focused.dataset['reached'] = 'yes';
      return 'new';
    });
    if (state === 'seen') {
      break;
    }
    idle = state === 'none' ? idle + 1 : 0;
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
  await expect(page.locator('.bond-row .row-toggle[data-reached="yes"]')).toHaveCount(5);

  const toggle = page.locator('.bond-row .row-toggle').first();
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press(' ');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  await page.getByRole('button', { name: 'Group by issuer' }).focus();
  await page.keyboard.press('Enter');
  const group = page.locator('.group-row .row-toggle').first();
  await group.focus();
  await page.keyboard.press(' ');
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  const more = page.locator('.group-more button');
  await expect(more).toBeVisible();

  // With the group expanded, Tab reaches its button, its bonds' buttons and "Show more bonds".
  await restartWalk(page);
  await tabThrough(page, tabKey(browserName));
  expect(await unreached(page, 'body')).toEqual([]);
  await expect(more).toHaveAttribute('data-reached', 'yes');
  await expect(group).toHaveAttribute('data-reached', 'yes');

  await more.focus();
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

  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Traded volume period' })).toBeVisible();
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

  // Grouped cards with a group expanded: its button, its bonds' card buttons and "Show more bonds".
  await page.getByRole('button', { name: 'Group by issuer' }).click();
  const group = page.locator('.group-card > button').first();
  await group.focus();
  await page.keyboard.press('Enter');
  const more = page.locator('.group-more button');
  await expect(more).toBeVisible();
  await restartWalk(page);
  await tabThrough(page, tabKey(browserName));
  expect(await unreached(page, 'body')).toEqual([]);
  await expect(more).toHaveAttribute('data-reached', 'yes');
  await expect(group).toHaveAttribute('data-reached', 'yes');
});

test('I-WEB-11: the footer says "Not investment advice." with its risk and data note', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, 'light');

  await expect(page.getByRole('contentinfo')).toHaveText(
    'Not investment advice. Ratings are the opinions of rating agencies. Prices and volumes are shown as recorded and may be incomplete or out of date. Bonds carry risk, including the loss of some or all of your money. Check current prices and the offer documents, and speak to a SEBI-registered adviser if you are unsure.',
  );
});
