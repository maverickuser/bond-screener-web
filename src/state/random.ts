// The random source (LLD 2.1, 3.2): the only file that calls Math.random. Code that needs jitter
// takes a RandomSource as a parameter, so tests pass a fixed sequence.

/** RandomSource returns a number in [0, 1), as Math.random does. */
export type RandomSource = () => number;

/** systemRandom is the browser's random source, injected by app wherever jitter is needed. */
export const systemRandom: RandomSource = () => Math.random();
