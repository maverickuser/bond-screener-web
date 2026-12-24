// I-WEB-03 (LLD 3.3, 4.1, 4.2; AC-5, AC-18): each filter control sends its parameter to bonds and
// facets, writes it to the URL and shows the answer's counts; the agency chips keep their note and
// the facets' counts; a reload, a copied link and Back restore the filters. The page's clock is
// fixed, or paused where a test needs separate history entries.
import { type Page } from '@playwright/test';
import {
  callsSince,
  expect,
  isinsOf,
  originOf,
  settle,
  shownIsins,
  test,
  urlSearch,
} from './helpers';
import { type ApiCall, FIXTURES, FIXED_NOW, type MockAnswer, openScreener } from './mockApi';

/**
 * filteredAnswer answers every filtered query with the filtered fixtures: `bondsPage2`'s rows and
 * `facetsFiltered`'s counts, so a change visibly replaces the rows and the counts.
 */
function filteredAnswer(call: ApiCall): MockAnswer | undefined {
  if (call.params.toString() === '') {
    return undefined;
  }
  return call.endpoint === 'facets'
    ? { body: FIXTURES.facetsFiltered }
    : { body: FIXTURES.bondsPage2 };
}

/** Control is one filter control: how to operate it and the parameter it sends. */
interface Control {
  readonly name: string;
  readonly operate: (page: Page) => Promise<void>;
  readonly param: string;
}

/** chip returns the operation that clicks the rail's chip with this exact name. */
function chip(name: string): Control['operate'] {
  return async (page) => {
    await page.getByRole('button', { name, exact: true }).click();
  };
}

/**
 * CONTROLS are every filter control of the rail and the header, with the parameters each sends. An
 * active range sends both bounds; its top bound means no upper bound (LLD 3.1).
 */
const CONTROLS: readonly Control[] = [
  { name: 'rating grade chip', operate: chip('AA 24'), param: 'ratingGrade=AA' },
  { name: 'rated-by chip', operate: chip('ICRA 15'), param: 'ratingAgency=ICRA' },
  { name: 'issuer type chip', operate: chip('Non-PSU 30'), param: 'issuerType=NON_PSU' },
  { name: 'backing chip', operate: chip('Secured 40'), param: 'security=SECURED' },
  { name: 'repayment priority chip', operate: chip('Senior 60'), param: 'seniority=SENIOR' },
  {
    name: 'interest payout chip',
    operate: chip('Pays quarterly 15'),
    param: 'interestFrequency=QUARTERLY',
  },
  { name: 'structure chip', operate: chip('Regular 60'), param: 'structure=REGULAR' },
  {
    name: 'issuer chip',
    operate: chip('Example Issuer 001 Limited 1'),
    param: 'issuer=Example+Issuer+001+Limited',
  },
  {
    name: 'coupon minimum number input',
    operate: async (page) => {
      await page.getByRole('spinbutton', { name: 'Coupon rate minimum' }).fill('9');
    },
    param: 'couponMax=16&couponMin=9',
  },
  {
    name: 'coupon minimum slider',
    operate: async (page) => {
      await page.getByRole('slider', { name: 'Coupon rate minimum' }).focus();
      await page.keyboard.press('ArrowRight');
    },
    param: 'couponMax=16&couponMin=0.25',
  },
  {
    name: 'coupon maximum number input',
    operate: async (page) => {
      await page.getByRole('spinbutton', { name: 'Coupon rate maximum' }).fill('12');
    },
    param: 'couponMax=12&couponMin=0',
  },
  {
    name: 'maturity minimum number input',
    operate: async (page) => {
      await page.getByRole('spinbutton', { name: 'Years to maturity minimum' }).fill('2');
    },
    param: 'maturityMaxYears=10&maturityMinYears=2',
  },
  {
    name: 'maturity maximum number input',
    operate: async (page) => {
      await page.getByRole('spinbutton', { name: 'Years to maturity maximum' }).fill('1');
    },
    param: 'maturityMaxYears=1&maturityMinYears=0',
  },
  {
    name: 'include matured checkbox',
    operate: async (page) => {
      await page.getByRole('checkbox', { name: 'Include bonds that have already matured' }).check();
    },
    param: 'includeMatured=true',
  },
  {
    name: 'hide defaults checkbox',
    operate: async (page) => {
      await page
        .getByRole('checkbox', { name: 'Hide bonds with a recorded payment default' })
        .check();
    },
    param: 'hideDefaults=true',
  },
  {
    name: 'price minimum slider (decision 0004)',
    operate: async (page) => {
      await page.getByRole('slider', { name: 'Price minimum' }).focus();
      await page.keyboard.press('ArrowRight');
    },
    param: 'priceMin=100',
  },
  {
    name: 'price maximum text box (decision 0004)',
    operate: async (page) => {
      const box = page.getByRole('textbox', { name: 'Price maximum in rupees' });
      await box.fill('1050.50');
      await box.press('Enter');
    },
    param: 'priceMax=1050.5',
  },
  {
    name: 'credit enhancement checkbox (decision 0004)',
    operate: async (page) => {
      await page.getByRole('checkbox', { name: /Only bonds with credit enhancement/ }).check();
    },
    param: 'creditEnhanced=true',
  },
  {
    name: 'search box',
    operate: async (page) => {
      await page
        .getByRole('searchbox', { name: 'Search bond name, issuer, ISIN or BSE code' })
        .fill('  Issuer   05 ');
    },
    param: 'q=Issuer+05',
  },
  {
    name: '"Pays monthly" preset',
    operate: chip('Pays monthly'),
    param: 'interestFrequency=MONTHLY',
  },
];

