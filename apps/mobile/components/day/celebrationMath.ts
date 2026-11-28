import quietTokens from '@/theme/quietJoy.tokens.json';
// Pure helpers for the day celebrations: easing, the falling-piece physics,
// the styles, and the generators that scatter pieces. No React Native
// imports, so they are unit-testable. The functions the animation calls
// every frame are worklets, because they run on the UI thread.
//
// Two layers play together at the start of the day; at the end of it only the
// gesture energy plays, converging:
//  - the celebration: recognizable, theme-specific objects (leaves, petals,
//    snowflakes, bubbles, stars) falling across the whole screen;
//  - the gesture energy: tiny, delicate, faintly luminous particles that
//    radiate from the slider's endpoint at morning and gather into it at
//    night, in the same family of colors but never the same shapes.

export type Tone = 'morning' | 'evening';
export interface Origin {
  x: number;
  y: number;
}

/** Total life of each celebration, in ms. Night is slower and softer. */
export const DURATION: Record<Tone, number> = { morning: 3400, evening: 3200 };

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
// Styles: what falls and what sparkles.

export type Season = 'autumn' | 'winter' | 'spring' | 'summer';
/** What actually falls on a given day. */
export type BaseStyle = 'confetti' | Season | 'ocean' | 'night';
type EditionStyle = keyof typeof quietTokens.editions;
export type StyleId = BaseStyle | EditionStyle;

export function editionCelebration(style: string) {
  return Object.hasOwn(quietTokens.editions, style)
    ? quietTokens.editions[style as EditionStyle].celebration
    : undefined;
}
/** What the user picks: a fixed style, the one that suits their MoveStack
 * theme, or the one that suits the calendar. */
export type StyleChoice = 'theme' | 'seasonal' | BaseStyle;

/** Northern-hemisphere seasons by calendar month. */
export function seasonFor(date: Date): Season {
  const month = date.getMonth();
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'autumn';
}

/** The celebration that suits each MoveStack theme. Mint Lilac's frosty
 * pastels take winter; Warm Forest's greens and sunlight take spring. */
const THEME_STYLES: Record<string, StyleId> = {
  'coastal-night': 'ocean',
  'warm-forest': 'spring',
  'mint-lilac': 'winter',
  'golden-grove': 'autumn',
  starlight: 'night',
  'autumn-cafe': 'autumn',
};

export function styleForTheme(themeId: string): StyleId {
  return editionCelebration(themeId)
    ? (themeId as EditionStyle)
    : (THEME_STYLES[themeId] ?? 'confetti');
}

export function resolveStyle(
  choice: StyleChoice,
  themeId: string,
  now: Date,
): StyleId {
  if (choice === 'seasonal') return seasonFor(now);
  if (choice !== 'theme' && Object.hasOwn(STYLES, choice)) return choice;
  // Anything else, including a value saved by an older version, follows the
  // theme.
  return styleForTheme(themeId);
}

export type PieceShape =
  // Celebration layer.
  | 'dot'
  | 'rect'
  | 'streamer'
  | 'diamond'
  | 'petal'
  | 'leaf'
  | 'maple'
  | 'snowflake'
  | 'blossom'
  | 'bubble'
  | 'star'
  | 'brush-leaf'
  | 'bamboo-leaf'
  | 'alpine-crystal'
  | 'rose-petal'
  // Gesture energy layer.
  | 'spark'
  | 'mote'
  | 'glint';

type ShapeTable = [PieceShape, number][];

interface EnergySpec {
  shapes: ShapeTable;
  /** Slow drift in px/s: negative rises (embers, light in water), positive
   * settles (dust, snow glitter). */
  drift: number;
  /** Core size in px as [min, span]; glints are drawn larger. */
  size: [number, number];
  /** How much soft halo surrounds each particle, 0-1. */
  halo: number;
  /** How strongly each particle twinkles, 0-1. */
  twinkle: number;
}

interface StyleSpec {
  morning: ShapeTable;
  energy: EnergySpec;
  /** Multiplies fall speed: snow and bubbles hang in the air. */
  speed: number;
  /** Multiplies side-to-side sway: leaves and flakes wander. */
  sway: number;
  scale: number;
}

