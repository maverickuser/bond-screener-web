// I-WEB-07 (LLD 3.2, 4.1, 4.2; AC-16): a pending change marks the results busy; a failed list shows
// the error with Retry and no earlier rows, and Retry resends the failed calls only; a failed facets
// call of a filter change clears the rows too, a failed sort-only call keeps the counts, and a 403 is
// the generic error; 429 and 503 answers show "Busy, retrying" while the call waits and is resent,
// then the rows; four 429s end in the error; a network failure is retried once, without "Busy"; a
// 400 offers "Clear filters". The clock is paused, so each full-jitter wait (at most 1 s, 2 s, then
// 4 s) ends only when the test advances it, and nothing depends on the random delay.
import type { Page } from '@playwright/test';
import { callsSince, expect, isinsOf, originOf, settle, shownIsins, test } from './helpers';
import {
  answerInTurn,
  type ApiCall,
  FIXED_NOW,
  FIXTURES,
  heldInTurn,
  isFirstPage,
  type MockAnswer,
  openScreener,
  type Traffic,
} from './mockApi';

/** RETRY_CAPS_MS are the full-jitter caps before retries 1, 2 and 3 (LLD 3.2). */
const RETRY_CAPS_MS = [1000, 2000, 4000] as const;

/** BUSY is the list area's busy line. */
const BUSY = 'Busy, retrying';

/** busyLine returns the results area's status line, where "Busy, retrying" shows. */
function busyLine(page: Page) {
  return page.getByRole('region', { name: 'Results' }).getByRole('status');
}

/** results returns the results region, whose aria-busy marks rows that are no longer current. */
function results(page: Page) {
  return page.getByRole('region', { name: 'Results' });
}

/** BondsOutcomes are the statuses of the bonds answers the page received, and its failed requests. */
interface BondsOutcomes {
  readonly statuses: number[];
  readonly failed: string[];
}

/**
 * watchBonds records the status of every bonds answer the page receives and every bonds request
 * that failed instead (aborted by the page, as on its 10 s timeout, or by the mock).
 */
function watchBonds(page: Page): BondsOutcomes {
  const outcomes: BondsOutcomes = { statuses: [], failed: [] };
  const isBonds = (url: string): boolean => new URL(url).pathname === '/v1/screener/bonds';
  page.on('response', (response) => {
    if (isBonds(response.url())) {
      outcomes.statuses.push(response.status());
    }
  });
  page.on('requestfailed', (request) => {
    if (isBonds(request.url())) {
      outcomes.failed.push(request.url());
    }
  });
  return outcomes;
}

/** bondsCalls counts the bonds calls the page has sent. */
function bondsCalls(calls: readonly ApiCall[]): number {
  return calls.filter((call) => call.endpoint === 'bonds').length;
}

test('I-WEB-07: a 500 on the first load shows the error with Retry and no rows, and Retry loads the rows and counts', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: answerInTurn(isFirstPage, [{ status: 500 }]),
  });

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Could not load the bonds.');
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await expect(page.getByText('60 bonds match')).toHaveCount(0);

  await alert.getByRole('button', { name: 'Retry' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByText('60 bonds match')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await shownIsins(page)).toEqual(isinsOf(FIXTURES.bondsPage1));
  expect(bondsCalls(traffic.calls)).toBe(2);
});

test('I-WEB-07: a 500 after a filter change clears the earlier rows and counts, and Retry resends that query', async ({
  page,
  baseURL,
}) => {
  const failFiltered = answerInTurn(
    (call) => isFirstPage(call) && call.params.get('ratingGrade') === 'AA',
    [{ status: 500 }],
  );
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    clock: 'paused',
    answer: failFiltered,
  });
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await expect(results(page)).toHaveAttribute('aria-busy', 'false');

  await page.getByRole('button', { name: 'AA 24', exact: true }).click();
  // Within the debounce window nothing is sent, yet the rows on screen are marked as not current.
  await expect(results(page)).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('.bond-row')).toHaveCount(50);
  expect(callsSince(traffic, 2)).toEqual([]);
  await settle(page);

  await expect(page.getByRole('alert')).toContainText('Could not load the bonds.');
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await expect(page.getByText('60 bonds match')).toHaveCount(0);
  await expect(results(page)).toHaveAttribute('aria-busy', 'false');

  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByText('60 bonds match')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  // Both calls of the change failed together, so Retry resends both, once (LLD 4.1).
  expect(callsSince(traffic, 2)).toEqual([
    'bonds ratingGrade=AA',
    'facets ratingGrade=AA',
    'bonds ratingGrade=AA',
    'facets ratingGrade=AA',
  ]);
});

