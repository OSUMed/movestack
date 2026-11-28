import { describe, expect, it } from 'vitest';
import {
  DURATION,
  clamp01,
  easeInOutSine,
  easeOutBack,
  easeOutCubic,
  easeOutSoft,
  eveningParticles,
  morningParticles,
  pick,
  window01,
} from './celebrationMath';

// A small deterministic generator so particle tests don't flake.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('easing', () => {
  it('starts at 0 and ends at 1', () => {
    for (const ease of [
      easeOutCubic,
      easeOutBack,
      easeOutSoft,
      easeInOutSine,
    ]) {
      expect(ease(0)).toBeCloseTo(0, 5);
      expect(ease(1)).toBeCloseTo(1, 5);
    }
  });

  it('easeOutBack overshoots past 1 before settling', () => {
    expect(easeOutBack(0.7)).toBeGreaterThan(1);
  });

  it('easeOutSoft overshoots, but far less than easeOutBack', () => {
    const peak = (ease: (p: number) => number) =>
      Math.max(...Array.from({ length: 101 }, (_, i) => ease(i / 100)));
    expect(peak(easeOutSoft)).toBeGreaterThan(1);
    expect(peak(easeOutSoft)).toBeLessThan(1.05);
    expect(peak(easeOutBack)).toBeGreaterThan(1.08);
  });

  it('clamp01 and window01 stay within 0-1', () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(4)).toBe(1);
    expect(window01(50, 100, 200)).toBe(0);
    expect(window01(200, 100, 200)).toBe(0.5);
    expect(window01(900, 100, 200)).toBe(1);
  });
});

describe('morningParticles', () => {
  const particles = morningParticles(56, 800, 6, seeded(7));

  it('makes the requested number, with unique ids', () => {
    expect(particles).toHaveLength(56);
    expect(new Set(particles.map((p) => p.id)).size).toBe(56);
  });

  it('travels a long way but never past the max radius', () => {
    for (const p of particles) {
      expect(p.distance).toBeLessThanOrEqual(800);
      expect(p.distance).toBeGreaterThanOrEqual(800 * 0.22);
    }
    expect(Math.max(...particles.map((p) => p.distance))).toBeGreaterThan(600);
  });

  it('varies in size, with every size in range', () => {
    const sizes = particles.map((p) => p.size);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(16);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeGreaterThan(5);
  });

  it('only uses palette indexes that exist, and finishes within the morning duration', () => {
    for (const p of particles) {
      expect(p.colorIndex).toBeGreaterThanOrEqual(0);
      expect(p.colorIndex).toBeLessThan(6);
      expect(p.delay + p.life).toBeLessThan(DURATION.morning);
    }
  });

  it('is different every time with the default generator', () => {
    const a = morningParticles(10, 500, 4).map((p) => p.distance);
    const b = morningParticles(10, 500, 4).map((p) => p.distance);
    expect(a).not.toEqual(b);
  });
});

describe('eveningParticles', () => {
  const particles = eveningParticles(40, 400, 5, seeded(11));

  it('stays within the spread and rises slowly', () => {
    for (const p of particles) {
      expect(Math.abs(p.dx)).toBeLessThanOrEqual(200);
      expect(p.rise).toBeGreaterThan(0);
      expect(p.rise).toBeLessThanOrEqual(300);
    }
  });

  it('is slower than morning and finishes within the evening duration', () => {
    for (const p of particles) {
      expect(p.life).toBeGreaterThanOrEqual(1600);
      expect(p.delay + p.life).toBeLessThan(DURATION.evening);
    }
  });

  it('mixes dots and sparkles', () => {
    expect(particles.some((p) => p.kind === 'sparkle')).toBe(true);
    expect(particles.some((p) => p.kind === 'dot')).toBe(true);
  });
});

describe('pick', () => {
  it('returns an item from the list', () => {
    expect(['a', 'b', 'c']).toContain(pick(['a', 'b', 'c']));
  });
});