const STYLES: Record<BaseStyle, StyleSpec> = {
  confetti: {
    morning: [
      ['rect', 0.32],
      ['dot', 0.26],
      ['streamer', 0.24],
      ['diamond', 0.18],
    ],
    energy: {
      shapes: [
        ['spark', 0.7],
        ['glint', 0.3],
      ],
      drift: 30,
      size: [2, 2.6],
      halo: 0.8,
      twinkle: 0.5,
    },
    speed: 1,
    sway: 1,
    scale: 1,
  },
  // Autumn: leaves, and tiny amber sparks that rise like embers.
  autumn: {
    morning: [
      ['maple', 0.3],
      ['leaf', 0.3],
      ['rect', 0.14],
      ['streamer', 0.12],
      ['diamond', 0.14],
    ],
    energy: {
      shapes: [['spark', 1]],
      drift: -55,
      size: [1.8, 2.6],
      halo: 0.9,
      twinkle: 0.55,
    },
    speed: 0.8,
    sway: 1.5,
    scale: 1.1,
  },
  // Winter: snowflakes, and crystal glints.
  winter: {
    morning: [
      ['snowflake', 0.64],
      ['rect', 0.1],
      ['streamer', 0.08],
      ['diamond', 0.18],
    ],
    energy: {
      shapes: [
        ['glint', 0.7],
        ['spark', 0.3],
      ],
      drift: 35,
      size: [2, 2.4],
      halo: 0.6,
      twinkle: 0.75,
    },
    speed: 0.6,
    sway: 1.3,
    scale: 1,
  },
  // Spring: petals and blossoms, and soft glowing motes.
  spring: {
    morning: [
      ['petal', 0.4],
      ['blossom', 0.32],
      ['rect', 0.12],
      ['streamer', 0.16],
    ],
    energy: {
      shapes: [['mote', 1]],
      drift: 22,
      size: [2.6, 3.2],
      halo: 1,
      twinkle: 0.35,
    },
    speed: 0.75,
    sway: 1.4,
    scale: 1,
  },
  summer: {
    morning: [
      ['rect', 0.3],
      ['streamer', 0.22],
      ['diamond', 0.2],
      ['dot', 0.28],
    ],
    energy: {
      shapes: [
        ['glint', 0.5],
        ['spark', 0.5],
      ],
      drift: 20,
      size: [2, 2.4],
      halo: 0.8,
      twinkle: 0.6,
    },
    speed: 0.9,
    sway: 1.1,
    scale: 1,
  },
  // Ocean: bubbles that sink slowly like soap bubbles, and aqua light that
  // drifts up.
  ocean: {
    morning: [
      ['bubble', 0.64],
      ['streamer', 0.14],
      ['rect', 0.08],
      ['diamond', 0.14],
    ],
    energy: {
      shapes: [
        ['mote', 0.7],
        ['spark', 0.3],
      ],
      drift: -50,
      size: [2.2, 3],
      halo: 1,
      twinkle: 0.4,
    },
    speed: 0.6,
    sway: 1.6,
    scale: 1,
  },
  // Night: stars, and fine stardust.
  night: {
    morning: [
      ['star', 0.6],
      ['diamond', 0.16],
      ['streamer', 0.12],
      ['rect', 0.12],
    ],
    energy: {
      shapes: [
        ['spark', 0.75],
        ['glint', 0.25],
      ],
      drift: 12,
      size: [1.6, 2.2],
      halo: 0.85,
      twinkle: 0.8,
    },
    speed: 0.85,
    sway: 0.8,
    scale: 1,
  },
};

function styleSpec(style: StyleId): StyleSpec {
  const edition = editionCelebration(style);
  if (!edition) return STYLES[style as BaseStyle];
  const base = STYLES[edition.motion as BaseStyle];
  return {
    ...base,
    morning: [[edition.shape as PieceShape, 1]],
    energy: {
      ...base.energy,
      shapes: [[edition.energyShape as PieceShape, 1]],
    },
  };
}

/** The celebration layer's shapes for a style (the morning cascade; the
 * evening is all gesture energy). */
export function shapesFor(style: StyleId): PieceShape[] {
  return styleSpec(style).morning.map(([shape]) => shape);
}

/** The gesture-energy layer's shapes for a style. */
export function energyShapesFor(style: StyleId): PieceShape[] {
  return styleSpec(style).energy.shapes.map(([shape]) => shape);
}

/** Every palette has this many colors, so any piece's color index is valid
 * for any style, in either layer. */
export const PALETTE_SIZE = 6;

// ---------------------------------------------------------------------------
// Falling pieces.

type Rng = () => number;

export interface ConfettiPiece {
  id: number;
  /** Which layer the piece belongs to. */
  layer: 'celebration' | 'energy';
  shape: PieceShape;
  w: number;
  h: number;
  /** Start position and launch velocity (px and px/s), in screen coordinates. */
  x0: number;
  y0: number;
  vx0: number;
  vy0: number;
  /** Terminal fall speed (px/s) and how quickly air drag pulls the piece
   * toward it (1/s): high drag means a fast, floaty settle. Negative `vt`
   * rises. */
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
  /** Opacity multiplier: gesture particles vary from faint to bright. */
  alpha: number;
  /** Soft halo around the particle, 0-1 (0 for celebration pieces). */
  glow: number;
  /** Twinkle depth 0-1, with its rate and phase. */
  twinkle: number;
  twinkleHz: number;
  twinklePhase: number;
  /** The sway settles to nothing as the piece arrives, so a piece gathering
   * into the handle ends exactly on it. */
  converge: boolean;
}