test('I-WEB-07: a 500 on the facets call of a filter change clears the rows and counts too, and Retry resends both calls', async ({
  page,
  baseURL,
}) => {
  const failFacets = answerInTurn(
    (call) => call.endpoint === 'facets' && call.params.get('ratingGrade') === 'AA',
    [{ status: 500 }],
  );
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    clock: 'paused',
    answer: failFacets,
  });
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await page.getByRole('button', { name: 'AA 24', exact: true }).click();
  await settle(page);

  await expect(page.getByRole('alert')).toContainText('Could not load the bonds.');
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await expect(page.getByText('60 bonds match')).toHaveCount(0);

  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByText('60 bonds match')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(callsSince(traffic, 2)).toEqual([
    'bonds ratingGrade=AA',
    'facets ratingGrade=AA',
    'bonds ratingGrade=AA',
    'facets ratingGrade=AA',
  ]);
});

test('I-WEB-07: a failed sort-only call clears the rows but keeps the counts, and Retry resends only bonds', async ({
  page,
  baseURL,
}) => {
  const failSort = answerInTurn(
    (call) => isFirstPage(call) && call.params.get('sort') === 'coupon',
    [{ status: 500 }],
  );
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    clock: 'paused',
    answer: failSort,
  });
  await expect(page.locator('.bond-row')).toHaveCount(50);

  await page.getByLabel('Sort by').selectOption({ label: 'Coupon high to low' });
  await expect(results(page)).toHaveAttribute('aria-busy', 'true');
  await settle(page);

  await expect(page.getByRole('alert')).toContainText('Could not load the bonds.');
  await expect(page.locator('.bond-row')).toHaveCount(0);
  // The counts belong to the filters, which did not change, so they are still current.
  await expect(page.getByText('60 bonds match')).toBeVisible();

  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(callsSince(traffic, 2)).toEqual(['bonds sort=coupon', 'bonds sort=coupon']);
});

test('I-WEB-07: a 403 is shown as the generic error with Retry', async ({ page, baseURL }) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    answer: answerInTurn(isFirstPage, [{ status: 403 }]),
  });

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Could not load the bonds.');
  await expect(alert.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
  await alert.getByRole('button', { name: 'Retry' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  expect(bondsCalls(traffic.calls)).toBe(2);
});

/**
 * openHeld opens the screener with a paused clock, holding each first-page call until the test
 * releases it and answering them with `answers` in turn, then with the fixtures.
 */
async function openHeld(page: Page, baseURL: string | undefined, answers: readonly MockAnswer[]) {
  const held = heldInTurn(isFirstPage, answers);
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    clock: 'paused',
    answer: held.answer,
  });
  return { held, traffic };
}

/** STEP_MS is the most a retry test advances the paused clock at once. */
const STEP_MS = 500;

/**
 * advanceUntil advances the paused clock in steps of at most 500 ms until the page has sent `count`
 * bonds calls; the wait it ends is at most `cap`. The new call is held, so no later retry can be
 * sent meanwhile, and the clock passes the new call's start by a step or two at most, far inside
 * the client's 10 s timeout.
 */
async function advanceUntil(page: Page, traffic: Traffic, cap: number, count: number) {
  const step = Math.min(cap, STEP_MS);
  await expect
    .poll(
      async () => {
        if (bondsCalls(traffic.calls) < count) {
          await page.clock.runFor(step);
        }
        return bondsCalls(traffic.calls);
      },
      { intervals: [100] },
    )
    .toBe(count);
}

