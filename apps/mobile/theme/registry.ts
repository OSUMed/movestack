import quietTokens from './quietJoy.tokens.json';
// Imported straight from apps/web so both apps share one set of theme files.
import autumnCafe from '../../web/src/themes/definitions/autumn-cafe.json';
import coastalNight from '../../web/src/themes/definitions/coastal-night.json';
import goldenGrove from '../../web/src/themes/definitions/golden-grove.json';
import mintLilac from '../../web/src/themes/definitions/mint-lilac.json';
import starlight from '../../web/src/themes/definitions/starlight.json';
import warmForest from '../../web/src/themes/definitions/warm-forest.json';
import {
  validateTheme,
  type ThemeDefinition,
} from '../../web/src/themes/schema';

export const DEFAULT_THEME_ID = 'coastal-night';

export const THEMES: ThemeDefinition[] = [
  coastalNight,
  warmForest,
  mintLilac,
  goldenGrove,
  starlight,
  autumnCafe,
  ...Object.entries(quietTokens.editions).map(([id, edition]) => {
    const p = edition.light.palette;
    return {
      id,
      name: edition.name,
      description: edition.description,
      motif: edition.motif,
      colors: {
        base: p.background,
        structure: p.text,
        primary: p.accent,
        achievement: p.motif,
        warm: p.expressiveAccent,
      },
      progressComplete: {
        gradientStart: p.accent,
        gradientEnd: p.motif,
        glow: p.motif,
      },
    };
  }),
].map(validateTheme);

const THEMES_BY_ID = new Map(THEMES.map((t) => [t.id, t]));

export function getTheme(id: string | undefined | null): ThemeDefinition {
  return (id && THEMES_BY_ID.get(id)) || THEMES_BY_ID.get(DEFAULT_THEME_ID)!;
}

// Metro bundles images only through static require() calls, so each
// theme's artwork has to be listed by hand. require() yields an asset id.
const ARTWORK: Record<string, number> = {
  'coastal-night': require('../../web/public/themes/coastal-night/sidebar.webp'),
  'warm-forest': require('../../web/public/themes/warm-forest/sidebar.webp'),
  'mint-lilac': require('../../web/public/themes/mint-lilac/sidebar.webp'),
  'golden-grove': require('../../web/public/themes/golden-grove/sidebar.webp'),
  starlight: require('../../web/public/themes/starlight/sidebar.webp'),
  'autumn-cafe': require('../../web/public/themes/autumn-cafe/sidebar.webp'),
};

export function getThemeArtwork(id: string): number | undefined {
  return ARTWORK[id];
}

export type { ThemeDefinition } from '../../web/src/themes/schema';
