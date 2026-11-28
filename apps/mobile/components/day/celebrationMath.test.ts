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
  SHIMMER_AT_MS,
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
    expect(shapesFor('autumn')).toEqual(
      expect.arrayContaining(['maple', 'leaf', 'rect']),
    );
    expect(shapesFor('winter')).toEqual(expect.arrayContaining(['snowflake']));
    expect(shapesFor('spring')).toEqual(
      expect.arrayContaining(['blossom', 'petal']),
    );
  });

  it('classic confetti uses none of the seasonal shapes', () => {
    for (const shape of ['leaf', 'maple', 'snowflake', 'blossom'] as const) {
      expect(shapesFor('confetti')).not.toContain(shape);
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

  it('morning energy leaves outward; evening energy gathers inward, then shimmers', () => {
    const f = field('autumn');
    for (const p of morningConfetti(f, seeded(5)).filter(
      (q) => q.layer === 'energy',
    )) {
      expect(p.converge).toBe(false);
    }
    const evening = eveningConfetti(f, seeded(5));
    expect(evening.filter((q) => q.converge)).toHaveLength(60);
    expect(evening.filter((q) => !q.converge)).toHaveLength(28);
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

  it('evening: no cascade, only gathering energy and a closing shimmer', () => {
    expect(evening.every((p) => p.layer === 'energy')).toBe(true);
    expect(evening.filter((p) => p.converge)).toHaveLength(60);
    expect(evening.filter((p) => !p.converge)).toHaveLength(28);
  });

  it('only uses its own shapes, and valid colors and sizes', () => {
    const allowed = (p: ConfettiPiece) =>
      p.layer === 'energy' ? energyShapesFor(style) : shapesFor(style);
    for (const p of morning) {
      expect(allowed(p)).toContain(p.shape);
      expect(p.colorIndex).toBeGreaterThanOrEqual(0);
      expect(p.colorIndex).toBeLessThan(PALETTE_SIZE);
      expect(p.w).toBeGreaterThan(0);
      expect(p.h).toBeGreaterThan(0);
    }
    for (const p of evening) {
      expect(allowed(p)).toContain(p.shape);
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

describe('night convergence', () => {
  it.each(STYLE_IDS)(
    '%s: particles of many sizes start around the handle and settle on it',
    (style) => {
      const f = field(style);
      const all = eveningConfetti(f, seeded(21));
      const gatherers = all.filter((p) => p.converge);
      for (const p of gatherers) {
        const startDistance = Math.hypot(p.x0 - f.origin.x, p.y0 - f.origin.y);
        expect(startDistance).toBeGreaterThan(75);
        expect(startDistance).toBeLessThan(275);
        // After a moment they have glided in and come to rest on the handle.
        const endDistance = Math.hypot(
          pieceX(p, 1.8) - f.origin.x,
          pieceY(p, 1.8) - f.origin.y,
        );
        expect(endDistance).toBeLessThan(15);
        // They never fall: gathering only moves toward the handle.
        expect(p.vt).toBe(0);
      }
      // Sizes vary a lot, so the cloud has depth.
      const sizes = gatherers.map((p) => p.w);
      expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(3);
      // Arrivals are staggered rather than all at once.
      const arrivals = gatherers.map((p) => p.delay);
      expect(Math.max(...arrivals) - Math.min(...arrivals)).toBeGreaterThan(
        500,
      );
    },
  );

  it.each(STYLE_IDS)(
    '%s: a radial shimmer blooms at the handle when they arrive, then settles close by',
    (style) => {
      const f = field(style);
      const shimmer = eveningConfetti(f, seeded(8)).filter((p) => !p.converge);
      for (const p of shimmer) {
        expect(p.delay).toBeGreaterThanOrEqual(SHIMMER_AT_MS);
        expect(p.x0).toBe(f.origin.x);
        expect(p.y0).toBe(f.origin.y);
        // It brakes hard: far from the handle it is not, and it ends nearby.
        const rest = Math.hypot(
          pieceX(p, 2) - f.origin.x,
          pieceY(p, 2) - f.origin.y,
        );
        expect(rest).toBeGreaterThan(30);
        expect(rest).toBeLessThan(130);
        expect(p.delay + p.life).toBeLessThan(DURATION.evening);
      }
      // Spread all the way around, not to one side.
      const angles = shimmer.map((p) => Math.atan2(p.vy0, p.vx0));
      expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(5);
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

describe('new theme ritual identities', () => {
  it.each([
    ['ink-paper', 'brush-leaf', 'spark'],
    ['kyoto', 'bamboo-leaf', 'mote'],
    ['alpine', 'alpine-crystal', 'glint'],
    ['rosewood', 'rose-petal', 'spark'],
  ] as const)(
    '%s uses its own cascade and both energy directions',
    (id, object, energy) => {
      const now = new Date(2026, 10, 28);
      const style = resolveStyle('theme', id, now);
      expect(style).toBe(id);
      expect(resolveStyle('ocean', id, now)).toBe('ocean');
      expect(resolveStyle('seasonal', id, now)).toBe('autumn');
      const morning = morningConfetti(field(style), seeded(42));
      expect(
        new Set(
          morning.filter((p) => p.layer === 'celebration').map((p) => p.shape),
        ),
      ).toEqual(new Set([object]));
      expect(
        morning
          .filter((p) => p.layer === 'energy')
          .every((p) => p.shape === energy && !p.converge),
      ).toBe(true);
      const nightEnergy = eveningConfetti(field(style), seeded(42)).filter(
        (p) => p.layer === 'energy',
      );
      expect(nightEnergy.length).toBeGreaterThan(0);
      expect(nightEnergy.every((p) => p.shape === energy)).toBe(true);
      expect(nightEnergy.some((p) => p.converge)).toBe(true);
      expect(
        nightEnergy.some((p) => !p.converge && p.delay >= SHIMMER_AT_MS),
      ).toBe(true);
    },
  );
});
