import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast } from './contrast';
import {
  functionalPalette,
  isDarkPalette,
  tokens,
  type QuietPalette,
} from './quietJoy';

const themes = Object.entries(tokens.themes) as [string, QuietPalette][];

// [foreground, background, minimum ratio, why]. 4.5 for text, 3 for large
// text and essential graphics (WCAG 2.2 AA).
// Note: secondary and muted text are NOT guaranteed on accentSoft (4.1-4.9:1);
// the design puts only primary text there, and so must the components.
const PAIRS: [keyof QuietPalette, keyof QuietPalette, number][] = [
  ['text', 'background', 4.5],
  ['secondary', 'background', 4.5],
  ['muted', 'background', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'elevated', 4.5],
  ['text', 'accentSoft', 4.5],
  ['muted', 'surface', 4.5],
  ['onAccent', 'strongAccent', 4.5],
  ['strongAccent', 'background', 4.5],
  ['strongAccent', 'accentSoft', 3],
  ['danger', 'background', 4.5],
  ['focus', 'background', 3],
  ['divider', 'background', 1.05],
];

describe('Quiet Joy palettes', () => {
  it('covers the six app themes, three light and three dark appearances', () => {
    expect(themes.map(([name]) => name).sort()).toEqual([
      'Autumn Café',
      'Coastal Night',
      'Golden Grove',
      'Mint & Lilac',
      'Starlight',
      'Warm Forest',
    ]);
    expect(themes.filter(([, p]) => isDarkPalette(p))).toHaveLength(2);
  });

  it.each(themes)('%s: every role is a valid hex color', (_name, p) => {
    for (const color of Object.values(p))
      expect(color).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it.each(themes)('%s: text pairs meet WCAG AA', (name, p) => {
    for (const [fg, bg, min] of PAIRS) {
      expect(
        contrast(p[fg], p[bg]),
        `${name}: ${fg} on ${bg}`,
      ).toBeGreaterThanOrEqual(min);
    }
  });
});

describe('Quiet Joy v1.1 functional palette', () => {
  const functional = themes.map(
    ([name, p]) => [name, functionalPalette(p, isDarkPalette(p))] as const,
  );

  it('keeps each theme’s accent, strongAccent, accentSoft and motif exactly', () => {
    for (const [name, p] of themes) {
      const f = functionalPalette(p, isDarkPalette(p));
      for (const role of [
        'accent',
        'strongAccent',
        'accentSoft',
        'motif',
        'success',
        'danger',
        'focus',
      ] as const) {
        expect(f[role], `${name}: ${role}`).toBe(p[role]);
      }
    }
  });

  it('shares one neutral foundation per appearance, not six', () => {
    const light = functional.filter(([, f]) => !isDarkPalette(f));
    const dark = functional.filter(([, f]) => isDarkPalette(f));
    expect(light.length).toBeGreaterThan(0);
    expect(dark.length).toBeGreaterThan(0);
    for (const group of [light, dark]) {
      for (const role of [
        'background',
        'surface',
        'elevated',
        'text',
        'secondary',
        'muted',
        'divider',
        'onAccent',
      ] as const) {
        const values = new Set(group.map(([, f]) => f[role]));
        expect(values.size, role).toBe(1);
      }
    }
  });

  it.each(functional)('%s: functional text pairs meet WCAG AA', (name, f) => {
    for (const [fg, bg, min] of PAIRS) {
      expect(
        contrast(f[fg], f[bg]),
        `${name}: ${fg} on ${bg}`,
      ).toBeGreaterThanOrEqual(min);
    }
  });

  // `accent` (unlike strongAccent) is decorative-only per docs/design/quiet-joy
  // 02-themes.md, and measurably so here: on the new neutral surfaces it
  // misses the 3:1 bar for meaningful graphics (e.g. a progress-bar fill) in
  // Mint & Lilac and Golden Grove. Components must keep using strongAccent
  // for anything that carries meaning; this test documents why.
  it('confirms accent is not safe as a meaningful-graphic color on functional surfaces', () => {
    const tooLow = functional.filter(
      ([, f]) => contrast(f.accent, f.surface) < 3,
    );
    expect(tooLow.map(([name]) => name)).toEqual(
      expect.arrayContaining(['Mint & Lilac', 'Golden Grove']),
    );
  });
});

describe('type scale', () => {
  it('uses only Lora 400 and Inter 400/500/600, the bundled fonts', () => {
    const used = new Set(
      Object.values(tokens.type).map((t) => `${t.family}-${t.weight}`),
    );
    expect([...used].sort()).toEqual([
      'Inter-400',
      'Inter-500',
      'Inter-600',
      'Lora-400',
    ]);
  });
});

// The design docs are kept out of git (docs/ is ignored), so this check runs
// only where they exist, i.e. on the owner's machine.
const SOURCE = join(__dirname, '../../../docs/design/quiet-joy/tokens.json');

describe('design source', () => {
  it.skipIf(!existsSync(SOURCE))(
    'the app tokens are exactly docs/design/quiet-joy/tokens.json',
    () => {
      const source = JSON.parse(readFileSync(SOURCE, 'utf8'));
      expect(tokens).toEqual(source);
    },
  );
});
