// Temporary diagnosis, never merged: which axe rules together crash Firefox on the bond page.
import AxeBuilder from '@axe-core/playwright';
import axe from 'axe-core';
import { originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

const RULES = axe.getRules().map((entry) => entry.ruleId);

/** groups splits the rules into `count` consecutive groups. */
function groups(count: number): string[][] {
  const size = Math.ceil(RULES.length / count);
  return Array.from({ length: count }, (_, index) => RULES.slice(index * size, (index + 1) * size));
}

test('diag full axe on the bond page', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await page.getByText('this bond').first().waitFor();
  await new AxeBuilder({ page }).analyze();
});

test('diag full axe on the bond page before the issuer list', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await page.getByRole('heading', { name: 'Cash flows' }).waitFor();
  await new AxeBuilder({ page }).analyze();
});

for (const count of [2, 4, 8, 16]) {
  groups(count).forEach((rules, index) => {
    test(`diag ${count}-${index} ${rules[0]}..${rules.at(-1)}`, async ({ page, baseURL }) => {
      await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
      await page.getByText('this bond').first().waitFor();
      await new AxeBuilder({ page }).withRules(rules).analyze();
    });
  });
}
