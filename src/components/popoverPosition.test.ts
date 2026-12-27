// U-WEB-59: where the info popover goes (decision 0041).
import { describe, expect, it } from 'vitest';
import { popoverPosition } from './popoverPosition';

const viewport = { width: 1000, height: 800 };
const popover = { width: 300, height: 200 };

describe('U-WEB-59 popoverPosition', () => {
  it('opens below the button, a little to its left', () => {
    expect(popoverPosition({ top: 100, bottom: 128, left: 400 }, popover, viewport)).toEqual({
      top: 134,
      left: 392,
    });
  });

  it('flips above a button near the foot of the window', () => {
    expect(popoverPosition({ top: 700, bottom: 728, left: 400 }, popover, viewport).top).toBe(494);
  });

  it('stays inside the viewport at every edge', () => {
    expect(popoverPosition({ top: 100, bottom: 128, left: 990 }, popover, viewport).left).toBe(692);
    expect(popoverPosition({ top: 100, bottom: 128, left: 0 }, popover, viewport).left).toBe(8);
    const tall = { width: 300, height: 790 };
    expect(popoverPosition({ top: 300, bottom: 328, left: 400 }, tall, viewport).top).toBe(8);
  });
});
