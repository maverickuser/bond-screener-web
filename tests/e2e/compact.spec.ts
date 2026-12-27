// I-WEB-34 to I-WEB-37 (decision 0043): phone rows and the compact top, the bond page's first
// sentence and short details, the one-tap times to maturity, and info marks that never share a
// touch target and close when scrolled away.
import { type Page } from '@playwright/test';
import { expect, originOf, settle, test, urlSearch } from './helpers';
import { DETAIL_ISIN, FIXTURES, openScreener } from './mockApi';

/** overlappingMarks returns the pairs of visible info buttons whose boxes share any area. */
function overlappingMarks(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const marks = [...document.querySelectorAll('.info-button')]
      .filter((mark) => mark.getClientRects().length > 0)
      .map((mark) => ({
        name: mark.getAttribute('aria-label'),
        box: mark.getBoundingClientRect(),
      }));
    return marks.flatMap((first, index) =>
      marks
        .slice(index + 1)
        .filter(
          (second) =>
            Math.min(first.box.right, second.box.right) -
              Math.max(first.box.left, second.box.left) >
              0.5 &&
            Math.min(first.box.bottom, second.box.bottom) -
              Math.max(first.box.top, second.box.top) >
              0.5,
        )
        .map((second) => `${first.name} | ${second.name}`),
    );
  });
}

test('I-WEB-34: on a phone the first bond starts in the top half and its yield is at the right', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openScreener(page, originOf(baseURL));
  const card = page.locator('.bond-card').first();
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  const figure = await card.locator('.card-yield').boundingBox();
  const name = await card.locator(':scope > button').boundingBox();

  expect(box?.y ?? 0).toBeLessThan(422);
  expect(box?.height ?? 0).toBeLessThan(160);
  expect(figure?.x ?? 0).toBeGreaterThan((name?.x ?? 0) + 100);
  await expect(page.getByRole('searchbox').first()).toHaveAttribute(
    'placeholder',
    'Search issuer or ISIN',
  );
  // "Not applicable" with its mark, and the reason under it, take one line each
  const reason = page.locator('.card-yield .cell-sub').first();
  expect((await reason.boundingBox())?.height ?? 99).toBeLessThan(22);
  await expect(page.getByRole('button', { name: /Learn the terms/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  for (const control of ['Group by issuer', 'Compact rows', 'Columns']) {
    await expect(page.getByRole('button', { name: control })).toBeVisible();
  }
  await expect(page.getByRole('combobox', { name: 'Traded volume period' })).toBeVisible();
});

test('I-WEB-36: a time to maturity is one tap and is kept in the URL', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL));
  const choice = page.getByRole('button', { name: '1–3 years', exact: true });
  await choice.click();
  await settle(page);

  await expect(choice).toHaveAttribute('aria-pressed', 'true');
  expect(urlSearch(page)).toContain('maturityMaxYears=3&maturityMinYears=1');
  await choice.click();
  await settle(page);
  expect(urlSearch(page)).toBe('');
});

test('I-WEB-37: info marks never share a touch target', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: browser.browserType().name() !== 'firefox',
    baseURL: baseURL ?? '',
  });
  const page = await context.newPage();
  await openScreener(page, originOf(baseURL));
  await expect(page.locator('.bond-card').first()).toBeVisible();
  expect(await overlappingMarks(page)).toEqual([]);

  await page.goto(`/?bond=${FIXTURES.bondsPage1.items[0]?.isin ?? ''}`);
  await expect(page.locator('.bond-key')).toBeVisible();
  expect(await overlappingMarks(page)).toEqual([]);
  await context.close();
});

test('I-WEB-37: an open popover closes when its button scrolls out of view', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await openScreener(page, originOf(baseURL));
  const mark = page.locator('.bond-row .info-button').first();
  await mark.click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.mouse.wheel(0, 4000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('I-WEB-35: the bond page leads with one sentence, then payments, then short details', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await expect(page.locator('.bond-lead-sentence')).toHaveText(
    'Pay about ₹1,00,010.00 for 1 bond and receive ₹1,03,625.00 by Feb 2028.',
  );
  const tops = await page.evaluate(() =>
    ['.bond-lead', '#bond-cash-flows', '#bond-details', '#bond-buy'].map(
      (selector) => document.querySelector(selector)?.getBoundingClientRect().top ?? 0,
    ),
  );
  expect(tops).toEqual([...tops].sort((a, b) => a - b));

  const details = page.getByRole('region', { name: 'Bond details' });
  await expect(details.getByText('BSE scrip code')).toBeHidden();
  await details.getByRole('button', { name: 'Show all details' }).click();
  await expect(details.getByText('BSE scrip code')).toBeVisible();
});

test('I-WEB-35: a bond whose payments are incomplete states no sum to be received', async ({
  page,
  baseURL,
}) => {
  const detail = {
    ...FIXTURES.bondDetail,
    yieldToMaturity: {
      ...FIXTURES.bondDetail.yieldToMaturity,
      status: 'UNAVAILABLE',
      reason: 'MISSING_FUTURE_AMOUNTS',
    },
  };
  await openScreener(page, originOf(baseURL), undefined, {
    path: `/?bond=${DETAIL_ISIN}`,
    answer: (call) => (call.endpoint === 'bond' ? { body: detail } : undefined),
  });
  const flows = page.getByRole('region', { name: 'Cash flows' });
  await expect(flows.locator('.purchase-rows > div')).toHaveText(['You payabout ₹1,00,010.00']);
  await expect(page.locator('.bond-lead')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'In plain words' })).not.toContainText(
    'you receive ₹',
  );
});
