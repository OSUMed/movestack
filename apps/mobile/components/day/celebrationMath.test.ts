import { describe, expect, it } from 'vitest';
import {
  DURATION,
  PALETTE_SIZE,
  clamp01,
  easeOutCubic,
  easeOutSoft,
  eveningConfetti,
  morningConfetti,
  pieceX,
  pieceY,
  resolveStyle,
  seasonFor,
  energyShapesFor,
  shapesFor,
  tallyTicks,
  window01,
  type ConfettiPiece,
  type Field,
  type StyleId,
} from './celebrationMath';

// A small deterministic generator so particle tests don't flake.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const STYLE_IDS: StyleId[] = [
  'confetti',
  'autumn',
  'winter',
  'spring',
  'summer',
];
const field = (style: StyleId): Field => ({
  width: 393,
  height: 852,
  origin: { x: 330, y: 250 },
  style,
});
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

describe('seasons and style choice', () => {
  it('maps every month to a season (northern hemisphere)', () => {
    const season = (month: number) => seasonFor(new Date(2026, month, 15));
    expect([0, 1, 11].map(season)).toEqual(['winter', 'winter', 'winter']);
    expect([2, 3, 4].map(season)).toEqual(['spring', 'spring', 'spring']);
    expect([5, 6, 7].map(season)).toEqual(['summer', 'summer', 'summer']);
    expect([8, 9, 10].map(season)).toEqual(['autumn', 'autumn', 'autumn']);
  });

  it('switches on the first of the month, not mid-month', () => {
    expect(seasonFor(new Date(2026, 10, 30))).toBe('autumn');
    expect(seasonFor(new Date(2026, 11, 1))).toBe('winter');
    expect(seasonFor(new Date(2027, 1, 28))).toBe('winter');
    expect(seasonFor(new Date(2027, 2, 1))).toBe('spring');
  });

  it('seasonal follows the date; a fixed choice ignores it', () => {
    const november = new Date(2026, 10, 27);
    expect(resolveStyle('seasonal', 'starlight', november)).toBe('autumn');
    expect(resolveStyle('winter', 'starlight', november)).toBe('winter');
    expect(resolveStyle('confetti', 'starlight', november)).toBe('confetti');
  });

  it('theme maps each existing theme to a style, unknown to confetti', () => {
    const now = new Date(2026, 10, 27);
    expect(resolveStyle('theme', 'coastal-night', now)).toBe('ocean');
    expect(resolveStyle('theme', 'warm-forest', now)).toBe('spring');
    expect(resolveStyle('theme', 'mint-lilac', now)).toBe('winter');
    expect(resolveStyle('theme', 'golden-grove', now)).toBe('autumn');
    expect(resolveStyle('theme', 'starlight', now)).toBe('night');
    expect(resolveStyle('theme', 'autumn-cafe', now)).toBe('autumn');
    expect(resolveStyle('theme', 'nope', now)).toBe('confetti');
  });
});

describe('seasonal shapes', () => {
  it('each season brings its own signature shape, plus some confetti', () => {
    expect(shapesFor('autumn', 'morning')).toEqual(
      expect.arrayContaining(['maple', 'leaf', 'rect']),
    );
    expect(shapesFor('winter', 'morning')).toEqual(
      expect.arrayContaining(['snowflake']),
    );
    expect(shapesFor('spring', 'morning')).toEqual(
      expect.arrayContaining(['blossom', 'petal']),
    );
  });

  it('classic confetti uses none of the seasonal shapes', () => {
    for (const tone of ['morning', 'evening'] as const) {
      for (const shape of ['leaf', 'maple', 'snowflake', 'blossom'] as const) {
        expect(shapesFor('confetti', tone)).not.toContain(shape);
      }
    }
  });
});

describe('layers', () => {
  it.each(STYLE_IDS)(
    '%s: energy is smaller and lighter than the celebration',
    (style) => {
      const pieces = morningConfetti(field(style), seeded(4));
      const size = (layer: string) =>
        mean(pieces.filter((p) => p.layer === layer).map((p) => p.w * p.h));
      expect(size('energy')).toBeLessThan(size('celebration'));
      for (const p of pieces.filter((q) => q.layer === 'energy')) {
        expect(p.alpha).toBeLessThanOrEqual(1);
        expect(p.glow).toBeGreaterThanOrEqual(0);
      }
    },
  );

  it('morning energy leaves outward; evening energy gathers inward', () => {
    const f = field('autumn');
    for (const p of morningConfetti(f, seeded(5)).filter(
      (q) => q.layer === 'energy',
    )) {
      expect(p.converge).toBe(false);
    }
    for (const p of eveningConfetti(f, seeded(5)).filter(
      (q) => q.layer === 'energy',
    )) {
      expect(p.converge).toBe(true);
    }
  });
});

