// Pure helpers for the day celebrations: easing, the confetti physics, and
// the generators that scatter pieces. No React Native imports, so they are
// unit-testable. The functions the animation calls every frame are
// worklets, because they run on the UI thread.

export type Tone = 'morning' | 'evening';
export interface Origin {
  x: number;
  y: number;
}

/** Total life of each celebration, in ms. Night is slower and softer. */
export const DURATION: Record<Tone, number> = { morning: 3400, evening: 4000 };

const TAU = Math.PI * 2;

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

/** A gentle settle that overshoots only about 3%. */
export function easeOutSoft(p: number) {
  'worklet';
  const c1 = 0.6;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

type Rng = () => number;

export type PieceShape =
  'dot' | 'rect' | 'streamer' | 'diamond' | 'sparkle' | 'petal';

export interface ConfettiPiece {
  id: number;
  shape: PieceShape;
  w: number;
  h: number;
  /** Start position and launch velocity (px and px/s), in screen coordinates. */
  x0: number;
  y0: number;
  vx0: number;
  vy0: number;
  /** Terminal fall speed (px/s) and how quickly air drag pulls the piece
   * toward it (1/s): high drag means a fast, floaty settle. */
  vt: number;
  drag: number;
  colorIndex: number;
  /** Start delay and how long the piece lives, in ms. It fades near the end. */
  delay: number;
  life: number;
  /** Side-to-side sway (px, Hz, phase) and tumble (rad/s). */
  sway: number;
  swayHz: number;
  swayPhase: number;
  spin: number;
  /** Paper-flutter rate (Hz) and phase: how the piece flips edge-on. */
  flipHz: number;
  flipPhase: number;
}

/**
 * Where a piece is `t` seconds after it starts. Linear air drag toward a
 * terminal speed: a piece launched upward slows, turns, and drifts down at
 * `vt`; one dropped from above eases up to `vt`. Sway rides on top.
 */
export function pieceX(p: ConfettiPiece, t: number) {
  'worklet';
  const settle = 1 - Math.exp(-p.drag * t);
  return (
    p.x0 +
    (p.vx0 / p.drag) * settle +
    p.sway * Math.sin(p.swayPhase + p.swayHz * TAU * t)
  );
}

export function pieceY(p: ConfettiPiece, t: number) {
  'worklet';
  const settle = 1 - Math.exp(-p.drag * t);
  return p.y0 + p.vt * t + ((p.vy0 - p.vt) / p.drag) * settle;
}

export interface Field {
  width: number;
  height: number;
  /** Where the slider handle landed; poppers launch from here. */
  origin: Origin;
  paletteSize: number;
}

type ShapeTable = [PieceShape, number][];

function pickShape(table: ShapeTable, rng: Rng): PieceShape {
  let r = rng() * table.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [shape, weight] of table) {
    r -= weight;
    if (r <= 0) return shape;
  }
  return table[0][0];
}

function dimensions(shape: PieceShape, scale: number, rng: Rng) {
  const s = (min: number, span: number) => (min + rng() * span) * scale;
  switch (shape) {
    case 'dot': {
      const d = s(4, 5);
      return { w: d, h: d };
    }
    case 'rect':
      return { w: s(6, 4), h: s(9, 7) };
    case 'streamer':
      return { w: s(3.5, 2), h: s(22, 22) };
    case 'diamond': {
      const d = s(6, 4);
      return { w: d, h: d };
    }
    case 'sparkle': {
      const d = s(9, 6);
      return { w: d, h: d };
    }
    case 'petal':
      return { w: s(6, 4), h: s(11, 7) };
  }
}

const MORNING_SHAPES: ShapeTable = [
  ['rect', 0.3],
  ['dot', 0.22],
  ['streamer', 0.22],
  ['diamond', 0.14],
  ['sparkle', 0.12],
];
const EVENING_SHAPES: ShapeTable = [
  ['petal', 0.36],
  ['dot', 0.34],
  ['sparkle', 0.3],
];

const CASCADE_MORNING = 60;
const POPPERS_MORNING = 16;
const CASCADE_EVENING = 36;
const LOFTS_EVENING = 8;

/**
 * Morning: confetti pours in across the whole width of the screen, fast and
 * bright, with a few extra pieces popping up from the handle. Every piece
 * gets its own speed, sway, spin and flutter, so nothing moves in unison.
 */
