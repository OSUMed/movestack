// The feel of the day slider, in one place. Position, deformation, and
// completion are kept apart so each can be tuned on its own, and the shape
// maths are pure worklets so they can be tested. Springs use Reanimated's
// physics options: lower damping means more bounce, higher stiffness means
// a snappier response.
//
// Reanimated's counterparts to Motion's web API: shared values are motion
// values, useDerivedValue is useTransform, withSpring is useSpring, and the
// pan gesture's velocity stands in for useVelocity.

// Quiet Joy geometry: a 66 track (radius 33) holding a 54 thumb inset by 6.
export const HANDLE = 54;
export const PAD = 6;

// ---------------------------------------------------------------------------
// Position: where the thumb is. It follows the finger directly, with no
// smoothing; springs only act after release.

/** Release past this fraction of the travel, or flick past FLICK_AT fast
 * enough, and the action commits. */
export const COMMIT_AT = 0.72;
export const FLICK_AT = 0.35;
export const FLICK_VELOCITY = 900;
/** Snapping into the end: a little overshoot, then settle. */
export const SNAP = { damping: 18, stiffness: 260, mass: 0.9 };
/** An abandoned gesture returning home: restrained overshoot. */
export const RETURN = { damping: 20, stiffness: 220 };
export const QUICK = { duration: 160 };

// ---------------------------------------------------------------------------
// Deformation: how the thumb squashes and stretches. Springs only, applied
// on top of the position, never to it.

/** Pressing in: the thumb compresses to this scale, fast. */
export const PRESS_SCALE = 0.96;
export const PRESS_IN = { damping: 16, stiffness: 600, mass: 0.5 };
/** Letting go: a bouncy restore, past 1 and back, like a soft object. */
export const PRESS_OUT = { damping: 9, stiffness: 280, mass: 0.7 };

export const GRAB_IN = {
  damping: 30,
  stiffness: 620,
  mass: 0.45,
  overshootClamping: true,
};
export const GRAB_OUT = { damping: 24, stiffness: 400, mass: 0.5 };

/** The thumb stretches along the drag by up to this much (1.10 = 10%) at
 * STRETCH_FULL_SPEED px/s, and is squeezed vertically to keep its volume. */
export const MAX_STRETCH = 0.1;
export const STRETCH_FULL_SPEED = 2400;
export const STRETCH_SPRING = { damping: 14, stiffness: 260, mass: 0.7 };
/** The finger's speed holds this long after it stops moving, then falls
 * away over DRIFT_DECAY_MS, which lets the stretch spring back. */
export const DRIFT_HOLD_MS = 70;
export const DRIFT_DECAY_MS = 200;

/** Anticipation: through the last stretch of travel the thumb coils,
 * narrower and taller, building tension before release. */
export const TENSION_FROM = 0.8;
export const TENSION_SQUEEZE = 0.05;
export const TENSION_SPRING = { damping: 16, stiffness: 240 };

// ---------------------------------------------------------------------------
// Completion: the release at the end of the track.

/** The thumb hits the end of the track, squashes, then rebounds and settles. */
export const IMPACT_SQUASH = 0.13;
export const IMPACT_DELAY_MS = 90;
export const IMPACT_SQUASH_MS = 60;
export const IMPACT_SPRING = { damping: 7, stiffness: 320, mass: 0.6 };

/** The icon turns away while a check draws itself in, then pops and settles. */
export const ICON_OUT_MS = 150;
export const CHECK_DELAY_MS = 90;
export const CHECK_DRAW_MS = 260;
export const CHECK_SPRING = { damping: 8, stiffness: 300 };
export const CHECK_PATH = 'M6 12.8 L10.4 17.2 L18.2 7.4';
export const CHECK_LENGTH = 19;

// ---------------------------------------------------------------------------
// Pure maths.

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

/** Start Day lifts independently of the stretch, the fill and the track. */
export function startDayGrab(press: number, motion: number) {
  'worklet';
  const lift = clamp(press, 0, 1) * motion;
  return {
    scale: 1 + 0.1 * lift,
    translateY: -4 * lift,
    shadowOpacity: 0.18 * lift,
    elevation: 3 * lift,
  };
}

/** Finger speed (px/s, signed) as a -1..1 stretch target. */
export function stretchTarget(velocity: number) {
  'worklet';
  return clamp(velocity / STRETCH_FULL_SPEED, -1, 1);
}

/** How coiled the thumb is, 0..1, from how far along the track it is. */
export function tensionTarget(ratio: number) {
  'worklet';
  return clamp((ratio - TENSION_FROM) / (1 - TENSION_FROM), 0, 1);
}

export interface ThumbInput {
  /** Signed, sprung stretch: -1..1 (negative while moving left). */
  stretch: number;
  /** 0..1 anticipation coil. */
  tension: number;
  /** 1 at the moment of impact, then rebounds through 0 (and below). */
  impact: number;
  /** 0..1 press compression. */
  press: number;
}

export interface ThumbShape {
  scaleX: number;
  scaleY: number;
  /** Shift along the track that pins the right edge where it belongs. */
  offset: number;
}

/**
 * The thumb's shape. Every deformation is volume-preserving (scaleY is the
 * reciprocal of scaleX), so it reads as one soft object. `motion` is 1, or
 * 0 for Reduce Motion, which keeps the thumb perfectly rigid.
 */
export function thumbShape(input: ThumbInput, motion: number): ThumbShape {
  'worklet';
  const stretchX = 1 + MAX_STRETCH * motion * Math.abs(input.stretch);
  const tensionX = 1 - TENSION_SQUEEZE * motion * input.tension;
  const impactX = 1 - IMPACT_SQUASH * motion * input.impact;
  const scaleX = stretchX * tensionX * impactX;
  const press = 1 - (1 - PRESS_SCALE) * motion * input.press;
  // A stretch keeps its trailing edge still, so the thumb reaches forward.
  // An impact keeps its leading edge pinned against the end of the track.
  const offset =
    Math.sign(input.stretch) * (stretchX - 1) * (HANDLE / 2) +
    (1 - impactX) * (HANDLE / 2);
  return { scaleX: scaleX * press, scaleY: (1 / scaleX) * press, offset };
}

/** Where the thumb's visual right edge is, in track coordinates. */
export function thumbRightEdge(x: number, shape: ThumbShape) {
  'worklet';
  return PAD + x + HANDLE / 2 + shape.offset + (HANDLE * shape.scaleX) / 2;
}

/** The fill's width: its rounded end hugs the thumb's leading edge with a
 * rim of PAD, so thumb and fill read as one object. */
export function fillWidth(x: number, shape: ThumbShape) {
  'worklet';
  return Math.max(0, thumbRightEdge(x, shape) + PAD);
}
