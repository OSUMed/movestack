// Pure helpers for the day celebrations: easing, the falling-piece physics,
// the seasonal styles, and the generators that scatter pieces. No React
// Native imports, so they are unit-testable. The functions the animation
// calls every frame are worklets, because they run on the UI thread.

export type Tone = 'morning' | 'evening';
export interface Origin {
  x: number;
  y: number;
}

/** Total life of each celebration, in ms. Night is slower and softer. */
export const DURATION: Record<Tone, number> = { morning: 3400, evening: 5700 };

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

// ---------------------------------------------------------------------------
// Styles: what falls. Every style keeps a little confetti in the mix, so it
// still reads as a celebration, and adds its own shapes and movement.

export type Season = 'autumn' | 'winter' | 'spring' | 'summer';
/** What the user picks: a fixed style, or the current season. */
export type StyleChoice = 'auto' | 'confetti' | Season;
/** What actually falls on a given day. */
export type StyleId = 'confetti' | Season;

/** Northern-hemisphere seasons by calendar month. */
export function seasonFor(date: Date): Season {
  const month = date.getMonth();
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'autumn';
}

export function resolveStyle(choice: StyleChoice, now: Date): StyleId {
  return choice === 'auto' ? seasonFor(now) : choice;
}

export type PieceShape =
  | 'dot'
  | 'rect'
  | 'streamer'
  | 'diamond'
  | 'sparkle'
  | 'petal'
  | 'leaf'
  | 'maple'
  | 'snowflake'
  | 'blossom';

type ShapeTable = [PieceShape, number][];

interface StyleSpec {
  morning: ShapeTable;
  evening: ShapeTable;
  /** Multiplies fall speed: snow hangs in the air, confetti drops. */
  speed: number;
  /** Multiplies side-to-side sway: leaves and flakes wander. */
  sway: number;
  scale: number;
}

const STYLES: Record<StyleId, StyleSpec> = {
  confetti: {
    morning: [
      ['rect', 0.3],
      ['dot', 0.22],
      ['streamer', 0.22],
      ['diamond', 0.14],
      ['sparkle', 0.12],
    ],
    evening: [
      ['petal', 0.36],
      ['dot', 0.34],
      ['sparkle', 0.3],
    ],
    speed: 1,
    sway: 1,
    scale: 1,
  },
  autumn: {
    morning: [
      ['maple', 0.26],
      ['leaf', 0.26],
      ['rect', 0.16],
      ['dot', 0.12],
      ['streamer', 0.12],
      ['diamond', 0.08],
    ],
    evening: [
      ['leaf', 0.4],
      ['maple', 0.3],
      ['petal', 0.15],
      ['dot', 0.15],
    ],
    speed: 0.8,
    sway: 1.5,
    scale: 1.1,
  },
  winter: {
    morning: [
      ['snowflake', 0.4],
      ['dot', 0.3],
      ['sparkle', 0.14],
      ['rect', 0.1],
      ['streamer', 0.06],
    ],
    evening: [
      ['snowflake', 0.45],
      ['dot', 0.4],
      ['sparkle', 0.15],
    ],
    speed: 0.6,
    sway: 1.3,
    scale: 1,
  },
  spring: {
    morning: [
      ['blossom', 0.3],
      ['petal', 0.26],
      ['rect', 0.14],
      ['dot', 0.14],
      ['streamer', 0.1],
      ['sparkle', 0.06],
    ],
    evening: [
      ['blossom', 0.35],
      ['petal', 0.4],
      ['dot', 0.15],
      ['sparkle', 0.1],
    ],
    speed: 0.75,
    sway: 1.4,
    scale: 1,
  },
  summer: {
    morning: [
      ['sparkle', 0.3],
      ['dot', 0.26],
      ['rect', 0.16],
      ['streamer', 0.14],
      ['diamond', 0.14],
    ],
    evening: [
      ['sparkle', 0.45],
      ['dot', 0.4],
      ['petal', 0.15],
    ],
    speed: 0.9,
    sway: 1.1,
    scale: 1,
  },
};

/** Which shapes a style can produce for a tone (used by the settings preview
 * and the tests). */
