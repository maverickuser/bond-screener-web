// Retries of a screener call (LLD 3.2, 4.1): throttled and unavailable are retried up to 3 times and
// a network error once, each after a full-jitter wait; nothing else is retried. The random source
// and sleep are injected, so tests use a fixed sequence and fake timers.
import { ApiError } from './errors';

/** Random returns a number in [0, 1), as the state module's random source does. */
export type Random = () => number;

/** Sleep resolves after `ms` milliseconds. */
export type Sleep = (ms: number) => Promise<void>;

/** BUSY_CAPS_MS are the full-jitter caps before retries 1, 2 and 3 of throttled or unavailable. */
export const BUSY_CAPS_MS: readonly number[] = [1_000, 2_000, 4_000];

/** NETWORK_CAPS_MS is the full-jitter cap before the single retry of a network error. */
export const NETWORK_CAPS_MS: readonly number[] = [1_000];

/** RetryClass is the retry budget an error draws on. */
type RetryClass = 'busy' | 'network';

/** retryClassOf returns the budget for an error, or null when it is never retried. */
function retryClassOf(error: unknown): RetryClass | null {
  if (!(error instanceof ApiError)) {
    return null;
  }
  if (error.kind === 'throttled' || error.kind === 'unavailable') {
    return 'busy';
  }
  return error.kind === 'network' ? 'network' : null;
}

/** CAPS_MS are the caps of each budget, one per retry. */
const CAPS_MS: Readonly<Record<RetryClass, readonly number[]>> = {
  busy: BUSY_CAPS_MS,
  network: NETWORK_CAPS_MS,
};

/**
 * withRetries runs `call` and returns its result. Throttled and unavailable share one budget of 3
 * retries and a network error has its own single retry; before each retry it sleeps a uniformly
 * random time below that retry's cap. Any other error, an AbortError included, is thrown at once,
 * and the last error is thrown when its budget is used.
 */
export async function withRetries<T>(
  call: () => Promise<T>,
  random: Random,
  sleep: Sleep,
): Promise<T> {
  const used: Record<RetryClass, number> = { busy: 0, network: 0 };
  for (;;) {
    try {
      return await call();
    } catch (error) {
      const retryClass = retryClassOf(error);
      const cap = retryClass === null ? undefined : CAPS_MS[retryClass][used[retryClass]];
      if (retryClass === null || cap === undefined) {
        throw error;
      }
      used[retryClass] += 1;
      await sleep(Math.floor(random() * cap));
    }
  }
}