for (const control of CONTROLS) {
  test(`I-WEB-03: the ${control.name} sends ${control.param.replaceAll('&', ' and ')} to bonds and facets, writes it to the URL and shows the answer's rows and counts`, async ({
    page,
    baseURL,
  }) => {
    const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
      answer: filteredAnswer,
    });
    await expect(page.getByText('60 bonds match')).toBeVisible();

    await control.operate(page);

    await expect.poll(() => urlSearch(page)).toBe(control.param);
    await expect(page.getByText('10 bonds match')).toBeVisible();
    await expect(page.locator('.bond-row')).toHaveCount(10);
    expect(await shownIsins(page)).toEqual(isinsOf(FIXTURES.bondsPage2));
    // The chips show the answer's counts: AAA 12 before, 2 after.
    await expect(page.getByRole('button', { name: 'AAA 2', exact: true })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Active filters' })).toBeVisible();
    expect(callsSince(traffic, 2)).toEqual([`bonds ${control.param}`, `facets ${control.param}`]);
  });
}

test('I-WEB-03: the rated-by chips show the "counted under each" note and the facets counts even when they add up to more than the match count', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
  });
  const ratedBy = page.getByRole('group', { name: 'Rated by' });
  await expect(ratedBy).toContainText('A bond rated by several agencies is counted under each');

  await ratedBy.getByRole('button', { name: 'CRISIL 15', exact: true }).click();

  await expect(page.getByText('10 bonds match')).toBeVisible();
  // 7 + 6 + 4 + 3 = 20 bonds rated by these agencies, against 10 matches: shown as sent.
  for (const name of ['CRISIL 7', 'ICRA 6', 'India Ratings 4', 'CARE 3', 'Others 0']) {
    await expect(ratedBy.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await expect(ratedBy.getByRole('button', { name: 'CRISIL 7', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(ratedBy).toContainText('A bond rated by several agencies is counted under each');
  expect(callsSince(traffic, 2)).toEqual([
    'bonds ratingAgency=CRISIL',
    'facets ratingAgency=CRISIL',
  ]);
});

test('I-WEB-03: typing in the issuer search sends only a facets call with issuerSearch and leaves the URL alone', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
  });
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await page.getByRole('searchbox', { name: 'Find an issuer' }).fill('Issuer 05');

  await expect(
    page.getByRole('button', { name: 'Example Issuer 051 Limited 1', exact: true }),
  ).toBeVisible();
  expect(callsSince(traffic, 2)).toEqual(['facets issuerSearch=Issuer+05']);
  expect(urlSearch(page)).toBe('');
  expect(await shownIsins(page)).toEqual(isinsOf(FIXTURES.bondsPage1));
});

test('I-WEB-03: typing in the issuer search key by key sends one facets call, 250 ms after the last key', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
    clock: 'paused',
  });
  await expect(page.locator('.bond-row')).toHaveCount(50);
  const box = page.getByRole('searchbox', { name: 'Find an issuer' });

  await box.pressSequentially('Issuer 05');

  await expect(box).toHaveValue('Issuer 05');
  await page.clock.runFor(249);
  expect(callsSince(traffic, 2)).toEqual([]);
  await page.clock.runFor(1);
  await expect.poll(() => callsSince(traffic, 2)).toEqual(['facets issuerSearch=Issuer+05']);
  await expect(
    page.getByRole('button', { name: 'Example Issuer 051 Limited 1', exact: true }),
  ).toBeVisible();
  expect(callsSince(traffic, 2)).toEqual(['facets issuerSearch=Issuer+05']);
});

test('I-WEB-03: two issuer chips select both issuers, each change sending bonds and facets once', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, { clock: 'paused' });
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await page.getByRole('button', { name: 'Example Issuer 001 Limited 1', exact: true }).click();
  await settle(page);
  await page.getByRole('button', { name: 'Example Issuer 002 Limited 1', exact: true }).click();
  await settle(page);

  const both = 'issuer=Example+Issuer+001+Limited&issuer=Example+Issuer+002+Limited';
  await expect.poll(() => urlSearch(page)).toBe(both);
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual([
      'bonds issuer=Example+Issuer+001+Limited',
      'facets issuer=Example+Issuer+001+Limited',
      `bonds ${both}`,
      `facets ${both}`,
    ]);
  for (const name of ['Example Issuer 001 Limited 1', 'Example Issuer 002 Limited 1']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  await expect(
    page.getByRole('button', { name: /^Remove Example Issuer 00[12] Limited$/ }),
  ).toHaveCount(2);
});