for (const [name, answers] of [
  ['429 twice', [{ status: 429 }, { status: 429 }]],
  ['503 once', [{ status: 503 }]],
] as const) {
  test(`I-WEB-07: ${name} then 200 shows "Busy, retrying" while each retry waits and is resent, then the rows`, async ({
    page,
    baseURL,
  }) => {
    const outcomes = watchBonds(page);
    const { held, traffic } = await openHeld(page, baseURL, answers);
    await expect.poll(() => bondsCalls(traffic.calls)).toBe(1);

    for (const [retry, cap] of RETRY_CAPS_MS.slice(0, answers.length).entries()) {
      held.release();
      await expect(busyLine(page)).toHaveText(BUSY);
      await expect(page.locator('.bond-row')).toHaveCount(0);
      await advanceUntil(page, traffic, cap, retry + 2);
      await expect(busyLine(page)).toHaveText(BUSY);
    }
    held.release();

    await expect(page.locator('.bond-row')).toHaveCount(50);
    await expect(page.getByText(BUSY)).toHaveCount(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(bondsCalls(traffic.calls)).toBe(answers.length + 1);
    expect(outcomes.statuses).toEqual([...answers.map((answer) => answer.status), 200]);
    expect(outcomes.failed).toEqual([]);
  });
}

test('I-WEB-07: four 429s use up the three retries and end in the error with Retry', async ({
  page,
  baseURL,
}) => {
  const busy: MockAnswer = { status: 429 };
  const outcomes = watchBonds(page);
  const { held, traffic } = await openHeld(page, baseURL, [busy, busy, busy, busy]);
  await expect.poll(() => bondsCalls(traffic.calls)).toBe(1);

  for (const [retry, cap] of RETRY_CAPS_MS.entries()) {
    held.release();
    await expect(busyLine(page)).toHaveText(BUSY);
    await advanceUntil(page, traffic, cap, retry + 2);
  }
  held.release();

  await expect(page.getByRole('alert')).toContainText('Could not load the bonds.');
  await expect(page.getByRole('alert').getByRole('button', { name: 'Retry' })).toBeVisible();
  await expect(page.getByText(BUSY)).toHaveCount(0);
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await page.clock.runFor(RETRY_CAPS_MS[2]);
  expect(bondsCalls(traffic.calls)).toBe(4);
  // Every call ended with its released 429, none with the client's timeout.
  await expect.poll(() => outcomes.statuses).toEqual([429, 429, 429, 429]);
  expect(outcomes.failed).toEqual([]);
});

test('I-WEB-07: one network failure is retried once, without "Busy, retrying", then the rows show', async ({
  page,
  baseURL,
}) => {
  const { held, traffic } = await openHeld(page, baseURL, [{ network: true }]);
  await expect.poll(() => bondsCalls(traffic.calls)).toBe(1);
  held.release();

  await advanceUntil(page, traffic, RETRY_CAPS_MS[0], 2);
  await expect(page.getByText(BUSY)).toHaveCount(0);
  held.release();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByText(BUSY)).toHaveCount(0);
  expect(bondsCalls(traffic.calls)).toBe(2);
});

test('I-WEB-07: a second network failure is not retried again and ends in the error', async ({
  page,
  baseURL,
}) => {
  const { held, traffic } = await openHeld(page, baseURL, [{ network: true }, { network: true }]);
  await expect.poll(() => bondsCalls(traffic.calls)).toBe(1);
  held.release();
  await advanceUntil(page, traffic, RETRY_CAPS_MS[0], 2);
  held.release();

  await expect(page.getByRole('alert')).toContainText('Could not load the bonds.');
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await page.clock.runFor(RETRY_CAPS_MS[2]);
  expect(bondsCalls(traffic.calls)).toBe(2);
});

test('I-WEB-07: a 400 says the screener cannot apply the filters and offers Clear filters, which loads the unfiltered list', async ({
  page,
  baseURL,
}) => {
  const traffic = await openScreener(page, originOf(baseURL), FIXED_NOW, {
    path: '/?ratingGrade=AA',
    answer: (call) => (call.params.get('ratingGrade') === 'AA' ? { status: 400 } : undefined),
  });
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('The screener cannot apply this combination of filters.');
  await expect(alert.getByRole('button', { name: 'Retry' })).toHaveCount(0);

  await alert.getByRole('button', { name: 'Clear filters' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).search).toBe('');
  expect(callsSince(traffic, 2)).toEqual(['bonds ', 'facets ']);
});
