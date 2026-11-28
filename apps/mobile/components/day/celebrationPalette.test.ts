import { describe, expect, it } from 'vitest';
import type { ThemeTokens } from '@/theme/tokens';
import { PALETTE_SIZE, type StyleId } from './celebrationMath';
import { energyPaletteFor, paletteFor } from './celebrationPalette';

// A hand-made token set, so this test needs none of the app's theme files.
const tokens = {
  background: '#f8f5ef',
  foreground: '#0e3a40',
  primary: '#8fd7c6',
  achievement: '#f6c97a',
  warm: '#f7a896',
  chart: ['#8fd7c6', '#6fb3a5', '#4f8f84', '#33695f', '#0e3a40'],
  progressComplete: {
    gradientStart: '#fbe2a7',
    gradientEnd: '#f6c97a',
    glow: '#f6c97a',
    sparkle: '#f7a896',
  },
} as unknown as ThemeTokens;

const STYLES: StyleId[] = [
  'confetti',
  'autumn',
  'winter',
  'spring',
  'summer',
  'ocean',
  'night',
  'ink-paper',
  'kyoto',
  'alpine',
  'rosewood',
];
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (
    (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  );
};

describe('paletteFor', () => {
  it.each(STYLES)('%s: six valid colors in both layers and modes', (style) => {
    for (const dark of [false, true]) {
      for (const palette of [
        paletteFor(style, tokens, dark),
        energyPaletteFor(style, tokens, dark),
      ]) {
        expect(palette).toHaveLength(PALETTE_SIZE);
        for (const color of palette) expect(color).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it('winter snow is light on dark themes, but not near-white on light ones', () => {
    const darkSnow = paletteFor('winter', tokens, true);
    const lightSnow = paletteFor('winter', tokens, false);
    expect(Math.max(...darkSnow.map(luminance))).toBeGreaterThan(0.9);
    // Near-white flakes would disappear into a cream background.
    expect(Math.max(...lightSnow.map(luminance))).toBeLessThan(0.85);
  });

  it('autumn is warm: leaves lean red-orange rather than blue', () => {
    for (const color of paletteFor('autumn', tokens, false)) {
      const n = parseInt(color.slice(1), 16);
      expect(n >> 16).toBeGreaterThan(n & 255);
    }
  });
});
