import { fade, mix, oklchToHex } from './color';
import type { ThemeDefinition } from './registry';

/**
 * Semantic colors derived from a theme's 5 palette colors - a port of the
 * `:root` (light) and `.dark` formulas in apps/web/src/app/globals.css.
 * Keep the two in step when either changes.
 */
export interface ThemeTokens {
  background: string;
  foreground: string;
  card: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  /** Tinted surface behind destructive text (error banners/badges). */
  destructiveSurface: string;
  border: string;
  input: string;
  ring: string;
  achievement: string;
  achievementForeground: string;
  warm: string;
  chart: [string, string, string, string, string];
  /** Header and tab bar - the web sidebar's color, the same in light and
   * dark mode so it stays visually distinct from the page. */
  chrome: string;
  chromeForeground: string;
  chromeMutedForeground: string;
  chromeBorder: string;
  progressComplete: ThemeDefinition['progressComplete'];
  /** Focus mode always reads as immersive dark, whatever the app mode. */
  focus: {
    bgFrom: string;
    bgTo: string;
    ringFrom: string;
    ringTo: string;
    dot: string;
    glow: string;
  };
}

const WHITE = '#ffffff';
const BLACK = '#000000';

export function buildTokens(
  theme: ThemeDefinition,
  dark: boolean,
): ThemeTokens {
  const { base, structure, primary, achievement, warm } = theme.colors;
  const structureLight = mix(structure, WHITE, 18);
  const chromeForeground = mix(base, WHITE, 6);

  const shared = {
    primary,
    primaryForeground: structure,
    achievement,
    achievementForeground: structure,
    warm,
    chrome: structure,
    chromeForeground,
    chromeMutedForeground: fade(chromeForeground, 45),
    chromeBorder: mix(structure, WHITE, 20),
    progressComplete: theme.progressComplete,
    focus: {
      bgFrom: structureLight,
      bgTo: mix(structure, BLACK, 35),
      ringFrom: primary,
      ringTo: mix(primary, structure, 35),
      dot: mix(primary, WHITE, 40),
      glow: achievement,
    },
  };

  if (dark) {
    const foreground = mix(base, WHITE, 4);
    const destructive = oklchToHex(0.704, 0.191, 22.216);
    return {
      ...shared,
      background: mix(structure, BLACK, 45),
      foreground,
      card: mix(structure, BLACK, 20),
      secondary: mix(structure, BLACK, 10),
      muted: mix(structure, BLACK, 10),
      mutedForeground: mix(base, structure, 35),
      accent: mix(primary, structure, 70),
      accentForeground: base,
      destructive,
      destructiveSurface: fade(destructive, 82),
      border: fade(WHITE, 90),
      input: fade(WHITE, 85),
      ring: primary,
      chart: [
        primary,
        mix(primary, structure, 25),
        mix(primary, structure, 50),
        mix(primary, structure, 70),
        mix(primary, structure, 35),
      ],
    };
  }

  const destructive = oklchToHex(0.577, 0.245, 27.325);
  return {
    ...shared,
    background: base,
    foreground: structure,
    card: WHITE,
    secondary: mix(base, structure, 6),
    muted: mix(base, structure, 6),
    mutedForeground: mix(structure, base, 45),
    accent: mix(primary, base, 70),
    accentForeground: structure,
    destructive,
    destructiveSurface: fade(destructive, 88),
    border: fade(structure, 88),
    input: fade(structure, 85),
    ring: mix(primary, structure, 20),
    chart: [
      primary,
      mix(primary, structure, 25),
      mix(primary, structure, 50),
      mix(primary, structure, 70),
      structure,
    ],
  };
}
