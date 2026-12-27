// Where an info mark's popover goes, from screen measurements only (decision 0041).

/** GAP is the space between the button and its popover, in pixels. */
export const GAP = 6;

/** MARGIN is the least space between the popover and the viewport's edge, in pixels. */
export const MARGIN = 8;

/** Size is a width and a height in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * popoverPosition returns the popover's top left corner: below the button and aligned a little to
 * its left, above it when it does not fit below and there is more room above, and in every case
 * kept inside the viewport.
 */
export function popoverPosition(
  button: { readonly top: number; readonly bottom: number; readonly left: number },
  popover: Size,
  viewport: Size,
): { readonly top: number; readonly left: number } {
  const below = button.bottom + GAP;
  const above = button.top - GAP - popover.height;
  const flip =
    below + popover.height > viewport.height - MARGIN &&
    button.top > viewport.height - button.bottom;
  const clamp = (value: number, size: number, room: number): number =>
    Math.max(MARGIN, Math.min(value, room - size - MARGIN));
  return {
    top: clamp(flip ? above : below, popover.height, viewport.height),
    left: clamp(button.left - MARGIN, popover.width, viewport.width),
  };
}

/** Box is a rectangle's edges in viewport coordinates. */
export interface Box {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

/** isOutOfView reports whether the button lies wholly outside a box that shows it. */
export function isOutOfView(button: Box, bounds: readonly Box[]): boolean {
  return bounds.some(
    (box) =>
      button.bottom < box.top ||
      button.top > box.bottom ||
      button.right < box.left ||
      button.left > box.right,
  );
}