test('I-WEB-03: picking an issuer from the search suggestions selects it and clears the text, sending only the issuer', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, { clock: 'paused' });
  await expect(page.locator('.bond-row')).toHaveCount(50);
  const search = page.getByRole('searchbox', {
    name: 'Search bond name, issuer, ISIN or BSE code',
  });

  await search.fill('issuer 007');
  const suggestions = page.getByRole('list', { name: 'Issuer suggestions' });
  await expect(suggestions.getByRole('button')).toHaveText(['Example Issuer 007 Limited 1 bond']);
  await suggestions.getByRole('button', { name: 'Example Issuer 007 Limited 1 bond' }).click();
  await settle(page);

  await expect(search).toHaveValue('');
  await expect.poll(() => urlSearch(page)).toBe('issuer=Example+Issuer+007+Limited');
  // The text and the pick fall in one debounce window: one query, without the cleared text.
  await expect
    .poll(() => callsSince(traffic, 2))
    .toEqual([
      'bonds issuer=Example+Issuer+007+Limited',
      'facets issuer=Example+Issuer+007+Limited',
    ]);
  await expect(
    page.getByRole('button', { name: 'Remove Example Issuer 007 Limited' }),
  ).toBeVisible();
});

test('I-WEB-03: a reload restores the filters from the URL and sends them again', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
  });
  await page.getByRole('button', { name: 'AA 24', exact: true }).click();
  await expect.poll(() => urlSearch(page)).toBe('ratingGrade=AA');
  await expect(page.getByText('10 bonds match')).toBeVisible();
  const before = traffic.calls.length;

  await page.reload();

  await expect(page.getByText('10 bonds match')).toBeVisible();
  await expect(page.getByRole('button', { name: 'AA 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Remove Rating AA' })).toBeVisible();
  expect(await shownIsins(page)).toEqual(isinsOf(FIXTURES.bondsPage2));
  expect(urlSearch(page)).toBe('ratingGrade=AA');
  expect(callsSince(traffic, before)).toEqual(['bonds ratingGrade=AA', 'facets ratingGrade=AA']);
});

test('I-WEB-03: a copied link opens the same view: its filters and sort are sent, shown and kept in the URL', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
    path: '/?order=asc&ratingGrade=AA&sort=coupon',
  });

  await expect(page.getByText('10 bonds match')).toBeVisible();
  await expect(page.getByRole('button', { name: 'AA 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByLabel('Sort by')).toHaveValue('coupon-reversed');
  await expect(page.locator('th', { hasText: 'Coupon · pays' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(urlSearch(page)).toBe('order=asc&ratingGrade=AA&sort=coupon');
  expect(callsSince(traffic, 0)).toEqual([
    'bonds order=asc&ratingGrade=AA&sort=coupon',
    'facets ratingGrade=AA',
  ]);
});

test('I-WEB-03: a copied link with unknown parameters and values sends only the valid filters', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
    path: '/?utm_source=mail&ratingGrade=NOPE&ratingGrade=AA&volumePeriod=3M&couponMin=9.1',
  });

  await expect(page.getByText('10 bonds match')).toBeVisible();
  expect(callsSince(traffic, 0)).toEqual(['bonds ratingGrade=AA', 'facets ratingGrade=AA']);
});

test('I-WEB-03: Back and Forward return to the previous filters, each step sending bonds and facets once', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: filteredAnswer,
    clock: 'paused',
  });
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await page.getByRole('button', { name: 'AA 24', exact: true }).click();
  await settle(page);
  await expect(page.getByText('10 bonds match')).toBeVisible();
  await page.getByRole('button', { name: 'ICRA 6', exact: true }).click();
  await settle(page);
  await expect.poll(() => urlSearch(page)).toBe('ratingAgency=ICRA&ratingGrade=AA');
  await expect(page.getByRole('button', { name: 'ICRA 6', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(callsSince(traffic, 2)).toEqual([
    'bonds ratingGrade=AA',
    'facets ratingGrade=AA',
    'bonds ratingAgency=ICRA&ratingGrade=AA',
    'facets ratingAgency=ICRA&ratingGrade=AA',
  ]);

  await page.goBack();
  await settle(page);
  expect(urlSearch(page)).toBe('ratingGrade=AA');
  await expect(page.getByRole('button', { name: 'ICRA 6', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.getByRole('button', { name: 'AA 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect
    .poll(() => callsSince(traffic, 6))
    .toEqual(['bonds ratingGrade=AA', 'facets ratingGrade=AA']);

  await page.goBack();
  await settle(page);
  expect(urlSearch(page)).toBe('');
  await expect(page.getByText('60 bonds match')).toBeVisible();
  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByRole('list', { name: 'Active filters' })).toHaveCount(0);
  await expect.poll(() => callsSince(traffic, 8)).toEqual(['bonds ', 'facets ']);

  await page.goForward();
  await settle(page);
  expect(urlSearch(page)).toBe('ratingGrade=AA');
  await expect(page.getByText('10 bonds match')).toBeVisible();
  await expect
    .poll(() => callsSince(traffic, 10))
    .toEqual(['bonds ratingGrade=AA', 'facets ratingGrade=AA']);
});
