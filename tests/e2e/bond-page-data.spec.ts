// I-WEB-24 (decision 0018; LLD 4.2), bond page part: the page of bond-detail-page-data.json shows
// every data field of Bond details and the option flag under the YTM, a passed put and a put without
// a date are worded from the API's values, and axe-core finds no violation in either theme. The list
// part of I-WEB-24 (filters and rows) is added with them.
// Elements are found by class or id, never by accessible name, on pages axe scans.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import pageData from './fixtures/bond-detail-page-data.json' with { type: 'json' };
import { expect, originOf, test } from './helpers';
import { openScreener } from './mockApi';

const ISIN = pageData.bond.isin;

/** open opens the bond page, answering its details with `body`. */
async function open(page: Page, origin: string, body: unknown = pageData): Promise<void> {
  await openScreener(page, origin, undefined, {
    path: `/?bond=${ISIN}`,
    answer: (call) => (call.endpoint === 'bond' && call.isin === ISIN ? { body } : undefined),
  });
  await expect(page.locator('.bond-key')).toBeVisible();
}

test('I-WEB-24: the bond page shows every data field as sent', async ({ page, baseURL }) => {
  await open(page, originOf(baseURL));

  await expect(page.locator('.bond-name')).toHaveText(pageData.names.bondName);
  await expect(page.locator('.bond-key > div').first().locator('.key-figure-flag')).toHaveText([
    'Callable on 15 Feb 2027',
    'Puttable (see terms)',
  ]);
  const details = page.locator('#bond-details');
  const fields = await details.locator('.detail-field').allTextContents();
  expect(fields).toEqual(
    expect.arrayContaining([
      `Bond name${pageData.names.bondName}`,
      'BSE short name725EXL28',
      'Former issuer namesExample Finance Limited, Example Credit Limited',
      'Macro-economic sectorFinancial Services',
      'SectorFinancial Services',
      'IndustryFinance',
      'Basic industryNon-Banking Financial Company (NBFC)',
      'CINL65000MH2000PLC000001',
      'Issuer’s sharesShares listed',
      'Issuer natureNBFC',
      'Mode of issuePublic Issue',
      'Subscription open20 May 2021',
      'Scheduled close3 Jun 2021',
      'Actual close28 May 2021',
      'TaxTax-free, Section 10(15)(iv)(h)',
      'GuaranteeGuaranteed',
      'GuarantorExample Holdings Limited · 100%',
      'GuarantorPersonal guarantee',
      'Redemption typeFull Redemption',
      'Call optionCallable on 15 Feb 2027Dates: 15-02-2027Deadline: On 15-02-2027Notice: 21 daysPrice basis: At par with accrued interest',
      'Put optionPuttable (see terms)Dates: Every year after the thirdDeadline: Not on recordNotice: 30 daysPrice basis: Not on record',
    ]),
  );
  await expect(details).not.toContainText('NSE symbol');
});

test('I-WEB-24: a passed put says so', async ({ page, baseURL }) => {
  await open(page, originOf(baseURL), {
    ...pageData,
    redemption: {
      ...pageData.redemption,
      callOption: null,
      putOption: {
        ...pageData.redemption.putOption,
        firstDate: '2024-02-15',
        firstDatePassed: true,
      },
    },
  });

  await expect(page.locator('.key-figure-flag')).toHaveText([
    'First put date 15 Feb 2024 has passed',
  ]);
  await expect(page.locator('#bond-details')).not.toContainText('Call option');
});

for (const theme of ['light', 'dark'] as const) {
  test(`I-WEB-24: the bond page's data fields pass axe-core in the ${theme} theme and fit 360 px`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: theme });
    await open(page, originOf(baseURL));
    await expect(page.locator('#bond-details')).toContainText('Call option');
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
