import { describe, expect, it } from 'vitest';
import { PATH_LENGTH, fractionOf, pointAt, tierFor } from './journeyGeometry';

describe('path', () => {
  it('starts and ends where the reference path does', () => {
    expect(pointAt(0).x).toBeCloseTo(14, 1);
    expect(pointAt(0).y).toBeCloseTo(126, 1);
    expect(pointAt(1).x).toBeCloseTo(300, 1);
    expect(pointAt(1).y).toBeCloseTo(30, 1);
  });

  it('clamps outside 0-1', () => {
    expect(pointAt(-1)).toEqual(pointAt(0));
    expect(pointAt(2)).toEqual(pointAt(1));
  });

  it('has a plausible length for a winding 300-unit trail', () => {
    expect(PATH_LENGTH).toBeGreaterThan(300);
    expect(PATH_LENGTH).toBeLessThan(450);
  });

  it('moves at an even pace: equal progress is equal distance along the stroke', () => {
    const n = 100;
    const steps: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = pointAt(i / n);
      const b = pointAt((i + 1) / n);
      steps.push(Math.hypot(b.x - a.x, b.y - a.y));
    }
    const target = PATH_LENGTH / n;
    // Chords are slightly shorter than the arcs on curves, never longer.
    for (const d of steps) {
      expect(d).toBeLessThanOrEqual(target * 1.001);
      expect(d).toBeGreaterThan(target * 0.8);
    }
    // And together they cover the whole length.
    const total = steps.reduce((a, b) => a + b, 0);
    expect(total / PATH_LENGTH).toBeGreaterThan(0.98);
  });

  it('half the plan is half the path, not half the width', () => {
    // The x of the halfway point is not 157: the path winds.
    const mid = pointAt(0.5);
    let along = 0;
    let prev = pointAt(0);
    for (let i = 1; i <= 500; i++) {
      const p = pointAt((i / 500) * 0.5);
      along += Math.hypot(p.x - prev.x, p.y - prev.y);
      prev = p;
    }
    expect(along / PATH_LENGTH).toBeCloseTo(0.5, 2);
    expect(Math.abs(mid.x - 157)).toBeGreaterThan(1);
  });
});

describe('progress and tiers', () => {
  it('measures progress as a fraction, safely with no targets', () => {
    expect(fractionOf(4, 10)).toBe(0.4);
    expect(fractionOf(0, 0)).toBe(0);
    expect(fractionOf(3, 0)).toBe(0);
    expect(fractionOf(12, 10)).toBe(1);
    expect(fractionOf(-1, 10)).toBe(0);
  });

  it('puts the design-doc scenarios in their tiers', () => {
    expect(tierFor(0)).toBe('steady');
    expect(tierFor(0.2)).toBe('steady');
    expect(tierFor(0.4)).toBe('steady');
    expect(tierFor(0.59)).toBe('steady');
    expect(tierFor(0.6)).toBe('building');
    expect(tierFor(0.7)).toBe('building');
    expect(tierFor(0.8)).toBe('final');
    expect(tierFor(0.94)).toBe('final');
    expect(tierFor(19 / 20)).toBe('almost');
    expect(tierFor(0.99)).toBe('almost');
    expect(tierFor(1)).toBe('arrived');
  });
});
