// Temporary diagnosis, never merged: what makes axe crash Firefox on the bond page.
import AxeBuilder from '@axe-core/playwright';
import axe from 'axe-core';
import { originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

const RULES = axe.getRules().map((entry) => entry.ruleId);

/** groups splits the rules into `count` consecutive non-empty groups. */
function groups(count: number): string[][] {
  const size = Math.ceil(RULES.length / count);
  return Array.from({ length: count }, (_, index) =>
    RULES.slice(index * size, (index + 1) * size),
  ).filter((group) => group.length > 0);
}

for (const scheme of [null, 'light', 'dark'] as const) {
  test(`diag full axe, scheme ${scheme ?? 'none'}`, async ({ page, baseURL }) => {
    if (scheme !== null) {
      await page.emulateMedia({ colorScheme: scheme });
    }
    await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
    await page.getByText('this bond').first().waitFor();
    await new AxeBuilder({ page }).analyze();
  });
}

for (const count of [2, 4, 8, 16]) {
  groups(count).forEach((rules, index) => {
    test(`diag light ${count}-${index} ${rules[0]}..${rules.at(-1)}`, async ({ page, baseURL }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
      await page.getByText('this bond').first().waitFor();
      await new AxeBuilder({ page }).withRules(rules).analyze();
    });
  });
}