describe('falling physics', () => {
  const base = morningConfetti(field('confetti'), seeded(1))[0];
  const dropped: ConfettiPiece = {
    ...base,
    x0: 100,
    y0: -20,
    vx0: 0,
    vy0: 0,
    vt: 400,
    drag: 2,
    sway: 0,
  };
  const popped: ConfettiPiece = { ...dropped, x0: 300, y0: 250, vy0: -900 };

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
    const swaying = { ...dropped, sway: 30 };
    for (let t = 0; t < 4; t += 0.1) {
      expect(Math.abs(pieceX(swaying, t) - 100)).toBeLessThanOrEqual(30.001);
    }
  });
});

describe.each(STYLE_IDS)('%s style', (style) => {
  const f = field(style);
  const morning = morningConfetti(f, seeded(7));
  const evening = eveningConfetti(f, seeded(11));

  it('morning: unique pieces, a full-width cascade from above, poppers from the handle', () => {
    expect(new Set(morning.map((p) => p.id)).size).toBe(morning.length);
    const cascade = morning.filter((p) => p.layer === 'celebration');
    const poppers = morning.filter((p) => p.layer === 'energy');
    expect(cascade).toHaveLength(60);
    expect(poppers).toHaveLength(40);
    for (const p of cascade) expect(p.y0).toBeLessThan(0);
    const xs = cascade.map((p) => p.x0);
    expect(Math.min(...xs)).toBeLessThan(f.width * 0.1);
    expect(Math.max(...xs)).toBeGreaterThan(f.width * 0.9);
    for (const p of poppers) {
      expect(Math.abs(p.y0 - f.origin.y)).toBeLessThan(30);
      expect(p.vy0).toBeLessThan(0);
    }
  });

  it('evening: a full-width drift from above, plus pieces gathering at the handle', () => {
    const cascade = evening.filter((p) => p.layer === 'celebration');
    expect(cascade).toHaveLength(36);
    expect(evening.filter((p) => p.layer === 'energy')).toHaveLength(34);
    const xs = cascade.map((p) => p.x0);
    expect(Math.min(...xs)).toBeLessThan(f.width * 0.15);
    expect(Math.max(...xs)).toBeGreaterThan(f.width * 0.85);
  });

  it('only uses its own shapes, and valid colors and sizes', () => {
    const allowed = (p: ConfettiPiece, tone: 'morning' | 'evening') =>
      p.layer === 'energy' ? energyShapesFor(style) : shapesFor(style, tone);
    for (const p of morning) {
      expect(allowed(p, 'morning')).toContain(p.shape);
      expect(p.colorIndex).toBeGreaterThanOrEqual(0);
      expect(p.colorIndex).toBeLessThan(PALETTE_SIZE);
      expect(p.w).toBeGreaterThan(0);
      expect(p.h).toBeGreaterThan(0);
    }
    for (const p of evening) {
      expect(allowed(p, 'evening')).toContain(p.shape);
      expect(p.colorIndex).toBeLessThan(PALETTE_SIZE);
    }
  });

  it('finishes within each tone duration', () => {
    for (const p of morning) {
      expect(p.delay + p.life).toBeLessThan(DURATION.morning);
    }
    for (const p of evening) {
      expect(p.delay + p.life).toBeLessThan(DURATION.evening);
    }
  });

  it('night is slower and softer than morning', () => {
    const cascade = (pieces: ConfettiPiece[]) =>
      pieces.filter((p) => p.layer === 'celebration');
    expect(mean(cascade(evening).map((p) => p.vt))).toBeLessThan(
      mean(cascade(morning).map((p) => p.vt)),
    );
    expect(mean(cascade(evening).map((p) => Math.abs(p.spin)))).toBeLessThan(
      mean(cascade(morning).map((p) => Math.abs(p.spin))),
    );
  });

  it('night pieces fall all the way down: each reaches the bottom of the screen', () => {
    for (const p of evening.filter((piece) => piece.layer === 'celebration')) {
      // Just before its fade finishes, the piece has crossed the full screen.
      expect(pieceY(p, (p.life - 150) / 1000)).toBeGreaterThan(f.height + 100);
    }
  });

  it('every piece moves differently', () => {
    const morning = morningConfetti(f, seeded(7)).filter(
      (p) => p.layer === 'celebration',
    );
    expect(new Set(morning.map((p) => p.vt.toFixed(1))).size).toBeGreaterThan(
      morning.length * 0.8,
    );
    expect(
      new Set(morning.map((p) => p.swayPhase.toFixed(2))).size,
    ).toBeGreaterThan(morning.length * 0.8);
  });
});

