import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast } from './contrast';
import { quietPalette, isDarkPalette, tokens } from './quietJoy';

import { THEMES } from '../../web/src/themes/registry';
import { buildTokens } from './tokens';

const themes = Object.entries(tokens.themes);

// [foreground, background, minimum ratio, why]. 4.5 for text, 3 for large
// text and essential graphics (WCAG 2.2 AA).
// Note: secondary and muted text are NOT guaranteed on accentSoft (4.1-4.9:1);
// the design puts only primary text there, and so must the components.
const PAIRS: [
  keyof (typeof tokens.themes)['Warm Forest'],
  keyof (typeof tokens.themes)['Warm Forest'],
  number,
][] = [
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

describe('Quiet Joy v1.3 resolution', () => {
  const allThemes = [
    ...THEMES,
    ...Object.keys(tokens.editions).map((id) => ({
      ...THEMES[0],
      id,
      name: tokens.editions[id as keyof typeof tokens.editions].name,
    })),
  ];
  const variants = allThemes.flatMap((theme) =>
    [false, true].map((dark) => ({
      theme,
      dark,
      name: `${theme.name} ${dark ? 'dark' : 'light'}`,
    })),
  );
  it.each(variants)(
    '$name resolves neutral workspaces and accessible control pairs',
    ({ theme, dark }) => {
      const derived = buildTokens(theme, dark);
      const { palette: p, navigation: n } = quietPalette(
        theme.id,
        dark,
        derived,
      );
      const today = quietPalette(
        theme.id,
        dark,
        derived,
        'expressive',
        true,
      ).palette;
      expect(isDarkPalette(p)).toBe(dark);
      expect(today.background).not.toBe(p.background);
      expect(p.progressTrack).toBe(dark ? '#36373C' : '#E2E4E1');
      for (const [fg, bg, min, label] of [
        [p.text, p.background, 4.5, 'canvas text'],
        [p.secondary, p.surface, 4.5, 'surface text'],
        [p.muted, p.surface, 4.5, 'muted text'],
        [p.text, p.elevated, 4.5, 'menu text'],
        [p.text, p.accentSoft, 4.5, 'selected calendar date'],
        [p.onAccent, p.strongAccent, 4.5, 'primary and completion foreground'],
        [p.strongAccent, p.accentSoft, 4.5, 'selection and secondary action'],
        [p.strongAccent, p.background, 4.5, 'canvas action'],
        [p.strongAccent, p.surface, 4.5, 'unlogged action'],
        [p.strongAccent, p.progressTrack, 3, 'progress fill'],
        [n.active, n.surface, 4.5, 'active tab'],
        [n.inactive, n.surface, 4.5, 'inactive tab'],
        [today.text, today.background, 4.5, 'Today primary'],
        [today.secondary, today.background, 4.5, 'Today secondary'],
        [today.strongAccent, today.background, 4.5, 'Today action'],
      ] as const)
        expect(contrast(fg, bg), label).toBeGreaterThanOrEqual(min);
    },
  );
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
