import type { EnergyTier } from './journeyGeometry';

/** A small seeded generator: the same week always lays out the same sparkle
 * field, so nothing flickers between renders and no randomness runs during
 * render. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface EnergyParticle {
  /** Where it floats around the traveler: angle (rad) and distance (SVG
   * units). */
  angle: number;
  radius: number;
  /** Core diameter in SVG units. */
  size: number;
  kind: 'mote' | 'sparkle';
  /** Twinkle rate (cycles over the journey) and phase. */
  hz: number;
  phase: number;
  /** A trailing particle follows behind the traveler along the path while it
   * moves, by this much of the path (0 for none). */
  lag: number;
  alpha: number;
}

const COUNT: Record<EnergyTier, number> = {
  steady: 0,
  building: 3,
  final: 5,
  almost: 7,
  arrived: 0,
};

const TAU = Math.PI * 2;

/** The energy around the traveler for a tier: sparse at 60%, a few more with
 * delicate sparkles near 80%, a brighter, closer field near 95%. */
export function energyField(seed: number, tier: EnergyTier): EnergyParticle[] {
  const rng = seeded(seed);
  const count = COUNT[tier];
  const out: EnergyParticle[] = [];
  for (let i = 0; i < count; i++) {
    const richer = tier === 'final' || tier === 'almost';
    const [minSize, spanSize] = richer ? [2, 3] : [1.5, 1.5];
    out.push({
      angle: ((i + rng() * 0.7) / count) * TAU,
      // Closer and more concentrated as the destination nears.
      radius:
        (tier === 'almost' ? 10 : 12) + rng() * (tier === 'almost' ? 10 : 14),
      size: minSize + rng() * spanSize,
      kind: richer && i % 2 === 1 ? 'sparkle' : 'mote',
      hz: 1 + rng() * 2,
      phase: rng() * TAU,
      // One or two trail behind once the final stretch begins.
      lag: richer && i < 2 ? 0.035 + i * 0.03 : 0,
      alpha: (tier === 'almost' ? 0.7 : 0.5) + rng() * 0.3,
    });
  }
  return out;
}

export interface BurstSpark {
  angle: number;
  distance: number;
  size: number;
  phase: number;
}

/** The small radial burst when the traveler arrives. */
export function arrivalBurst(seed: number, count = 10): BurstSpark[] {
  const rng = seeded(seed ^ 0x9e3779b9);
  return Array.from({ length: count }, (_, i) => ({
    angle: ((i + rng() * 0.6) / count) * TAU,
    distance: 20 + rng() * 14,
    size: 2 + rng() * 3,
    phase: rng() * TAU,
  }));
}