export function morningConfetti(
  field: Field,
  rng: Rng = Math.random,
): ConfettiPiece[] {
  const { width, height, origin, paletteSize } = field;
  const pieces: ConfettiPiece[] = [];

  for (let i = 0; i < CASCADE_MORNING; i++) {
    const shape = pickShape(MORNING_SHAPES, rng);
    const vt = 380 + rng() * 340;
    const y0 = -(12 + rng() * 80);
    const exitMs = ((height + 140 - y0) / vt) * 1000;
    pieces.push({
      id: i,
      shape,
      ...dimensions(shape, 1, rng),
      x0: ((i + rng()) / CASCADE_MORNING) * width,
      y0,
      vx0: (rng() - 0.5) * 140,
      vy0: vt * (0.15 + rng() * 0.5),
      vt,
      drag: 1.1 + rng() * 1.3,
      colorIndex: Math.floor(rng() * paletteSize),
      delay: rng() * 750,
      life: Math.min(exitMs + 150, 2600),
      sway: 12 + rng() * 30,
      swayHz: 0.5 + rng() * 0.9,
      swayPhase: rng() * TAU,
      spin: (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * 4),
      flipHz: 1.2 + rng() * 2.6,
      flipPhase: rng() * TAU,
    });
  }

  for (let j = 0; j < POPPERS_MORNING; j++) {
    const shape = pickShape(MORNING_SHAPES, rng);
    const angle = -Math.PI / 2 + (rng() - 0.5) * Math.PI * 0.78;
    const speed = 480 + rng() * 520;
    pieces.push({
      id: CASCADE_MORNING + j,
      shape,
      ...dimensions(shape, 1, rng),
      x0: origin.x + (rng() - 0.5) * 24,
      y0: origin.y,
      vx0: Math.cos(angle) * speed,
      vy0: Math.sin(angle) * speed,
      vt: 300 + rng() * 300,
      drag: 1.4 + rng() * 1.6,
      colorIndex: Math.floor(rng() * paletteSize),
      delay: rng() * 90,
      life: 2300 + rng() * 900,
      sway: 8 + rng() * 18,
      swayHz: 0.6 + rng() * 0.9,
      swayPhase: rng() * TAU,
      spin: (rng() < 0.5 ? -1 : 1) * (1.5 + rng() * 4),
      flipHz: 1.2 + rng() * 2.6,
      flipPhase: rng() * TAU,
    });
  }
  return pieces;
}

/**
 * Night: the same cascade, slowed to a drift. Soft petals and sparkles
 * settle down from the top of the screen, and a few lift gently from the
 * handle before they float back down.
 */
export function eveningConfetti(
  field: Field,
  rng: Rng = Math.random,
): ConfettiPiece[] {
  const { width, origin, paletteSize } = field;
  const pieces: ConfettiPiece[] = [];

  for (let i = 0; i < CASCADE_EVENING; i++) {
    const shape = pickShape(EVENING_SHAPES, rng);
    const vt = 70 + rng() * 70;
    pieces.push({
      id: i,
      shape,
      ...dimensions(shape, 0.9, rng),
      x0: ((i + rng()) / CASCADE_EVENING) * width,
      y0: -(12 + rng() * 90),
      vx0: (rng() - 0.5) * 40,
      vy0: vt * (0.3 + rng() * 0.4),
      vt,
      drag: 1 + rng() * 0.8,
      colorIndex: Math.floor(rng() * paletteSize),
      delay: rng() * 700,
      life: 2400 + rng() * 800,
      sway: 20 + rng() * 40,
      swayHz: 0.22 + rng() * 0.35,
      swayPhase: rng() * TAU,
      spin: (rng() < 0.5 ? -1 : 1) * (0.4 + rng() * 1.1),
      flipHz: 0.8 + rng() * 1.6,
      flipPhase: rng() * TAU,
    });
  }

  for (let j = 0; j < LOFTS_EVENING; j++) {
    const shape = pickShape(EVENING_SHAPES, rng);
    const angle = -Math.PI / 2 + (rng() - 0.5) * Math.PI * 0.6;
    const speed = 160 + rng() * 160;
    pieces.push({
      id: CASCADE_EVENING + j,
      shape,
      ...dimensions(shape, 0.9, rng),
      x0: origin.x + (rng() - 0.5) * 24,
      y0: origin.y,
      vx0: Math.cos(angle) * speed,
      vy0: Math.sin(angle) * speed,
      vt: 60 + rng() * 40,
      drag: 1.2 + rng() * 0.8,
      colorIndex: Math.floor(rng() * paletteSize),
      delay: rng() * 250,
      life: 2600 + rng() * 700,
      sway: 12 + rng() * 22,
      swayHz: 0.25 + rng() * 0.35,
      swayPhase: rng() * TAU,
      spin: (rng() < 0.5 ? -1 : 1) * (0.4 + rng() * 1.1),
      flipHz: 0.8 + rng() * 1.6,
      flipPhase: rng() * TAU,
    });
  }
  return pieces;
}
