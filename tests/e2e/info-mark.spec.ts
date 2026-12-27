// I-WEB-33 (decision 0041): the info mark sits in its line without adding height, its popover opens
// beside it (a bottom sheet at 360 px) inside the viewport, and the YTM column follows the bond.
import { expect, originOf, test } from './helpers';
import { FIXTURES, openScreener } from './mockApi';

test('I-WEB-33: the mark adds no row height and its popover opens beside it', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openScreener(page, originOf(baseURL), undefined, {
    answer: (call) => (call.endpoint === 'bonds' ? { body: FIXTURES.bondsTooClose } : undefined),
  });
  await expect(page.locator('.results thead th').nth(1)).toHaveText('YTM');

  const cell = page.locator('.bond-row td.col-ytm', { has: page.locator('.info-button') }).first();
  const mark = cell.locator('.info-button');
  const value = await cell.locator('.cell-main').boundingBox();
  const target = await mark.boundingBox();
  expect(value).not.toBeNull();
  expect(target?.width).toBeGreaterThanOrEqual(28);
  // Centred on the value's own line, and the line is no taller than without the mark
  const centre = (box: { y: number; height: number } | null) =>
    box === null ? 0 : box.y + box.height / 2;
  expect(Math.abs(centre(target) - centre(value))).toBeLessThan(4);
  const height = await cell.locator('.cell-value').evaluate((element) => {
    const line = element.getBoundingClientRect().height;
    element.querySelector('.info')?.remove();
    return line - element.getBoundingClientRect().height;
  });
  expect(Math.abs(height)).toBeLessThan(1);

  await page.reload();
  await mark.click();
  const popover = cell.locator('.info-popover');
  await expect(popover).toBeInViewport({ ratio: 1 });
  const [button, box] = [await mark.boundingBox(), await popover.boundingBox()];
  expect(Math.abs((box?.y ?? 0) - ((button?.y ?? 0) + (button?.height ?? 0)))).toBeLessThan(12);
  const title = await popover.locator('.info-title').boundingBox();
  const text = await popover.locator('.info-text').boundingBox();
  expect(text?.y).toBeGreaterThanOrEqual((title?.y ?? 0) + (title?.height ?? 0));
});

test('I-WEB-33: at 360 px the popover is a sheet at the foot of the window', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openScreener(page, originOf(baseURL), undefined, {
    answer: (call) => (call.endpoint === 'bonds' ? { body: FIXTURES.bondsTooClose } : undefined),
  });
  const card = page.locator('.bond-card').last();
  await card.locator('.field-ytm .info-button').click();
  const box = await card.locator('.info-popover').boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(360);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(740, 0);
});