/**
 * Where a piece is `t` seconds after it starts. Linear air drag toward a
 * terminal speed: a piece launched upward slows, turns, and drifts down at
 * `vt`; one dropped from above eases up to `vt`. Sway rides on top.
 */
export function pieceX(p: ConfettiPiece, t: number) {
  'worklet';
  const settle = 1 - Math.exp(-p.drag * t);
  const wander = p.converge ? 1 - settle : 1;
  return (
    p.x0 +
    (p.vx0 / p.drag) * settle +
    p.sway * wander * Math.sin(p.swayPhase + p.swayHz * TAU * t)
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
  /** Where the slider handle landed; the gesture energy starts from, or
   * gathers into, this point. */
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
    case 'rose-petal':
    case 'petal':
      return { w: s(6, 4), h: s(11, 7) };
    case 'brush-leaf':
    case 'bamboo-leaf':
    case 'leaf':
      return { w: s(11, 6), h: s(15, 8) };
    case 'maple': {
      const d = s(13, 8);
      return { w: d, h: d };
    }
    case 'alpine-crystal':
    case 'snowflake': {
      const d = s(10, 8);
      return { w: d, h: d };
    }
    case 'blossom': {
      const d = s(10, 6);
      return { w: d, h: d };
    }
    case 'bubble': {
      const d = s(10, 12);
      return { w: d, h: d };
    }
    case 'star': {
      const d = s(11, 8);
      return { w: d, h: d };
    }
    // The gesture-energy shapes are sized by their style, not here.
    case 'spark':
    case 'mote':
    case 'glint':
      return { w: 3, h: 3 };
  }
}

/** How fast each shape turns, relative to a tumbling piece of paper:
 * snowflakes turn slowly, stars slower still than paper, bubbles barely. */
const SPIN_SCALE: Partial<Record<PieceShape, number>> = {
  snowflake: 0.3,
  'alpine-crystal': 0.3,
  star: 0.6,
  bubble: 0.15,
};

function spinFor(shape: PieceShape, base: number, rng: Rng) {
  const direction = rng() < 0.5 ? -1 : 1;
  return direction * base * (SPIN_SCALE[shape] ?? 1);
}

/** The fields every celebration-layer piece shares. Stars alone twinkle. */
function celebrationFields(shape: PieceShape, rng: Rng) {
  return {
    layer: 'celebration' as const,
    alpha: 1,
    glow: 0,
    twinkle: shape === 'star' ? 0.3 : 0,
    twinkleHz: 1 + rng() * 1.5,
    twinklePhase: rng() * TAU,
    converge: false,
  };
}

/** A tiny gesture-energy particle's look: varied size, opacity, halo and
 * twinkle, so no two are alike. Glints are drawn larger so they read. */
function energyLook(spec: EnergySpec, shape: PieceShape, rng: Rng) {
  const core = spec.size[0] + rng() * spec.size[1];
  const d = shape === 'glint' ? core * 2.2 : core;
  return {
    w: d,
    h: d,
    layer: 'energy' as const,
    alpha: 0.35 + rng() * 0.6,
    glow: spec.halo * (0.6 + rng() * 0.6),
    twinkle: spec.twinkle,
    twinkleHz: 1.2 + rng() * 2.4,
    twinklePhase: rng() * TAU,
  };
}

const CASCADE_MORNING = 60;
const ENERGY_MORNING = 40;
// Evening: no cascade. The convergence is the whole celebration.
const GATHERERS = 60;
const SHIMMER = 28;
/** When the radial shimmer blooms: as the first particles arrive. */
export const SHIMMER_AT_MS = 1500;

/**
 * Morning: the celebration pours in across the whole width of the screen,
 * fast and bright, while a burst of tiny gesture-energy particles radiates
 * out from the handle. Every piece gets its own speed, sway, spin and
 * flutter, so nothing moves in unison.
 */
