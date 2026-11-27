/**
 * Port of CSS `color-mix(in oklch, ...)` - the function apps/web's
 * globals.css uses to derive every semantic color from a theme's 5 palette
 * colors. React Native has no CSS color functions, so mobile computes the
 * same mixes in JS. Math: https://bottosson.github.io/posts/oklab/
 */

interface Oklch {
  l: number;
  c: number;
  /** NaN when the color is achromatic (white/black/grey) - CSS calls this a
   * "powerless" hue and takes the other color's hue when mixing. */
  h: number;
}

const ACHROMATIC_CHROMA = 0.0004;

function toLinear(channel: number) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function fromLinear(channel: number) {
  const c =
    channel <= 0.0031308
      ? 12.92 * channel
      : 1.055 * channel ** (1 / 2.4) - 0.055;
  return Math.min(1, Math.max(0, c));
}

function hexToOklch(hex: string): Oklch {
  const n = parseInt(hex.slice(1), 16);
  const r = toLinear(((n >> 16) & 255) / 255);
  const g = toLinear(((n >> 8) & 255) / 255);
  const b = toLinear((n & 255) / 255);

  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const c = Math.hypot(A, B);
  const h =
    c < ACHROMATIC_CHROMA
      ? NaN
      : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
}

/** Converts OKLCH to "#rrggbb", clipping out-of-gamut values to sRGB. */
export function oklchToHex(l: number, c: number, h: number): string {
  const hue = Number.isNaN(h) ? 0 : (h * Math.PI) / 180;
  const A = c * Math.cos(hue);
  const B = c * Math.sin(hue);

  const l_ = l + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = l - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = l - 0.0894841775 * A - 1.291485548 * B;
  const L = l_ ** 3;
  const M = m_ ** 3;
  const S = s_ ** 3;

  const rgb = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  return `#${rgb
    .map((v) =>
      Math.round(fromLinear(v) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** `mix(a, b, 30)` equals CSS `color-mix(in oklch, a, b 30%)`. */
export function mix(a: string, b: string, percentB: number): string {
  const t = percentB / 100;
  const x = hexToOklch(a);
  const y = hexToOklch(b);

  const hx = Number.isNaN(x.h) ? y.h : x.h;
  const hy = Number.isNaN(y.h) ? x.h : y.h;
  let h = NaN;
  if (!Number.isNaN(hx)) {
    // CSS default: interpolate the hue along the shorter arc.
    let delta = hy - hx;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    h = (hx + delta * t + 360) % 360;
  }
  return oklchToHex(x.l + (y.l - x.l) * t, x.c + (y.c - x.c) * t, h);
}

/** `fade(a, 88)` equals CSS `color-mix(in oklch, a, transparent 88%)`. */
export function fade(color: string, percentTransparent: number): string {
  const n = parseInt(color.slice(1), 16);
  const alpha = 1 - percentTransparent / 100;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
