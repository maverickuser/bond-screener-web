// Temporary diagnosis, never merged: what makes axe crash Firefox on the bond page.
import AxeBuilder from '@axe-core/playwright';
import { expect, originOf, test } from './helpers';
import { DETAIL_ISIN, openScreener } from './mockApi';

test('diag A: wait by text, then axe', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await page.getByText('this bond').first().waitFor();
  await new AxeBuilder({ page }).analyze();
});

test('diag B: wait by role region toContainText, then axe', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await expect(page.getByRole('region', { name: 'Bonds from this issuer' })).toContainText(
    'this bond',
  );
  await new AxeBuilder({ page }).analyze();
});

test('diag C: any getByRole query, then axe', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await page.getByText('this bond').first().waitFor();
  await page.getByRole('heading', { level: 1 }).waitFor();
  await new AxeBuilder({ page }).analyze();
});

test('diag D: role query, then a fresh page in the same context runs axe', async ({
  page,
  baseURL,
}) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await expect(page.getByRole('region', { name: 'Bonds from this issuer' })).toContainText(
    'this bond',
  );
  await page.reload();
  await page.getByText('this bond').first().waitFor();
  await new AxeBuilder({ page }).analyze();
});

test('diag E: wait by text, axe, then role query', async ({ page, baseURL }) => {
  await openScreener(page, originOf(baseURL), undefined, { path: `/?bond=${DETAIL_ISIN}` });
  await page.getByText('this bond').first().waitFor();
  await new AxeBuilder({ page }).analyze();
  await expect(page.getByRole('region', { name: 'Bonds from this issuer' })).toContainText(
    'this bond',
  );
});
