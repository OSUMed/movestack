import { describe, expect, it } from 'vitest';
import { arrivalBurst, energyField, seeded } from './journeyParticles';

describe('seeded', () => {
  it('is repeatable and varies by seed', () => {
    const a = seeded(7);
    const b = seeded(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(seeded(7)()).not.toBe(seeded(8)());
    for (let i = 0, r = seeded(3); i < 50; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('energyField', () => {
  it('has no field on a steady journey or at arrival (arrival converges instead)', () => {
    expect(energyField(1, 'steady')).toHaveLength(0);
    expect(energyField(1, 'arrived')).toHaveLength(0);
  });

  it('grows through the tiers: 2-3, 4-6, 6-8 particles', () => {
    expect(energyField(1, 'building').length).toBeGreaterThanOrEqual(2);
    expect(energyField(1, 'building').length).toBeLessThanOrEqual(3);
    expect(energyField(1, 'final').length).toBeGreaterThanOrEqual(4);
    expect(energyField(1, 'final').length).toBeLessThanOrEqual(6);
    expect(energyField(1, 'almost').length).toBeGreaterThanOrEqual(6);
    expect(energyField(1, 'almost').length).toBeLessThanOrEqual(8);
  });

  it('keeps sizes in the design ranges', () => {
    for (const seed of [1, 2, 3, 99]) {
      for (const p of energyField(seed, 'building')) {
        expect(p.size).toBeGreaterThanOrEqual(1.5);
        expect(p.size).toBeLessThanOrEqual(3);
        expect(p.kind).toBe('mote');
      }
      for (const tier of ['final', 'almost'] as const) {
        for (const p of energyField(seed, tier)) {
          expect(p.size).toBeGreaterThanOrEqual(2);
          expect(p.size).toBeLessThanOrEqual(5);
        }
      }
    }
  });

  it('mixes sparkles in for the final stretch and trails one or two', () => {
    const field = energyField(4, 'final');
    expect(field.some((p) => p.kind === 'sparkle')).toBe(true);
    expect(field.some((p) => p.kind === 'mote')).toBe(true);
    const trailing = field.filter((p) => p.lag > 0);
    expect(trailing.length).toBeGreaterThanOrEqual(1);
    expect(trailing.length).toBeLessThanOrEqual(2);
    expect(energyField(4, 'building').every((p) => p.lag === 0)).toBe(true);
  });

  it('is the same every time for the same seed', () => {
    expect(energyField(12, 'almost')).toEqual(energyField(12, 'almost'));
    expect(energyField(12, 'almost')).not.toEqual(energyField(13, 'almost'));
  });
});

describe('arrivalBurst', () => {
  it('spreads sparks all the way around and keeps them small', () => {
    const burst = arrivalBurst(5);
    expect(burst).toHaveLength(10);
    const angles = burst.map((s) => s.angle);
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(5);
    for (const s of burst) {
      expect(s.size).toBeLessThanOrEqual(5);
      expect(s.distance).toBeGreaterThan(15);
    }
  });
});
