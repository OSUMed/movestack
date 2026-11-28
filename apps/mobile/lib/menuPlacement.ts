/**
 * Where a context menu goes relative to the row it belongs to. Pure, so the
 * edge cases (a row near the top or bottom of the screen, a tall menu) are
 * tested rather than hoped for.
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Placement {
  /** Menu top-left, in window coordinates. */
  x: number;
  y: number;
  width: number;
  placement: 'below' | 'above';
  /** How far the lifted row moves (vertically) to make room, usually 0. */
  rowShift: number;
}

export const MENU_ITEM_HEIGHT = 48;
export const MENU_GROUP_GAP = 9;
export const MENU_PADDING = 6;
export const MENU_MAX_WIDTH = 272;
export const MENU_MARGIN = 16;
const GAP = 8;

/** The menu's height from its content: items, dividers between groups, and
 * padding. */
export function menuHeight(groupSizes: readonly number[]) {
  const items = groupSizes.reduce((a, b) => a + b, 0);
  return (
    items * MENU_ITEM_HEIGHT +
    Math.max(0, groupSizes.length - 1) * MENU_GROUP_GAP +
    MENU_PADDING * 2
  );
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), Math.max(min, max));

export function placeMenu(
  row: Rect,
  height: number,
  screen: { width: number; height: number },
  insets: { top: number; bottom: number },
): Placement {
  const width = Math.min(MENU_MAX_WIDTH, screen.width - MENU_MARGIN * 2);
  // Left-aligned with the row's content, kept fully on screen.
  const x = clamp(
    row.x + MENU_MARGIN,
    MENU_MARGIN,
    screen.width - MENU_MARGIN - width,
  );
  const safeTop = insets.top + MENU_MARGIN;
  const safeBottom = screen.height - insets.bottom - MENU_MARGIN;
  const rowBottom = row.y + row.height;
  const below = safeBottom - rowBottom - GAP;
  const above = row.y - safeTop - GAP;

  if (below >= height) {
    return { x, y: rowBottom + GAP, width, placement: 'below', rowShift: 0 };
  }
  if (above >= height) {
    return {
      x,
      y: row.y - GAP - height,
      width,
      placement: 'above',
      rowShift: 0,
    };
  }
  // Neither side has room: move the row and its menu together as one block.
  const block = row.height + GAP + height;
  if (block <= safeBottom - safeTop) {
    const top = clamp(row.y, safeTop, safeBottom - block);
    return {
      x,
      y: top + row.height + GAP,
      width,
      placement: 'below',
      rowShift: top - row.y,
    };
  }
  // A very tall row: pin the menu to the safe bottom edge.
  return {
    x,
    y: Math.max(safeTop, safeBottom - height),
    width,
    placement: 'below',
    rowShift: 0,
  };
}