export function shapesFor(style: StyleId, tone: Tone): PieceShape[] {
  return STYLES[style][tone].map(([shape]) => shape);
}

/** Every palette has this many colors, so any piece's color index is valid
 * for any style. */
export const PALETTE_SIZE = 6;

// ---------------------------------------------------------------------------
// Falling pieces.

type Rng = () => number;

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
  style: StyleId;
}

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
    case 'leaf':
      return { w: s(11, 6), h: s(15, 8) };
    case 'maple': {
      const d = s(13, 8);
      return { w: d, h: d };
    }
    case 'snowflake': {
      const d = s(10, 8);
      return { w: d, h: d };
    }
    case 'blossom': {
      const d = s(10, 6);
      return { w: d, h: d };
    }
  }
}

/** Snowflakes turn slowly; everything else tumbles at its own pace. */
function spinFor(shape: PieceShape, base: number, rng: Rng) {
  const direction = rng() < 0.5 ? -1 : 1;
  return direction * base * (shape === 'snowflake' ? 0.3 : 1);
}

const CASCADE_MORNING = 60;
const POPPERS_MORNING = 16;
const CASCADE_EVENING = 36;
const GATHERERS_EVENING = 14;

/**
 * Morning: pieces pour in across the whole width of the screen, fast and
 * bright, with a few extra popping up from the handle. Every piece gets its
 * own speed, sway, spin and flutter, so nothing moves in unison.
 */
export function morningConfetti(
  field: Field,
  rng: Rng = Math.random,
): ConfettiPiece[] {
  const { width, height, origin } = field;
  const spec = STYLES[field.style];
  const pieces: ConfettiPiece[] = [];

  for (let i = 0; i < CASCADE_MORNING; i++) {
    const shape = pickShape(spec.morning, rng);
    const vt = (380 + rng() * 340) * spec.speed;
    const y0 = -(12 + rng() * 80);
    const exitMs = ((height + 140 - y0) / vt) * 1000;
    pieces.push({
      id: i,
      shape,
      ...dimensions(shape, spec.scale, rng),
      x0: ((i + rng()) / CASCADE_MORNING) * width,
      y0,
      vx0: (rng() - 0.5) * 140,
      vy0: vt * (0.15 + rng() * 0.5),
      vt,
      drag: 1.1 + rng() * 1.3,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: rng() * 750,
      life: Math.min(exitMs + 150, 2600),
      sway: (12 + rng() * 30) * spec.sway,
      swayHz: 0.5 + rng() * 0.9,
      swayPhase: rng() * TAU,
      spin: spinFor(shape, 1.2 + rng() * 4, rng),
      flipHz: 1.2 + rng() * 2.6,
      flipPhase: rng() * TAU,
    });
  }

  for (let j = 0; j < POPPERS_MORNING; j++) {
    const shape = pickShape(spec.morning, rng);
    const angle = -Math.PI / 2 + (rng() - 0.5) * Math.PI * 0.78;
    const speed = 480 + rng() * 520;
    pieces.push({
      id: CASCADE_MORNING + j,
      shape,
      ...dimensions(shape, spec.scale, rng),
      x0: origin.x + (rng() - 0.5) * 24,
      y0: origin.y,
      vx0: Math.cos(angle) * speed,
      vy0: Math.sin(angle) * speed,
      vt: (300 + rng() * 300) * spec.speed,
      drag: 1.4 + rng() * 1.6,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: rng() * 90,
      life: 2300 + rng() * 900,
      sway: (8 + rng() * 18) * spec.sway,
      swayHz: 0.6 + rng() * 0.9,
      swayPhase: rng() * TAU,
      spin: spinFor(shape, 1.5 + rng() * 4, rng),
      flipHz: 1.2 + rng() * 2.6,
      flipPhase: rng() * TAU,
    });
  }
  return pieces;
}

/**
 * Night: the same shower slowed to a drift, but it also closes in. Soft
 * pieces settle down from the top of the screen all the way to the bottom,
 * while a few drift inward from around the handle and come to rest on it, the
 * opposite of the morning burst.
 */
