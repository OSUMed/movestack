import autumnCafe from './definitions/autumn-cafe.json';
import coastalNight from './definitions/coastal-night.json';
import goldenGrove from './definitions/golden-grove.json';
import mintLilac from './definitions/mint-lilac.json';
import starlight from './definitions/starlight.json';
import warmForest from './definitions/warm-forest.json';
import { validateTheme, type ThemeDefinition } from './schema';

export const DEFAULT_THEME_ID = 'coastal-night';

/** The mobile app's newer Quiet Joy editions, as web themes. Web-only list
 * (the six JSON definitions above are shared with mobile and stay as they
 * are); their CSS blocks live in app/globals.css. No sidebar artwork yet,
 * so the sidebar shows each motif's illustrated scene. */
const QUIET_JOY_EDITIONS = [
  {
    id: 'ink-paper',
    name: 'Ink & Paper',
    description: 'Ink-wash ridges, warm paper and antique gold.',
    motif: 'constellation',
    colors: {
      base: '#f7f6f2',
      structure: '#292b2d',
      primary: '#91979d',
      achievement: '#b49a69',
      warm: '#b49a69',
    },
    progressComplete: {
      gradientStart: '#91979d',
      gradientEnd: '#b49a69',
      glow: '#b49a69',
    },
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    description: 'Matcha greens, bamboo shadows and a quiet garden path.',
    motif: 'forest',
    colors: {
      base: '#f7f4eb',
      structure: '#333d32',
      primary: '#9ca989',
      achievement: '#bc795c',
      warm: '#bc795c',
    },
    progressComplete: {
      gradientStart: '#9ca989',
      gradientEnd: '#bc795c',
      glow: '#bc795c',
    },
  },
  {
    id: 'alpine',
    name: 'Alpine',
    description: 'Slate peaks, evergreen silhouettes and cool mountain air.',
    motif: 'forest',
    colors: {
      base: '#f0f4f6',
      structure: '#263d48',
      primary: '#91aab9',
      achievement: '#839d93',
      warm: '#839d93',
    },
    progressComplete: {
      gradientStart: '#91aab9',
      gradientEnd: '#839d93',
      glow: '#839d93',
    },
  },
  {
    id: 'rosewood',
    name: 'Rosewood',
    description: 'Dusty petals, walnut tones and linen warmth.',
    motif: 'pastel-hills',
    colors: {
      base: '#faf1f0',
      structure: '#50343d',
      primary: '#cba0ac',
      achievement: '#c49089',
      warm: '#c49089',
    },
    progressComplete: {
      gradientStart: '#cba0ac',
      gradientEnd: '#c49089',
      glow: '#c49089',
    },
  },
];

/** Validated once at module load - a malformed theme JSON fails loudly at
 * startup instead of silently rendering broken colors. */
export const THEMES: ThemeDefinition[] = [
  coastalNight,
  warmForest,
  mintLilac,
  goldenGrove,
  starlight,
  autumnCafe,
  ...QUIET_JOY_EDITIONS,
].map(validateTheme);

const THEMES_BY_ID = new Map(THEMES.map((t) => [t.id, t]));

export function getTheme(id: string | undefined | null): ThemeDefinition {
  return (id && THEMES_BY_ID.get(id)) || THEMES_BY_ID.get(DEFAULT_THEME_ID)!;
}

export type { ThemeColors, ThemeDefinition, ThemeMotif } from './schema';
