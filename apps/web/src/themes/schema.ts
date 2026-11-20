/** The 6 illustrated sidebar motifs - see ThemeSidebarScene.tsx for the
 * actual rendering of each. */
export const THEME_MOTIFS = [
  'coastline',
  'forest',
  'pastel-hills',
  'orchard',
  'constellation',
  'cafe-window',
] as const;
export type ThemeMotif = (typeof THEME_MOTIFS)[number];

/** The 5 brief-given colors, role-mapped rather than named after a
 * specific theme's hues - see globals.css's generic --palette-* formulas,
 * which every theme's CSS override block (also in globals.css) derives
 * from these same 5 values. */
export interface ThemeColors {
  /** Lightest surface color - the page background. */
  base: string;
  /** Darkest/most structural color - sidebar, body text. Already
   * accessible-dark (pre-darkened at authoring time if the theme's given
   * "structural" color wasn't dark enough on its own). */
  structure: string;
  /** Main interactive accent (buttons, links, progress fill start). */
  primary: string;
  /** Gold/amber-equivalent milestone color (100% completion, Analytics
   * highlights). */
  achievement: string;
  /** Decorative/atmospheric accent - never used for text. */
  warm: string;
}

/** The 100%-completion look for Today's progress bar (and the matching
 * per-exercise liquid bar) - a distinct personality per theme rather than
 * every theme converging on "gold," even though `colors.achievement` is
 * also gold-ish for most of them. Decorative only (never used for text),
 * so these are free to use brighter/prettier hues than `colors.structure`
 * allows for actual body text. */
export interface ProgressCompleteColors {
  /** Gradient start (left edge of the filled bar at 100%). */
  gradientStart: string;
  /** Gradient end (right edge). */
  gradientEnd: string;
  /** The glow/box-shadow color around the achievement banner. */
  glow: string;
  /** Tint for the one-time shimmer sweep - optional, falls back to white
   * (a plain bright sweep) if omitted. */
  sparkle?: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
  motif: ThemeMotif;
  colors: ThemeColors;
  progressComplete: ProgressCompleteColors;
  /** Path (under /public) to the real illustrated sidebar artwork, if
   * available - a tall portrait image, transparent at the top, fading
   * into its painted scene at the bottom, meant to blend into the
   * sidebar's own background color. Falls back to the hand-coded SVG
   * `motif` scene (ThemeSidebarScene.tsx) if this is missing or fails to
   * load. */
  sidebarArtwork?: string;
}

const REQUIRED_COLOR_KEYS: (keyof ThemeColors)[] = [
  'base',
  'structure',
  'primary',
  'achievement',
  'warm',
];

/** Minimal runtime validation - this app has no other use for a schema
 * library (confirmed: zod isn't a web dependency), and 6 fixed themes with
 * no end-user editor don't need one just for this. Throws with the
 * offending theme's id so a malformed JSON fails loudly at startup rather
 * than silently rendering broken colors. */
export function validateTheme(value: unknown): ThemeDefinition {
  const candidate = value as Partial<ThemeDefinition> | null;
  if (!candidate || typeof candidate !== 'object') {
    throw new Error('Theme definition must be an object');
  }
  const { id, name, description, motif, colors } = candidate;
  if (typeof id !== 'string' || !id) {
    throw new Error('Theme definition is missing a string "id"');
  }
  if (typeof name !== 'string' || !name) {
    throw new Error(`Theme "${id}" is missing a string "name"`);
  }
  if (typeof description !== 'string' || !description) {
    throw new Error(`Theme "${id}" is missing a string "description"`);
  }
  if (!motif || !(THEME_MOTIFS as readonly string[]).includes(motif)) {
    throw new Error(
      `Theme "${id}" has an invalid motif "${String(motif)}" - expected one of ${THEME_MOTIFS.join(', ')}`,
    );
  }
  if (!colors || typeof colors !== 'object') {
    throw new Error(`Theme "${id}" is missing "colors"`);
  }
  for (const key of REQUIRED_COLOR_KEYS) {
    const v = (colors as unknown as Record<string, unknown>)[key];
    if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) {
      throw new Error(
        `Theme "${id}" colors.${key} must be a "#rrggbb" hex string`,
      );
    }
  }
  const progressComplete = candidate.progressComplete;
  if (!progressComplete || typeof progressComplete !== 'object') {
    throw new Error(`Theme "${id}" is missing "progressComplete"`);
  }
  for (const key of ['gradientStart', 'gradientEnd', 'glow'] as const) {
    const v = (progressComplete as unknown as Record<string, unknown>)[key];
    if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) {
      throw new Error(
        `Theme "${id}" progressComplete.${key} must be a "#rrggbb" hex string`,
      );
    }
  }
  const sparkle = (progressComplete as ProgressCompleteColors).sparkle;
  if (sparkle !== undefined && !/^#[0-9a-fA-F]{6}$/.test(sparkle)) {
    throw new Error(
      `Theme "${id}" progressComplete.sparkle must be a "#rrggbb" hex string`,
    );
  }
  return candidate as ThemeDefinition;
}
