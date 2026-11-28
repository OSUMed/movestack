import { mix } from '@/theme/color';
import type { ThemeTokens } from '@/theme/tokens';
import {
  editionCelebration,
  PALETTE_SIZE,
  type BaseStyle,
  type StyleId,
} from './celebrationMath';

const WHITE = '#ffffff';

/**
 * Six colors for the cascading celebration, all derived from the active
 * MoveStack theme, so leaves on Autumn Cafe look different from leaves on
 * Golden Grove. Snow is icy on dark themes but tinted on light ones, where
 * white would vanish into the page.
 */
export function paletteFor(
  style: StyleId,
  c: ThemeTokens,
  dark: boolean,
): string[] {
  const edition = editionCelebration(style);
  if (edition) {
    const colors = edition[dark ? 'dark' : 'light'].objects;
    return Array.from(
      { length: PALETTE_SIZE },
      (_, i) => colors[i % colors.length],
    );
  }

  const sparkle = c.progressComplete.sparkle ?? c.warm;
  switch (style as BaseStyle) {
    case 'confetti':
      return [
        c.primary,
        c.achievement,
        c.warm,
        c.progressComplete.gradientEnd,
        sparkle,
        c.chart[1],
      ];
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
    case 'ocean':
      return [
        c.primary,
        c.chart[1],
        c.chart[2],
        mix(c.primary, c.achievement, 25),
        dark ? mix(c.primary, WHITE, 40) : mix(c.primary, c.background, 40),
        mix(c.chart[1], c.warm, 15),
      ];
    case 'night':
      return dark
        ? [
            c.achievement,
            mix(c.achievement, WHITE, 45),
            mix(c.primary, WHITE, 55),
            mix(c.achievement, WHITE, 75),
            c.warm,
            mix(c.achievement, c.warm, 50),
          ]
        : [
            c.achievement,
            mix(c.achievement, c.warm, 40),
            c.chart[2],
            mix(c.achievement, c.foreground, 20),
            c.warm,
            c.primary,
          ];
  }
}

/**
 * Six colors for the gesture energy: the same family as the celebration,
 * but a little more luminous, since these particles are tiny and need to
 * glow to read. Amber for autumn, aqua for the ocean, icy for winter.
 */
export function energyPaletteFor(
  style: StyleId,
  c: ThemeTokens,
  dark: boolean,
): string[] {
  const edition = editionCelebration(style);
  if (edition) {
    const colors = edition[dark ? 'dark' : 'light'].energy;
    return Array.from(
      { length: PALETTE_SIZE },
      (_, i) => colors[i % colors.length],
    );
  }

  const lift = (color: string, amount: number) =>
    dark ? mix(color, WHITE, amount) : mix(color, c.foreground, amount / 3);
  switch (style as BaseStyle) {
    case 'confetti':
      return [
        c.primary,
        c.achievement,
        c.warm,
        lift(c.primary, 30),
        lift(c.achievement, 30),
        mix(c.warm, c.achievement, 50),
      ];
    case 'autumn':
      return [
        c.achievement,
        mix(c.achievement, c.warm, 35),
        c.warm,
        lift(c.achievement, 25),
        mix(c.warm, c.achievement, 70),
        lift(mix(c.achievement, c.warm, 50), 20),
      ];
    case 'spring':
      return [
        c.warm,
        mix(c.warm, c.achievement, 45),
        c.primary,
        mix(c.primary, c.achievement, 40),
        lift(c.warm, 30),
        c.achievement,
      ];
    case 'winter':
      return dark
        ? [
            mix(c.primary, WHITE, 70),
            mix(c.primary, WHITE, 88),
            mix(c.primary, WHITE, 50),
            mix(c.chart[1], WHITE, 60),
            c.primary,
            mix(c.achievement, WHITE, 65),
          ]
        : [
            c.primary,
            c.chart[1],
            mix(c.primary, c.foreground, 15),
            c.chart[2],
            mix(c.primary, c.achievement, 30),
            mix(c.chart[1], c.foreground, 10),
          ];
    case 'ocean':
      return [
        c.primary,
        mix(c.primary, c.chart[1], 50),
        c.chart[1],
        lift(c.primary, 35),
        mix(c.primary, c.achievement, 30),
        lift(c.chart[1], 25),
      ];
    case 'night':
      return [
        c.achievement,
        mix(c.achievement, c.primary, 30),
        c.primary,
        lift(c.achievement, 40),
        c.warm,
        mix(c.primary, c.achievement, 60),
      ];
    case 'summer':
      return [
        c.achievement,
        c.warm,
        mix(c.achievement, c.warm, 50),
        c.primary,
        lift(c.achievement, 25),
        mix(c.warm, c.achievement, 70),
      ];
  }
}
