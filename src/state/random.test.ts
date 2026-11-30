// The random source (LLD 2.1): the injected source for jitter.
import { describe, expect, it } from 'vitest';
import { systemRandom } from './random';

describe('systemRandom', () => {
  it('returns numbers in [0, 1)', () => {
    for (let i = 0; i < 100; i++) {
      const value = systemRandom();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
