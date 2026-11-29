import { describe, expect, it } from 'vitest';
import { goalLine, weeklyTargetLabel } from './weeklyTarget';

describe('goalLine', () => {
  it('states the weekly target and priority the same way everywhere', () => {
    expect(goalLine(2, 3)).toBe('2× a week · Priority 3');
    expect(goalLine(1, 5)).toBe('1× a week · Priority 5');
  });

  it('says plainly when there is no weekly target, and keeps priority 0', () => {
    expect(goalLine(0, 3)).toBe('No weekly target · Priority 3');
    expect(goalLine(0, 0)).toBe('No weekly target · Priority 0');
  });

  it('shares its wording with the weekly target label', () => {
    expect(weeklyTargetLabel(4)).toBe('4× a week');
    expect(weeklyTargetLabel(0)).toBe('No weekly target');
  });
});
