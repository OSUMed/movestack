import { describe, expect, it } from 'vitest';
import { weekWithProgress } from './practiceSample';

const targets = [3, 3, 2, 2];
const after = (n: number) => {
  const w = weekWithProgress(targets, n);
  return targets.reduce(
    (sum, t, i) =>
      sum + Math.min(t, w.earlier[i] + (w.doneToday === i ? 1 : 0)),
    0,
  );
};

describe('weekWithProgress', () => {
  it('lands on exactly N finished practices once today is done, for every N', () => {
    for (let n = 0; n <= 10; n++) expect(after(n)).toBe(n);
  });

  it('fills earlier practices in order and finishes one more today', () => {
    expect(weekWithProgress(targets, 4)).toEqual({
      earlier: [3, 0, 0, 0],
      doneToday: 1,
    });
    expect(weekWithProgress(targets, 0)).toEqual({
      earlier: [0, 0, 0, 0],
      doneToday: null,
    });
  });

  it('clamps out-of-range values', () => {
    expect(after(99)).toBe(10);
    expect(after(-4)).toBe(0);
  });
});
