// Pure helpers for the day celebrations: easing curves and particle
// generation. No React Native imports, so they are unit-testable. The
// easing functions are worklets because the particle styles call them on
// the UI thread every frame.

export type Tone = 'morning' | 'evening';
export interface Origin {
  x: number;
  y: number;
}

/** Total life of each celebration, in ms. Morning is brisk; night is slow. */
export const DURATION: Record<Tone, number> = { morning: 2700, evening: 3600 };

export function clamp01(x: number) {
  'worklet';
  return Math.min(1, Math.max(0, x));
}

/** Fraction (0-1) of the window [start, start + length] covered at time t. */
export function window01(t: number, start: number, length: number) {
  'worklet';
  return clamp01((t - start) / length);
}

export function easeOutCubic(p: number) {
  'worklet';
  return 1 - (1 - p) ** 3;
}

/** Overshoots past 1 then settles - the "pop" in the morning banner. */
export function easeOutBack(p: number) {
  'worklet';
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

/** A gentle settle: overshoots only about 3%, for a pop that feels warm
 * rather than punchy. */
export function easeOutSoft(p: number) {
  'worklet';
  const c1 = 0.6;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

export function easeInOutSine(p: number) {
  'worklet';
  return -(Math.cos(Math.PI * p) - 1) / 2;
}

type Rng = () => number;

export interface BurstParticle {
  id: number;
  kind: 'dot' | 'streamer' | 'diamond';
  angle: number;
  distance: number;
  size: number;
  colorIndex: number;
  delay: number;
  life: number;
  spin: number;
  fall: number;
}

/** Morning: energy released outward in every direction. Sizes skew small
 * with a few large pieces, and distances reach across the screen. */
export function morningParticles(
  count: number,
  maxRadius: number,
  paletteSize: number,
  rng: Rng = Math.random,
): BurstParticle[] {
  const kinds: BurstParticle['kind'][] = ['dot', 'streamer', 'diamond'];
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    kind: kinds[Math.floor(rng() * kinds.length)],
    angle: (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.7,
    distance: maxRadius * (0.22 + 0.78 * rng() ** 0.8),
    size: 4 + rng() ** 2 * 8,
    colorIndex: Math.floor(rng() * paletteSize),
    delay: rng() * 220,
    life: 1500 + rng() * 800,
    spin: (rng() < 0.5 ? -1 : 1) * (1 + rng() * 2.5),
    fall: maxRadius * (0.02 + rng() * 0.05),
  }));
}

export interface DriftParticle {
  id: number;
  kind: 'dot' | 'sparkle';
  dx: number;
  dy: number;
  rise: number;
  size: number;
  colorIndex: number;
  delay: number;
  life: number;
  sway: number;
  swayTurns: number;
  twinkle: number;
}

/** Night: soft light rising slowly from a wide area around the slider, as
 * if the day were breathing out. */
export function eveningParticles(
  count: number,
  spread: number,
  paletteSize: number,
  rng: Rng = Math.random,
): DriftParticle[] {
  return Array.from({ length: count }, (_, i) => {
    const sparkle = rng() < 0.3;
    return {
      id: i,
      kind: sparkle ? 'sparkle' : 'dot',
      dx: (rng() - 0.5) * spread,
      dy: (rng() - 0.35) * 170,
      rise: 70 + rng() * 230,
      size: sparkle ? 7 + rng() * 6 : 2 + rng() * 5,
      colorIndex: Math.floor(rng() * paletteSize),
      delay: rng() * 750,
      life: 2000 + rng() * 800,
      sway: 6 + rng() * 16,
      swayTurns: 0.6 + rng() * 1.2,
      twinkle: 6 + rng() * 10,
    };
  });
}

export const MORNING_HEADLINES = [
  "Let's have a good one",
  'Hello, today',
  'Here we go',
];
export const EVENING_HEADLINES = [
  "That's a wrap",
  'Nicely done today',
  'Time to rest',
];

export function pick<T>(items: T[], rng: Rng = Math.random): T {
  return items[Math.floor(rng() * items.length)];
}
