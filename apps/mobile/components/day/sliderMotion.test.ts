import { describe, expect, it } from 'vitest';
import {
  COMMIT_AT,
  HANDLE,
  MAX_STRETCH,
  PAD,
  PRESS_SCALE,
  TENSION_FROM,
  fillWidth,
  startDayGrab,
  stretchTarget,
  tensionTarget,
  thumbRightEdge,
  thumbShape,
  type ThumbInput,
} from './sliderMotion';

const rest: ThumbInput = { stretch: 0, tension: 0, impact: 0, press: 0 };
const shape = (patch: Partial<ThumbInput>, motion = 1) =>
  thumbShape({ ...rest, ...patch }, motion);

describe('Start Day handle lift', () => {
  it('raises the held thumb slightly above the original track', () => {
    const held = startDayGrab(1, 1);
    expect(held.scale).toBeCloseTo(1.1);
    expect(held.shadowOpacity).toBeGreaterThan(0);
    const top = PAD + HANDLE / 2 + held.translateY - (HANDLE * held.scale) / 2;
    expect(top).toBeLessThan(0);
    expect(top).toBeGreaterThan(-2);
  });

  it('eases the lift with the spring and caps it at the held state', () => {
    expect(startDayGrab(0.5, 1).scale).toBeCloseTo(1.05);
    expect(startDayGrab(1.1, 1)).toEqual(startDayGrab(1, 1));
    expect(startDayGrab(-0.1, 1)).toEqual(startDayGrab(0, 1));
  });

  it('rests at the original size and respects Reduce Motion', () => {
    expect(startDayGrab(0, 1)).toEqual(startDayGrab(1, 0));
    expect(startDayGrab(1, 0)).toMatchObject({
      scale: 1,
      shadowOpacity: 0,
      elevation: 0,
    });
  });
});

describe('thumbShape', () => {
  it('is perfectly round and centered at rest', () => {
    expect(shape({})).toEqual({ scaleX: 1, scaleY: 1, offset: 0 });
  });

  it('compresses to the press scale when touched, on both axes', () => {
    const pressed = shape({ press: 1 });
    expect(pressed.scaleX).toBeCloseTo(PRESS_SCALE, 5);
    expect(pressed.scaleY).toBeCloseTo(PRESS_SCALE, 5);
  });

  it('stretches along the drag and squeezes vertically to keep its volume', () => {
    const fast = shape({ stretch: 1 });
    expect(fast.scaleX).toBeCloseTo(1 + MAX_STRETCH, 5);
    expect(fast.scaleY).toBeCloseTo(1 / (1 + MAX_STRETCH), 5);
    expect(fast.scaleX * fast.scaleY).toBeCloseTo(1, 5);
  });

  it('keeps the stretch charming: capped within 8-12%', () => {
    expect(MAX_STRETCH).toBeGreaterThanOrEqual(0.08);
    expect(MAX_STRETCH).toBeLessThanOrEqual(0.12);
    // Even a wild flick (stretch is clamped to 1) cannot exceed the cap.
    expect(
      shape({ stretch: stretchTarget(50_000) }).scaleX,
    ).toBeLessThanOrEqual(1 + MAX_STRETCH + 1e-9);
  });

  it('stretches the same either way, but reaches in the direction of travel', () => {
    const right = shape({ stretch: 1 });
    const left = shape({ stretch: -1 });
    expect(left.scaleX).toBeCloseTo(right.scaleX, 5);
    expect(right.offset).toBeGreaterThan(0);
    expect(left.offset).toBeLessThan(0);
    expect(left.offset).toBeCloseTo(-right.offset, 5);
  });

  it('keeps the trailing edge in place while stretching', () => {
    const fast = shape({ stretch: 1 });
    const trailingAtRest = PAD;
    const trailing =
      PAD + HANDLE / 2 + fast.offset - (HANDLE * fast.scaleX) / 2;
    expect(trailing).toBeCloseTo(trailingAtRest, 5);
  });

  it('coils narrower and taller as tension builds, preserving volume', () => {
    const coiled = shape({ tension: 1 });
    expect(coiled.scaleX).toBeLessThan(1);
    expect(coiled.scaleY).toBeGreaterThan(1);
    expect(coiled.scaleX * coiled.scaleY).toBeCloseTo(1, 5);
  });

  it('squashes at impact, then rebounds past rest as it settles', () => {
    const hit = shape({ impact: 1 });
    expect(hit.scaleX).toBeLessThan(1);
    expect(hit.scaleY).toBeGreaterThan(1);
    // The spring swings through zero to negative: a stretch outward.
    const rebound = shape({ impact: -0.4 });
    expect(rebound.scaleX).toBeGreaterThan(1);
    expect(rebound.scaleY).toBeLessThan(1);
  });

  it('pins the right edge against the end of the track on impact', () => {
    const hit = shape({ impact: 1 });
    const rightAtRest = PAD + HANDLE;
    expect(thumbRightEdge(0, hit)).toBeCloseTo(rightAtRest, 5);
  });

  it('is perfectly rigid with Reduce Motion', () => {
    const rigid = shape({ stretch: 1, tension: 1, impact: 1, press: 1 }, 0);
    expect(rigid).toEqual({ scaleX: 1, scaleY: 1, offset: 0 });
  });

  it('combined deformations still preserve volume', () => {
    const mixed = shape({ stretch: 0.6, tension: 0.5, impact: 0.3 });
    expect(mixed.scaleX * mixed.scaleY).toBeCloseTo(1, 5);
  });
});

describe('targets', () => {
  it('maps finger speed to a clamped, signed stretch', () => {
    expect(stretchTarget(0)).toBe(0);
    expect(stretchTarget(1200)).toBeCloseTo(0.5, 5);
    expect(stretchTarget(-1200)).toBeCloseTo(-0.5, 5);
    expect(stretchTarget(99_999)).toBe(1);
    expect(stretchTarget(-99_999)).toBe(-1);
  });

  it('only builds tension in the final stretch of the travel', () => {
    expect(tensionTarget(0)).toBe(0);
    expect(tensionTarget(TENSION_FROM)).toBe(0);
    expect(tensionTarget((TENSION_FROM + 1) / 2)).toBeCloseTo(0.5, 5);
    expect(tensionTarget(1)).toBe(1);
  });

  it('the coil begins in the last 15-25% of travel, near the commit point', () => {
    expect(1 - TENSION_FROM).toBeGreaterThanOrEqual(0.15);
    expect(1 - TENSION_FROM).toBeLessThanOrEqual(0.25);
    expect(TENSION_FROM).toBeGreaterThan(COMMIT_AT);
  });
});

describe('fill', () => {
  it('matches the original resting width: thumb plus a rim on each side', () => {
    expect(fillWidth(0, shape({}))).toBe(HANDLE + PAD * 2);
  });

  it('follows the thumb exactly as it moves', () => {
    for (const x of [0, 50, 137.5, 280]) {
      expect(fillWidth(x, shape({}))).toBeCloseTo(HANDLE + PAD * 2 + x, 5);
    }
  });

  it('always wraps the thumb with a rim of PAD, even when it stretches or squashes', () => {
    for (const input of [
      { stretch: 1 },
      { stretch: -1 },
      { press: 1 },
      { tension: 1 },
      { impact: 1 },
      { impact: -0.5 },
    ]) {
      const s = shape(input);
      expect(fillWidth(120, s) - thumbRightEdge(120, s)).toBeCloseTo(PAD, 5);
    }
  });

  it('never goes negative', () => {
    expect(fillWidth(-500, shape({}))).toBe(0);
  });
});
