import { describe, expect, it } from 'vitest';
import {
  DURATION,
  clamp01,
  easeOutCubic,
  easeOutSoft,
  eveningConfetti,
  morningConfetti,
  pieceX,
  pieceY,
  window01,
  type ConfettiPiece,
  type Field,
} from './celebrationMath';

// A small deterministic generator so particle tests don't flake.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const field: Field = {
  width: 393,
  height: 852,
  origin: { x: 330, y: 250 },
  paletteSize: 6,
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('easing', () => {
  it('starts at 0 and ends at 1', () => {
    for (const ease of [easeOutCubic, easeOutSoft]) {
      expect(ease(0)).toBeCloseTo(0, 5);
      expect(ease(1)).toBeCloseTo(1, 5);
    }
  });

  it('easeOutSoft overshoots, but only slightly', () => {
    const peak = Math.max(
      ...Array.from({ length: 101 }, (_, i) => easeOutSoft(i / 100)),
    );
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.05);
  });

  it('clamp01 and window01 stay within 0-1', () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(4)).toBe(1);
    expect(window01(50, 100, 200)).toBe(0);
    expect(window01(200, 100, 200)).toBe(0.5);
    expect(window01(900, 100, 200)).toBe(1);
  });
});

describe('confetti physics', () => {
  const dropped: ConfettiPiece = {
    ...morningConfetti(field, seeded(1))[0],
    x0: 100,
    y0: -20,
    vx0: 0,
    vy0: 0,
    vt: 400,
    drag: 2,
    sway: 0,
  };
  const popped: ConfettiPiece = {
    ...dropped,
    x0: 300,
    y0: 250,
    vy0: -900,
    vt: 400,
    drag: 2,
  };

  it('starts exactly at its start position', () => {
    expect(pieceX(dropped, 0)).toBeCloseTo(100, 5);
    expect(pieceY(dropped, 0)).toBeCloseTo(-20, 5);
  });

  it('a dropped piece only ever moves down, approaching terminal speed', () => {
    let prev = pieceY(dropped, 0);
    for (let t = 0.05; t <= 3; t += 0.05) {
      const y = pieceY(dropped, t);
      expect(y).toBeGreaterThan(prev);
      prev = y;
    }
    const speed = (pieceY(dropped, 3.05) - pieceY(dropped, 3)) / 0.05;
    expect(speed).toBeGreaterThan(395);
    expect(speed).toBeLessThan(405);
  });

  it('a launched piece rises, slows, turns around, then falls', () => {
    const ys = Array.from({ length: 80 }, (_, i) => pieceY(popped, i * 0.05));
    const apex = Math.min(...ys);
    expect(apex).toBeLessThan(250 - 100);
    expect(ys[ys.length - 1]).toBeGreaterThan(apex);
    expect(ys.indexOf(apex)).toBeGreaterThan(0);
  });

  it('sway stays within its amplitude', () => {
    const swaying = { ...dropped, sway: 30, vx0: 0 };
    for (let t = 0; t < 4; t += 0.1) {
      expect(Math.abs(pieceX(swaying, t) - 100)).toBeLessThanOrEqual(30.001);
    }
  });
});

describe('morningConfetti', () => {
  const pieces = morningConfetti(field, seeded(7));
  const cascade = pieces.filter((p) => p.y0 < 0);
  const poppers = pieces.filter((p) => p.y0 >= 0);

  it('makes unique pieces, mostly a cascade with a few poppers', () => {
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
    expect(cascade.length).toBe(60);
    expect(poppers.length).toBe(16);
  });

  it('the cascade starts above the screen and covers its full width', () => {
    for (const p of cascade) {
      expect(p.y0).toBeLessThan(0);
      expect(p.x0).toBeGreaterThanOrEqual(0);
      expect(p.x0).toBeLessThanOrEqual(field.width);
    }
    const xs = cascade.map((p) => p.x0);
    expect(Math.min(...xs)).toBeLessThan(field.width * 0.1);
    expect(Math.max(...xs)).toBeGreaterThan(field.width * 0.9);
  });

  it('poppers launch upward from the handle', () => {
    for (const p of poppers) {
      expect(p.y0).toBe(field.origin.y);
      expect(Math.abs(p.x0 - field.origin.x)).toBeLessThanOrEqual(12);
      expect(p.vy0).toBeLessThan(0);
    }
  });

  it('every piece is different, in speed, shape, and motion', () => {
    expect(new Set(pieces.map((p) => p.shape)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(pieces.map((p) => p.vt.toFixed(1))).size).toBeGreaterThan(
      pieces.length * 0.9,
    );
    expect(
      new Set(pieces.map((p) => p.swayPhase.toFixed(2))).size,
    ).toBeGreaterThan(pieces.length * 0.9);
  });

  it('finishes within the morning duration and uses valid palette indexes', () => {
    for (const p of pieces) {
      expect(p.delay + p.life).toBeLessThan(DURATION.morning);
      expect(p.colorIndex).toBeGreaterThanOrEqual(0);
      expect(p.colorIndex).toBeLessThan(field.paletteSize);
      expect(p.w).toBeGreaterThan(0);
      expect(p.h).toBeGreaterThan(0);
    }
  });

  it('is different every time with the default generator', () => {
    const a = morningConfetti(field).map((p) => p.x0);
    const b = morningConfetti(field).map((p) => p.x0);
    expect(a).not.toEqual(b);
  });
});

describe('eveningConfetti', () => {
  const evening = eveningConfetti({ ...field, paletteSize: 5 }, seeded(11));
  const morning = morningConfetti(field, seeded(7));

  it('also falls from the top across the width, with a few gentle lofts', () => {
    const cascade = evening.filter((p) => p.y0 < 0);
    expect(cascade.length).toBe(36);
    expect(evening.length - cascade.length).toBe(8);
    const xs = cascade.map((p) => p.x0);
    expect(Math.min(...xs)).toBeLessThan(field.width * 0.15);
    expect(Math.max(...xs)).toBeGreaterThan(field.width * 0.85);
  });

  it('is much slower and softer than morning', () => {
    expect(mean(evening.map((p) => p.vt))).toBeLessThan(
      mean(morning.map((p) => p.vt)) / 3,
    );
    expect(mean(evening.map((p) => Math.abs(p.spin)))).toBeLessThan(
      mean(morning.map((p) => Math.abs(p.spin))),
    );
  });

  it('uses petals, dots, and sparkles only, and finishes within the evening duration', () => {
    for (const p of evening) {
      expect(['petal', 'dot', 'sparkle']).toContain(p.shape);
      expect(p.delay + p.life).toBeLessThan(DURATION.evening);
      expect(p.colorIndex).toBeLessThan(5);
    }
  });
});
