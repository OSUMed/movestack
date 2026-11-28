import { describe, expect, it } from 'vitest';
import { menuHeight, placeMenu } from './menuPlacement';

const SCREEN = { width: 390, height: 844 };
const INSETS = { top: 59, bottom: 34 };
const row = (y: number, height = 64) => ({ x: 0, y, width: 358, height });

describe('menu height', () => {
  it('counts items, group dividers and padding', () => {
    // 5 items, 3 groups: 5*48 + 2*9 + 12
    expect(menuHeight([2, 2, 1])).toBe(270);
    expect(menuHeight([1])).toBe(60);
  });
});

describe('menu placement', () => {
  const h = menuHeight([2, 2, 1]);

  it('goes below a row near the top', () => {
    const p = placeMenu(row(200), h, SCREEN, INSETS);
    expect(p.placement).toBe('below');
    expect(p.y).toBe(200 + 64 + 8);
    expect(p.rowShift).toBe(0);
  });

  it('goes above a row near the bottom', () => {
    const p = placeMenu(row(700), h, SCREEN, INSETS);
    expect(p.placement).toBe('above');
    expect(p.y).toBe(700 - 8 - h);
    expect(p.rowShift).toBe(0);
  });

  it('moves a mid-screen row and its menu together when neither side fits', () => {
    // 300 high free space either side is < 270 only for a tall menu; use a
    // tall menu to force the block case.
    const tall = menuHeight([3, 3, 3]);
    const p = placeMenu(row(420), tall, SCREEN, INSETS);
    expect(p.rowShift).not.toBe(0);
    // The block still ends inside the bottom safe area.
    expect(p.y + tall).toBeLessThanOrEqual(SCREEN.height - INSETS.bottom - 16);
    // And the shifted row still starts below the top safe area.
    expect(420 + p.rowShift).toBeGreaterThanOrEqual(INSETS.top + 16);
  });

  it('keeps the menu horizontally on screen', () => {
    const wide = placeMenu(
      { x: 300, y: 200, width: 80, height: 64 },
      h,
      SCREEN,
      INSETS,
    );
    expect(wide.x + wide.width).toBeLessThanOrEqual(SCREEN.width - 16);
    const left = placeMenu(
      { x: 0, y: 200, width: 358, height: 64 },
      h,
      SCREEN,
      INSETS,
    );
    expect(left.x).toBe(16);
  });

  it('narrows the menu on a small screen', () => {
    const p = placeMenu(
      row(200),
      h,
      { width: 280, height: 568 },
      { top: 20, bottom: 0 },
    );
    expect(p.width).toBe(248);
  });

  it('never places the menu above the top safe area, even for a huge menu', () => {
    const p = placeMenu(row(300, 500), 900, SCREEN, INSETS);
    expect(p.y).toBeGreaterThanOrEqual(INSETS.top + 16);
  });
});