export function morningConfetti(
  field: Field,
  rng: Rng = Math.random,
): ConfettiPiece[] {
  const { width, height, origin } = field;
  const spec = styleSpec(field.style);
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
      ...celebrationFields(shape, rng),
    });
  }

  // Outward: launched from the handle in a cone biased upward, slowing in
  // the air, then drifting on their own.
  for (let j = 0; j < ENERGY_MORNING; j++) {
    const shape = pickShape(spec.energy.shapes, rng);
    const angle = -Math.PI / 2 + (rng() - 0.5) * Math.PI * 0.78;
    const speed = 320 + rng() * 820;
    pieces.push({
      id: CASCADE_MORNING + j,
      shape,
      ...energyLook(spec.energy, shape, rng),
      x0: origin.x + (rng() - 0.5) * 18,
      y0: origin.y + (rng() - 0.5) * 18,
      vx0: Math.cos(angle) * speed,
      vy0: Math.sin(angle) * speed,
      vt: spec.energy.drift * (0.6 + rng() * 0.8),
      drag: 2.2 + rng() * 1.8,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: rng() * 140,
      life: 900 + rng() * 900,
      sway: 3 + rng() * 8,
      swayHz: 1 + rng() * 1.8,
      swayPhase: rng() * TAU,
      spin: spinFor(shape, 0.5 + rng() * 2, rng),
      flipHz: 1,
      flipPhase: rng() * TAU,
      converge: false,
    });
  }
  return pieces;
}

/**
 * Night: convergence. Sixty tiny gesture-energy particles of very different
 * sizes drift in from around the handle along curving paths, each on its own
 * schedule, twinkling and dissolving into the endpoint as they arrive. Then
 * a brief radial shimmer blooms from the handle and settles back to nothing.
 * Intimate where the morning is expansive.
 */
export function eveningConfetti(
  field: Field,
  rng: Rng = Math.random,
): ConfettiPiece[] {
  const { origin } = field;
  const spec = styleSpec(field.style);
  const pieces: ConfettiPiece[] = [];

  // Inward: with no fall (vt = 0), a piece launched inward at radius * drag
  // stops exactly on the handle. Side-to-side wander that dies away as it
  // arrives bends each path into a gentle S.
  for (let j = 0; j < GATHERERS; j++) {
    const shape = pickShape(spec.energy.shapes, rng);
    const angle = rng() * TAU;
    const radius = 80 + 190 * rng() ** 0.8;
    const drag = 2.2 + rng() * 1;
    const speed = radius * drag;
    const look = energyLook(spec.energy, shape, rng);
    // Mostly tiny, a few larger: sizes vary a lot, so the cloud has depth.
    const size = 0.6 + 1.5 * rng() ** 2.2;
    pieces.push({
      id: j,
      shape,
      ...look,
      w: look.w * size,
      h: look.h * size,
      glow: Math.min(1, look.glow * (0.8 + 0.3 * size)),
      twinkle: Math.min(1, spec.energy.twinkle * 1.3 + 0.1),
      twinkleHz: 1.5 + rng() * 2.6,
      x0: origin.x + Math.cos(angle) * radius,
      y0: origin.y + Math.sin(angle) * radius,
      vx0: -Math.cos(angle) * speed,
      vy0: -Math.sin(angle) * speed,
      vt: 0,
      drag,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: 80 + rng() * 800,
      // Fades over the last of the approach, so it dissolves into the handle.
      life: 2600 / drag + rng() * 200,
      sway: 12 + rng() * 26,
      swayHz: 0.6 + rng() * 1,
      swayPhase: rng() * TAU,
      spin: spinFor(shape, 0.4 + rng() * 1.1, rng),
      flipHz: 1,
      flipPhase: rng() * TAU,
      converge: true,
    });
  }

  // The shimmer: a ring of glints thrown outward from the handle that brake
  // hard, hang for a breath, twinkle, and dissolve.
  const glow = spec.energy.shapes.some(([sh]) => sh === 'glint')
    ? 'glint'
    : null;
  for (let k = 0; k < SHIMMER; k++) {
    const shape = glow ?? pickShape(spec.energy.shapes, rng);
    const angle = ((k + rng() * 0.8) / SHIMMER) * TAU;
    const drag = 4.5 + rng() * 1.5;
    const speed = 260 + rng() * 260;
    const look = energyLook(spec.energy, shape, rng);
    pieces.push({
      id: GATHERERS + k,
      shape,
      ...look,
      alpha: 0.7 + rng() * 0.3,
      glow: Math.min(1, look.glow + 0.2),
      twinkle: 0.9,
      twinkleHz: 3 + rng() * 3,
      x0: origin.x,
      y0: origin.y,
      vx0: Math.cos(angle) * speed,
      vy0: Math.sin(angle) * speed,
      vt: 0,
      drag,
      colorIndex: Math.floor(rng() * PALETTE_SIZE),
      delay: SHIMMER_AT_MS + rng() * 140,
      life: 650 + rng() * 300,
      sway: 0,
      swayHz: 1,
      swayPhase: 0,
      spin: 0,
      flipHz: 1,
      flipPhase: 0,
      converge: false,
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