export function eveningConfetti(
  field: Field,
  rng: Rng = Math.random,
): ConfettiPiece[] {
  const { width, height, origin } = field;
  const spec = STYLES[field.style];
  const scale = 0.9 * spec.scale;
  const pieces: ConfettiPiece[] = [];

  for (let i = 0; i < CASCADE_EVENING; i++) {
    const shape = pickShape(spec.evening, rng);
    const y0 = -(12 + rng() * 90);
    const drag = 1 + rng() * 0.8;
    const launch = 0.3 + rng() * 0.4;
    // Time to cross the whole screen: calm, but always all the way down.
    // Snow takes a little longer than confetti.
    const fallMs = (3200 + rng() * 800) / (0.6 + 0.4 * spec.speed);
    // y(t) is roughly y0 + vt*t - (vt - vy0)/drag once the piece has eased
    // up to speed, so solve for the vt that lands at the bottom on time.
    const travel = height + 140 - y0;
    const vt = travel / (fallMs / 1000 - (1 - launch) / drag);
    pieces.push({
      id: i,
      shape,
      ...dimensions(shape, scale, rng),
      x0: ((i + rng()) / CASCADE_EVENING) * width,
      y0,
      vx0: (rng() - 0.5) * 40,
      vy0: vt * launch,
      vt,
      drag,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: rng() * 700,
      life: fallMs + 150,
      sway: (20 + rng() * 40) * spec.sway,
      swayHz: 0.22 + rng() * 0.35,
      swayPhase: rng() * TAU,
      spin: spinFor(shape, 0.4 + rng() * 1.1, rng),
      flipHz: 0.8 + rng() * 1.6,
      flipPhase: rng() * TAU,
    });
  }

  for (let j = 0; j < GATHERERS_EVENING; j++) {
    const shape = pickShape(spec.evening, rng);
    const angle = rng() * TAU;
    const radius = 90 + rng() * 140;
    const drag = 2 + rng() * 0.8;
    // With no fall (vt = 0), a piece launched inward at radius * drag glides
    // to a stop exactly on the handle.
    const speed = radius * drag;
    pieces.push({
      id: CASCADE_EVENING + j,
      shape,
      ...dimensions(shape, scale, rng),
      x0: origin.x + Math.cos(angle) * radius,
      y0: origin.y + Math.sin(angle) * radius,
      vx0: -Math.cos(angle) * speed,
      vy0: -Math.sin(angle) * speed,
      vt: 0,
      drag,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: 200 + rng() * 500,
      life: 1500 + rng() * 500,
      sway: 0,
      swayHz: 0.3,
      swayPhase: rng() * TAU,
      spin: spinFor(shape, 0.4 + rng() * 1.1, rng),
      flipHz: 0.8 + rng() * 1.6,
      flipPhase: rng() * TAU,
    });
  }
  return pieces;
}

// ---------------------------------------------------------------------------
// The night tally: one tick per exercise scheduled today, in list order.

/** Most ticks the ring shows; longer days are grouped to fit. */
export const MAX_TICKS = 12;

export interface Tally {
  /** One entry per tick: true if that exercise was done. */
  ticks: boolean[];
  /** A day with nothing scheduled: shown as an evenly lit, calm ring. */
  calm: boolean;
}

/**
 * Turns today's per-exercise "done" flags into the ring: one tick each, or
 * (past `MAX_TICKS` exercises) a tick per group of neighbors, lit when most
 * of the group was done. Nothing scheduled gives a calm ring, not an empty one.
 */
export function tallyTicks(done: boolean[]): Tally {
  if (done.length === 0) {
    return {
      ticks: Array.from({ length: MAX_TICKS }, () => false),
      calm: true,
    };
  }
  if (done.length <= MAX_TICKS) return { ticks: [...done], calm: false };
  const ticks = Array.from({ length: MAX_TICKS }, (_, k) => {
    const from = Math.floor((k * done.length) / MAX_TICKS);
    const to = Math.floor(((k + 1) * done.length) / MAX_TICKS);
    const group = done.slice(from, to);
    return group.filter(Boolean).length / group.length >= 0.5;
  });
  return { ticks, calm: false };
}
