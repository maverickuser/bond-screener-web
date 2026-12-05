// I-WEB-05 (LLD 4.1, 4.2; AC-11): Group by issuer sends one bonds call with groupBy=issuer and
// shows group rows with the API's counts and ranges; a single-bond group is a plain bond row;
// expanding a group by click, Enter or Space sends one bonds call with `group` and shows its bonds;
// a list change collapses it. The page's clock is fixed.
import { type Page } from '@playwright/test';
import { callsSince, expect, isinsOf, originOf, test } from './helpers';
import { FIXTURES, openScreener, PAGED_GROUP_KEY } from './mockApi';

/** GROUP_ISSUER is the issuer of the group whose expansion has two pages. */
const GROUP_ISSUER = 'Example Group Bank Limited';

/** groupBy clicks "Group by issuer" and waits for the group rows. */
async function groupBy(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Group by issuer' }).click();
  await expect(page.locator('.group-row')).toHaveCount(2);
}

test('I-WEB-05: Group by issuer sends only a bonds call with groupBy=issuer and shows group rows with the API counts and ranges, a single-bond group as a plain bond row', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await groupBy(page);

  await expect(page.getByRole('button', { name: 'Group by issuer' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const bank = page.locator('.group-row', { hasText: GROUP_ISSUER });
  await expect(bank.locator('.row-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(bank.locator('td.col-bond')).toHaveText(`${GROUP_ISSUER} 53 bonds`);
  await expect(bank.locator('td.col-rating')).toHaveText('AAA to A-');
  await expect(bank.locator('td.col-coupon')).toHaveText('7.25% to 9.5%');
  await expect(bank.locator('td.col-maturity')).toHaveText('15 Jan 2027 to 31 Mar 2031');
  await expect(bank.locator('td.col-volume')).toHaveText('4,210');
  // The single-bond group is its bond's row: no group row, no expansion.
  await expect(page.locator('.bond-row')).toHaveCount(1);
  await expect(page.locator('.bond-row .bond-isin')).toHaveText('INE901G07001');
  await expect(page.locator('.group-row', { hasText: 'Example Single Bond Limited' })).toHaveCount(
    0,
  );
  expect(callsSince(traffic, 2)).toEqual(['bonds groupBy=issuer']);

  await page.getByRole('button', { name: 'Group by issuer' }).click();
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.locator('.group-row')).toHaveCount(0);
  expect(callsSince(traffic, 2)).toEqual(['bonds groupBy=issuer', 'bonds ']);
});

for (const how of ['click', 'Enter', 'Space'] as const) {
  test(`I-WEB-05: expanding a group by ${how} sends one bonds call with group and shows its bonds; the same ${how} collapses it without a call`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL));
    await groupBy(page);
    const bank = page.locator('.group-row', { hasText: GROUP_ISSUER });
    const toggle = bank.locator('td').first().getByRole('button');
    /** operate expands or collapses the group the test's way. */
    const operate = async (): Promise<void> => {
      if (how === 'click') {
        await bank.click();
      } else {
        await toggle.focus();
        await page.keyboard.press(how === 'Enter' ? 'Enter' : ' ');
      }
    };
    const groupIsins = page.locator('.bond-isin', { hasText: /^INE900G/ });

    await operate();

    await expect(groupIsins).toHaveCount(50);
    expect(await groupIsins.allTextContents()).toEqual(isinsOf(FIXTURES.groupPage1));
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(callsSince(traffic, 3)).toEqual([
      `bonds ${new URLSearchParams({ group: PAGED_GROUP_KEY }).toString()}`,
    ]);

    await operate();

    await expect(groupIsins).toHaveCount(0);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.group-row')).toHaveCount(2);
    expect(callsSince(traffic, 3)).toHaveLength(1);
  });
}

test('I-WEB-05: a sort change while grouped sends only a grouped bonds call and collapses the expanded group', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL));
  await groupBy(page);
  const bank = page.locator('.group-row', { hasText: GROUP_ISSUER });
  await bank.click();
  await expect(bank.locator('.row-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.bond-isin', { hasText: /^INE900G/ })).toHaveCount(50);

  await page.getByLabel('Sort by').selectOption({ label: 'Coupon high to low' });

  await expect.poll(() => callsSince(traffic, 4)).toEqual(['bonds groupBy=issuer&sort=coupon']);
  await expect(bank.locator('.row-toggle')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.bond-isin', { hasText: /^INE900G/ })).toHaveCount(0);
  await expect(page.locator('.group-row')).toHaveCount(2);
  expect(callsSince(traffic, 4)).toEqual(['bonds groupBy=issuer&sort=coupon']);
});