describe('seasonal movement', () => {
  const avgFall = (style: StyleId) =>
    mean(
      morningConfetti(field(style), seeded(3))
        .filter((p) => p.layer === 'celebration')
        .map((p) => p.vt),
    );
  const avgSway = (style: StyleId) =>
    mean(
      morningConfetti(field(style), seeded(3))
        .filter((p) => p.layer === 'celebration')
        .map((p) => p.sway),
    );

  it('snow falls slower than leaves, and leaves slower than confetti', () => {
    expect(avgFall('winter')).toBeLessThan(avgFall('autumn'));
    expect(avgFall('autumn')).toBeLessThan(avgFall('confetti'));
  });

  it('leaves and snow wander more than confetti', () => {
    expect(avgSway('autumn')).toBeGreaterThan(avgSway('confetti'));
    expect(avgSway('winter')).toBeGreaterThan(avgSway('confetti'));
  });

  it('snowflakes turn more slowly than other shapes', () => {
    const pieces = morningConfetti(field('winter'), seeded(5)).filter(
      (p) => p.layer === 'celebration',
    );
    const flakes = pieces.filter((p) => p.shape === 'snowflake');
    const others = pieces.filter((p) => p.shape !== 'snowflake');
    expect(flakes.length).toBeGreaterThan(5);
    expect(mean(flakes.map((p) => Math.abs(p.spin)))).toBeLessThan(
      mean(others.map((p) => Math.abs(p.spin))),
    );
  });

  it('is different every time with the default generator', () => {
    const a = morningConfetti(field('autumn')).map((p) => p.x0);
    const b = morningConfetti(field('autumn')).map((p) => p.x0);
    expect(a).not.toEqual(b);
  });
});

describe('night gathering', () => {
  it.each(STYLE_IDS)(
    '%s: gatherers start around the handle and settle on it',
    (style) => {
      const f = field(style);
      const gatherers = eveningConfetti(f, seeded(21)).filter(
        (p) => p.layer === 'energy',
      );
      expect(gatherers).toHaveLength(34);
      for (const p of gatherers) {
        const startDistance = Math.hypot(p.x0 - f.origin.x, p.y0 - f.origin.y);
        expect(startDistance).toBeGreaterThan(85);
        expect(startDistance).toBeLessThan(235);
        // After a moment they have glided in and come to rest on the handle.
        const endDistance = Math.hypot(
          pieceX(p, 1.6) - f.origin.x,
          pieceY(p, 1.6) - f.origin.y,
        );
        expect(endDistance).toBeLessThan(15);
        // They never fall: gathering only moves toward the handle.
        expect(p.vt).toBe(0);
      }
    },
  );

  it('morning has nothing gathering: it only bursts outward', () => {
    const f = field('confetti');
    for (const p of morningConfetti(f, seeded(2))) {
      expect(p.vy0).not.toBeNaN();
      if (p.layer === 'celebration') expect(p.vt).toBeGreaterThan(0);
    }
  });
});

describe('tallyTicks', () => {
  it('lights one tick per exercise, in order, for a normal day', () => {
    const tally = tallyTicks([true, false, true, true]);
    expect(tally.ticks).toEqual([true, false, true, true]);
    expect(tally.calm).toBe(false);
  });

  it('shows a calm, evenly lit ring when nothing was scheduled', () => {
    const tally = tallyTicks([]);
    expect(tally.calm).toBe(true);
    expect(tally.ticks).toHaveLength(12);
    expect(tally.ticks.every((tick) => tick === false)).toBe(true);
  });

  it('keeps an unfinished day honest: unfinished ticks are simply unlit', () => {
    expect(tallyTicks([false, false, false]).ticks).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('groups a long day into twelve ticks', () => {
    const allDone = tallyTicks(Array.from({ length: 30 }, () => true));
    expect(allDone.ticks).toHaveLength(12);
    expect(allDone.ticks.every(Boolean)).toBe(true);
    const firstHalf = tallyTicks(Array.from({ length: 24 }, (_, i) => i < 12));
    expect(firstHalf.ticks.slice(0, 6).every(Boolean)).toBe(true);
    expect(firstHalf.ticks.slice(6).some(Boolean)).toBe(false);
  });

  it('handles the 12 and 13 exercise boundary', () => {
    expect(
      tallyTicks(Array.from({ length: 12 }, () => true)).ticks,
    ).toHaveLength(12);
    expect(
      tallyTicks(Array.from({ length: 13 }, () => true)).ticks,
    ).toHaveLength(12);
  });

  it('does not mutate its input', () => {
    const input = [true, false];
    tallyTicks(input).ticks.push(true);
    expect(input).toEqual([true, false]);
  });
});
