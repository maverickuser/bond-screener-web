// Temporary diagnosis, never merged: which axe rule crashes Firefox on the bond page.
import AxeBuilder from '@axe-core/playwright';
import axe from 'axe-core';
import { originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

for (const rule of axe.getRules().map((entry) => entry.ruleId)) {
  test(`diag ${rule}`, async ({ page, baseURL }) => {
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    await page.getByText('this bond').first().waitFor();
    await new AxeBuilder({ page }).withRules([rule]).analyze();
  });
}

test('diag screener page full axe', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL));
  await new AxeBuilder({ page }).analyze();
});
