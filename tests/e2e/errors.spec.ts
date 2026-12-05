// I-WEB-07 (LLD 3.2, 4.1, 4.2; AC-16): a failed list shows the error with Retry and no earlier rows,
// and Retry recovers; 429 and 503 answers show "Busy, retrying" while the call waits and is resent,
// then the rows; four 429s end in the error; a network failure is retried once, without "Busy"; a
// 400 offers "Clear filters". The clock is paused, so each full-jitter wait (at most 1 s, 2 s, then
// 4 s) ends only when the test advances it, and nothing depends on the random delay.
import { expect, test, type Page } from '@playwright/test';
import { callsSince, isinsOf, originOf, settle, shownIsins } from './helpers';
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
  expect(traffic.foreign).toEqual([]);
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

  await page.getByRole('button', { name: 'AA 24', exact: true }).click();
  await settle(page);

  await expect(page.getByRole('alert')).toContainText('Could not load the bonds.');
  await expect(page.locator('.bond-row')).toHaveCount(0);
  await expect(page.getByText('60 bonds match')).toHaveCount(0);

  await page.getByRole('alert').getByRole('button', { name: 'Retry' }).click();

  await expect(page.locator('.bond-row')).toHaveCount(50);
  await expect(page.getByText('60 bonds match')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const bonds = callsSince(traffic, 2).filter((call) => call.startsWith('bonds'));
  expect(bonds).toEqual(['bonds ratingGrade=AA', 'bonds ratingGrade=AA']);
  expect(traffic.foreign).toEqual([]);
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

/**
 * advanceUntil advances the paused clock by `cap` at a time until the page has sent `count` bonds
 * calls. The wait it ends is at most `cap`, and the new call is held, so no later retry can be sent
 * while the clock advances. It advances only while the call is missing, and polls slowly, so the
 * clock moves a cap or two past a call's start, well inside the client's 10 s timeout.
 */
async function advanceUntil(page: Page, traffic: Traffic, cap: number, count: number) {
  await expect
    .poll(
      async () => {
        if (bondsCalls(traffic.calls) < count) {
          await page.clock.runFor(cap);
        }
        return bondsCalls(traffic.calls);
      },
      { intervals: [500, 1000] },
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
    expect(traffic.foreign).toEqual([]);
  });
}

test('I-WEB-07: four 429s use up the three retries and end in the error with Retry', async ({
  page,
  baseURL,
}) => {
  const busy: MockAnswer = { status: 429 };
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
  expect(traffic.foreign).toEqual([]);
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
  expect(traffic.foreign).toEqual([]);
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
  expect(traffic.foreign).toEqual([]);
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
  expect(traffic.foreign).toEqual([]);
});
