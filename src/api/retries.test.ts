// U-WEB-02: withRetries (LLD 3.2) with a fixed random sequence and a recording sleep: throttled and
// unavailable are retried 3 times under full-jitter caps of 1, 2 and 4 s, network once under 1 s,
// and nothing else.
import { describe, expect, it } from 'vitest';
import { ApiError, type ApiErrorKind } from './errors';
import { BUSY_CAPS_MS, NETWORK_CAPS_MS, withRetries, type Sleep } from './retries';

/** script returns a call that throws the given failures in turn, then resolves with "ok". */
function script(failures: readonly unknown[]): {
  call: () => Promise<string>;
  count: () => number;
} {
  let calls = 0;
  return {
    call: () => {
      const failure = failures[calls];
      calls += 1;
      return failure === undefined ? Promise.resolve('ok') : Promise.reject(failure);
    },
    count: () => calls,
  };
}

/** recordingSleep returns a sleep that resolves at once and records each delay. */
function recordingSleep(): { sleep: Sleep; delays: number[] } {
  const delays: number[] = [];
  return {
    sleep: (ms) => {
      delays.push(ms);
      return Promise.resolve();
    },
    delays,
  };
}

/** errors returns `count` ApiErrors of `kind`. */
function errors(kind: ApiErrorKind, count: number): ApiError[] {
  return Array.from({ length: count }, () => new ApiError(kind));
}

/** almostOne is the largest random value below 1, as a full-jitter worst case. */
const almostOne = (): number => 1 - Number.EPSILON;

describe('withRetries', () => {
  it('returns the first success without sleeping', async () => {
    const { call, count } = script([]);
    const { sleep, delays } = recordingSleep();
    await expect(withRetries(call, almostOne, sleep)).resolves.toBe('ok');
    expect(count()).toBe(1);
    expect(delays).toEqual([]);
  });

  it.each(['throttled', 'unavailable'] as const)(
    'retries %s 3 times with full-jitter waits under 1 s, 2 s and 4 s, then succeeds',
    async (kind) => {
      const { call, count } = script(errors(kind, 3));
      const { sleep, delays } = recordingSleep();
      await expect(withRetries(call, almostOne, sleep)).resolves.toBe('ok');
      expect(count()).toBe(4);
      expect(delays).toEqual([999, 1999, 3999]);
      expect(BUSY_CAPS_MS).toEqual([1000, 2000, 4000]);
    },
  );

  it('draws each wait uniformly from the random source', async () => {
    const values = [0, 0.5, 0.25];
    const { call } = script(errors('throttled', 3));
    const { sleep, delays } = recordingSleep();
    await withRetries(call, () => values.shift() ?? 0, sleep);
    expect(delays).toEqual([0, 1000, 1000]);
  });

  it('throws the fourth throttled or unavailable failure after 3 retries', async () => {
    const last = new ApiError('throttled', 429);
    const { call, count } = script([
      new ApiError('unavailable', 503),
      ...errors('throttled', 2),
      last,
    ]);
    const { sleep, delays } = recordingSleep();
    expect(await withRetries(call, almostOne, sleep).catch((error: unknown) => error)).toBe(last);
    expect(count()).toBe(4);
    expect(delays).toHaveLength(3);
  });

  it('retries a network error once within 1 s', async () => {
    const { call, count } = script(errors('network', 1));
    const { sleep, delays } = recordingSleep();
    await expect(withRetries(call, almostOne, sleep)).resolves.toBe('ok');
    expect(count()).toBe(2);
    expect(delays).toEqual([999]);
    expect(NETWORK_CAPS_MS).toEqual([1000]);
  });

  it('throws a second network error', async () => {
    const [first, second] = errors('network', 2);
    const { call, count } = script([first, second]);
    const { sleep } = recordingSleep();
    expect(await withRetries(call, almostOne, sleep).catch((error: unknown) => error)).toBe(second);
    expect(count()).toBe(2);
  });

  it('keeps the network retry apart from the busy retries', async () => {
    const { call, count } = script([
      new ApiError('throttled'),
      new ApiError('network'),
      new ApiError('throttled'),
    ]);
    const { sleep, delays } = recordingSleep();
    await expect(withRetries(call, almostOne, sleep)).resolves.toBe('ok');
    expect(count()).toBe(4);
    expect(delays).toEqual([999, 999, 1999]);
  });

  it.each(['client', 'server', 'timeout'] as const)('never retries %s', async (kind) => {
    const [only] = errors(kind, 1);
    const { call, count } = script([only]);
    const { sleep, delays } = recordingSleep();
    expect(await withRetries(call, almostOne, sleep).catch((error: unknown) => error)).toBe(only);
    expect(count()).toBe(1);
    expect(delays).toEqual([]);
  });

  it('never retries an AbortError or another error', async () => {
    for (const thrown of [new DOMException('superseded', 'AbortError'), new Error('bug')]) {
      const { call, count } = script([thrown]);
      const { sleep, delays } = recordingSleep();
      expect(await withRetries(call, almostOne, sleep).catch((error: unknown) => error)).toBe(
        thrown,
      );
      expect(count()).toBe(1);
      expect(delays).toEqual([]);
    }
  });
});
