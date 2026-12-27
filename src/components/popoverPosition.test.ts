// U-WEB-59: where the info popover goes (decision 0041).
import { describe, expect, it } from 'vitest';
import { isOutOfView, popoverPosition } from './popoverPosition';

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

describe('U-WEB-66 isOutOfView (decision 0043)', () => {
  const screenBox = { top: 0, bottom: 800, left: 0, right: 400 };
  const at = (top: number, left: number) => ({ top, bottom: top + 28, left, right: left + 28 });

  it('is true only for a button wholly outside a box that shows it', () => {
    expect(isOutOfView(at(100, 100), [screenBox])).toBe(false);
    expect(isOutOfView(at(-20, 100), [screenBox])).toBe(false);
    for (const button of [at(-40, 100), at(810, 100), at(100, -40), at(100, 410)]) {
      expect(isOutOfView(button, [screenBox])).toBe(true);
    }
    expect(isOutOfView(at(100, 100), [screenBox, { ...screenBox, top: 200 }])).toBe(true);
  });
});
