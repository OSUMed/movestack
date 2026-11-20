import autumnCafe from './definitions/autumn-cafe.json';
import coastalNight from './definitions/coastal-night.json';
import goldenGrove from './definitions/golden-grove.json';
import mintLilac from './definitions/mint-lilac.json';
import starlight from './definitions/starlight.json';
import warmForest from './definitions/warm-forest.json';
import { validateTheme, type ThemeDefinition } from './schema';

export const DEFAULT_THEME_ID = 'coastal-night';

/** Validated once at module load - a malformed theme JSON fails loudly at
 * startup instead of silently rendering broken colors. */
export const THEMES: ThemeDefinition[] = [
  coastalNight,
  warmForest,
  mintLilac,
  goldenGrove,
  starlight,
  autumnCafe,
].map(validateTheme);

const THEMES_BY_ID = new Map(THEMES.map((t) => [t.id, t]));

export function getTheme(id: string | undefined | null): ThemeDefinition {
  return (id && THEMES_BY_ID.get(id)) || THEMES_BY_ID.get(DEFAULT_THEME_ID)!;
}

export type { ThemeColors, ThemeDefinition, ThemeMotif } from './schema';
