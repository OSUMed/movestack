import { describe, expect, it } from 'vitest';
import {
  advanceStartDayCharge,
  DEFAULT_START_DAY_HAPTIC_LEVEL,
  START_DAY_CHARGE_MARKS,
  START_DAY_HAPTIC_LEVELS,
  type StartDayCharge,
  type StartDayHapticLevel,
} from './startDayHaptics';

const pickup: StartDayCharge = { furthest: 0, step: 0, lastImpactAt: 0 };

function intensity(
  charge: StartDayCharge,
  level: StartDayHapticLevel = DEFAULT_START_DAY_HAPTIC_LEVEL,
) {
  return START_DAY_CHARGE_MARKS[level][charge.step - 1]?.intensity;
}

describe('Start Day charge haptics', () => {
  it('offers increasingly strong finishes with the same first 70% at every level', () => {
    for (const level of START_DAY_HAPTIC_LEVELS) {
      const early = advanceStartDayCharge(pickup, 0.7, 200, level);
      expect(early.step).toBe(3);
      expect(intensity(early, level)).toBe('light');
    }

    expect(
      START_DAY_HAPTIC_LEVELS.map(
        (level) => advanceStartDayCharge(pickup, 1, 200, level).step,
      ),
    ).toEqual([5, 6, 7, 8, 9]);
    expect(
      START_DAY_HAPTIC_LEVELS.map((level) =>
        intensity(advanceStartDayCharge(pickup, 0.89, 200, level), level),
      ),
    ).toEqual(['light', 'medium', 'medium', 'heavy', 'heavy']);
  });

  it('gets stronger and closer together toward the end of the track', () => {
    const positions = [
      0.2, 0.33, 0.48, 0.65, 0.7, 0.73, 0.81, 0.87, 0.93, 0.98, 1,
    ];
    let charge = pickup;
    const beats = positions.map((progress, index) => {
      const next = advanceStartDayCharge(charge, progress, (index + 1) * 150);
      const beat = next.step > charge.step ? intensity(next) : undefined;
      charge = next;
      return beat;
    });
    expect(beats).toEqual([
      undefined,
      'soft',
      'light',
      'light',
      undefined,
      'medium',
      'medium',
      'heavy',
      'heavy',
      'heavy',
      undefined,
    ]);
  });

  it('stays silent on pauses, reversals and repeated crossings', () => {
    const charged = advanceStartDayCharge(pickup, 0.93, 450);
    expect(advanceStartDayCharge(charged, 0.93, 900)).toBe(charged);
    expect(advanceStartDayCharge(charged, 0.44, 1000)).toBe(charged);
    expect(advanceStartDayCharge(charged, 0.91, 1100)).toBe(charged);
    const further = advanceStartDayCharge(charged, 0.94, 1200);
    expect(further.step).toBe(charged.step);
    expect(advanceStartDayCharge(further, 0.98, 1350).step).toBe(
      charged.step + 1,
    );
  });

  it('coalesces marks on quick swipes and never plays a queued beat at rest', () => {
    const first = advanceStartDayCharge(pickup, 0.35, 100);
    const rapid = advanceStartDayCharge(first, 0.92, 125);
    expect(rapid.step).toBe(first.step);
    expect(advanceStartDayCharge(rapid, 0.92, 250)).toBe(rapid);
    expect(advanceStartDayCharge(rapid, 0.78, 275)).toBe(rapid);

    const resumed = advanceStartDayCharge(rapid, 0.98, 300);
    expect(intensity(resumed)).toBe('heavy');
    expect(advanceStartDayCharge(resumed, 1, 400).step).toBe(resumed.step);
  });
});
