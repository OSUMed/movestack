import { describe, expect, it } from 'vitest';
import { fractionOf, pointAt } from './journeyGeometry';

describe('journey geometry', () => {
  it('starts and ends the traveler on the path endpoints', () => {
    expect(pointAt(0)).toEqual({ x: 14, y: 126 });
    const end = pointAt(1);
    expect(end.x).toBeCloseTo(300, 0);
    expect(end.y).toBeCloseTo(30, 0);
  });

  it('measures progress as a capped fraction of the plan', () => {
    expect(fractionOf(1, 2)).toBe(0.5);
    expect(fractionOf(5, 2)).toBe(1);
    expect(fractionOf(1, 0)).toBe(0);
  });
});
