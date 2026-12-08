/**
 * Web copy of apps/mobile/lib/journeyGeometry.ts (the mobile app does not
 * import this file).
 *
 * The Weekly Journey's path, as pure geometry. Progress is measured along
 * the real arc length of the curve, so 50% of the plan is exactly half of the
 * path you can see, and the traveler sits on the stroke at every moment. The
 * runtime has no browser path APIs, so the length table is computed once here
 * from the path's Bezier segments.
 */

export const VIEWBOX = { width: 320, height: 150 };

/** The reference path. (S commands are written out below, with their
 * reflected control points, so the table matches what SVG draws.) */
export const PATH_D =
  'M 14 126 C 46 126, 49 77, 82 84 S 124 119, 155 100 S 193 49, 225 65 S 268 84, 300 30';

type Segment = [number, number, number, number, number, number, number, number];

// M 14 126, then four cubic segments. An S command's first control point is
// the previous second control point reflected through the joint.
const SEGMENTS: Segment[] = [
  [14, 126, 46, 126, 49, 77, 82, 84],
  [82, 84, 115, 91, 124, 119, 155, 100],
  [155, 100, 186, 81, 193, 49, 225, 65],
  [225, 65, 257, 81, 268, 84, 300, 30],
];

function bezier(s: Segment, t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [
    a * s[0] + b * s[2] + c * s[4] + d * s[6],
    a * s[1] + b * s[3] + c * s[5] + d * s[7],
  ];
}

// Dense sampling for the cumulative length, then a table resampled at equal
// arc-length steps, so a lookup is one multiply and one blend.
const PER_SEGMENT = 400;
const dense: { x: number; y: number; len: number }[] = [];
for (const seg of SEGMENTS) {
  for (let i = dense.length === 0 ? 0 : 1; i <= PER_SEGMENT; i++) {
    const [x, y] = bezier(seg, i / PER_SEGMENT);
    const prev = dense[dense.length - 1];
    dense.push({
      x,
      y,
      len: prev ? prev.len + Math.hypot(x - prev.x, y - prev.y) : 0,
    });
  }
}

export const PATH_LENGTH = dense[dense.length - 1].len;

const STEPS = 480;
const XS: number[] = [];
const YS: number[] = [];
{
  let j = 0;
  for (let i = 0; i <= STEPS; i++) {
    const target = (i / STEPS) * PATH_LENGTH;
    while (j < dense.length - 2 && dense[j + 1].len < target) j++;
    const a = dense[j];
    const b = dense[j + 1];
    const span = b.len - a.len;
    const f = span > 0 ? (target - a.len) / span : 0;
    XS.push(a.x + (b.x - a.x) * f);
    YS.push(a.y + (b.y - a.y) * f);
  }
}

/** The point a fraction (0-1) of the way along the path, by arc length. */
export function pointAt(fraction: number): { x: number; y: number } {
  const f = Math.min(1, Math.max(0, fraction)) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(f));
  const k = f - i;
  return {
    x: XS[i] + (XS[i + 1] - XS[i]) * k,
    y: YS[i] + (YS[i + 1] - YS[i]) * k,
  };
}

/** Progress as a 0-1 fraction of the plan. A week with no targets has no
 * journey to measure, so it is 0 rather than a division by zero. */
export function fractionOf(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, done / total));
}

/** How much quiet energy surrounds the traveler: none on a steady journey,
 * building from 60%, a final stretch from 80%, almost there from 95%, and
 * arrival at 100%. */
export type EnergyTier = 'steady' | 'building' | 'final' | 'almost' | 'arrived';

export function tierFor(fraction: number): EnergyTier {
  if (fraction >= 1) return 'arrived';
  if (fraction >= 0.95) return 'almost';
  if (fraction >= 0.8) return 'final';
  if (fraction >= 0.6) return 'building';
  return 'steady';
}
