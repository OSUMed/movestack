import { mix } from '@/theme/color';
import type { ThemeTokens } from '@/theme/tokens';
import type { StyleId, Tone } from './celebrationMath';

const WHITE = '#ffffff';

/**
 * Six colors for a style, all derived from the active MoveStack theme, so
 * Autumn on Warm Forest looks different from Autumn on Starlight. Snow is
 * icy-white on dark themes but tinted on light ones, where white would
 * vanish into the page.
 */
export function paletteFor(
  style: StyleId,
  tone: Tone,
  c: ThemeTokens,
  dark: boolean,
): string[] {
  const sparkle = c.progressComplete.sparkle ?? c.warm;
  switch (style) {
    case 'confetti':
      return tone === 'morning'
        ? [
            c.primary,
            c.achievement,
            c.warm,
            c.progressComplete.gradientEnd,
            sparkle,
            c.chart[1],
          ]
        : [c.achievement, c.primary, sparkle, c.chart[2], c.warm, c.chart[1]];
    case 'autumn':
      return [
        c.warm,
        c.achievement,
        mix(c.warm, c.achievement, 50),
        mix(c.warm, c.foreground, 30),
        mix(c.achievement, c.foreground, 25),
        mix(c.warm, c.primary, 25),
      ];
    case 'winter':
      return dark
        ? [
            mix(c.primary, WHITE, 55),
            mix(c.primary, WHITE, 75),
            c.primary,
            mix(c.achievement, WHITE, 60),
            mix(c.primary, WHITE, 88),
            mix(c.chart[1], WHITE, 50),
          ]
        : [
            c.primary,
            c.chart[1],
            c.chart[2],
            mix(c.primary, c.foreground, 20),
            mix(c.primary, c.background, 30),
            c.chart[1],
          ];
    case 'spring':
      return [
        c.warm,
        mix(c.warm, c.background, 35),
        c.primary,
        mix(c.primary, c.achievement, 40),
        c.achievement,
        mix(c.warm, c.primary, 40),
      ];
    case 'summer':
      return [
        c.achievement,
        dark ? mix(c.achievement, WHITE, 40) : mix(c.achievement, c.warm, 40),
        c.warm,
        c.primary,
        mix(c.achievement, c.warm, 50),
        mix(c.primary, c.achievement, 50),
      ];
  }
}
