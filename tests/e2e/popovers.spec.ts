// I-WEB-09 (LLD 4.2 "Keyboard and semantics"; AC-17): every info button opens its popover from the
// keyboard, with focus moved into it; Esc closes it and returns focus to the button; inside the
// filter drawer, Esc closes only the popover. The page's clock is fixed.
import { expect, test } from '@playwright/test';
import { originOf } from './helpers';
import { openScreener } from './mockApi';

/** INFO_BUTTONS is the number of info buttons the filter rail shows (LLD 4.2). */
const INFO_BUTTONS = 9;

for (const key of ['Enter', 'Space'] as const) {
  test(`I-WEB-09: ${key} on each info button opens its popover with focus inside, and Esc closes it and returns focus to the button`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL));
    await expect(page.locator('.bond-row')).toHaveCount(50);
    const buttons = page.getByRole('complementary', { name: 'Filters' }).locator('.info-button');
    await expect(buttons).toHaveCount(INFO_BUTTONS);

    for (const button of await buttons.all()) {
      const title = ((await button.getAttribute('aria-label')) ?? '').replace(/^About /, '');
      await button.focus();
      await page.keyboard.press(key === 'Enter' ? 'Enter' : ' ');

      const popover = page.getByRole('dialog', { name: title, exact: true });
      await expect(popover).toBeVisible();
      await expect(popover).toBeFocused();
      await expect(popover).toContainText('Example:');
      await expect(button).toHaveAttribute('aria-expanded', 'true');

      await page.keyboard.press('Escape');

      await expect(popover).toHaveCount(0);
      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute('aria-expanded', 'false');
    }
    expect(traffic.calls).toHaveLength(2);
    expect(traffic.foreign).toEqual([]);
  });
}

test('I-WEB-09: in the filter drawer, Esc closes the open popover only, and a second Esc closes the drawer', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await openScreener(page, originOf(baseURL));
  const filtersButton = page.getByRole('button', { name: 'Filters', exact: true });
  await filtersButton.click();
  const drawer = page.getByRole('dialog', { name: 'Filters' });
  await expect(drawer).toBeVisible();
  const info = drawer.getByRole('button', { name: 'About Coupon', exact: true });

  await info.focus();
  await page.keyboard.press('Enter');
  const popover = drawer.getByRole('dialog', { name: 'Coupon', exact: true });
  await expect(popover).toBeFocused();
  await page.keyboard.press('Escape');

  await expect(popover).toHaveCount(0);
  await expect(drawer).toBeVisible();
  await expect(info).toBeFocused();

  await page.keyboard.press('Escape');

  await expect(drawer).toHaveCount(0);
  await expect(filtersButton).toBeFocused();
});
