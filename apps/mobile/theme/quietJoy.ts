import type { TextStyle } from 'react-native';
import { contrast, luminance, readableOn } from './contrast';
import raw from './quietJoy.tokens.json';
import type { ThemeTokens } from './tokens';

/**
 * Quiet Joy design tokens (docs/design/quiet-joy.md). The JSON file is the
 * authority for every value; this module only types it and maps the app's
 * six theme ids onto it.
 */
export const tokens = raw;
export const { space, radius, stroke, layout, component, motion } = raw;

type BasePalette = (typeof raw.themes)['Warm Forest'];
export type QuietPalette = BasePalette & { progressTrack: string };
type LightRefinement = Partial<BasePalette> & {
  navigationSurface: string;
  navigationInactive?: string;
};

const NAME_BY_THEME_ID: Record<string, keyof typeof raw.themes> = {
  'coastal-night': 'Coastal Night',
  'warm-forest': 'Warm Forest',
  'mint-lilac': 'Mint & Lilac',
  'golden-grove': 'Golden Grove',
  starlight: 'Starlight',
  'autumn-cafe': 'Autumn Café',
};

export const isDarkPalette = (p: BasePalette) => luminance(p.background) < 0.2;

/** Maps the app's older derived colors onto the semantic roles, for the one
 * case the design doesn't cover: a theme forced into the opposite
 * appearance from its own (e.g. Warm Forest set to Dark). */
function fromDerived(c: ThemeTokens): BasePalette {
  return {
    background: c.background,
    text: c.foreground,
    secondary: c.mutedForeground,
    muted: c.mutedForeground,
    accent: c.primary,
    strongAccent: c.primary,
    accentSoft: c.accent,
    surface: c.muted,
    elevated: c.card,
    divider: c.border,
    motif: c.achievement,
    onAccent: c.primaryForeground,
    success: c.primary,
    danger: c.destructive,
    focus: c.ring,
  };
}

export type QuietContext = 'functional' | 'expressive' | 'immersive';

/** Resolve using the effective device appearance supplied by useTheme.
 * The original immersive art palette stays separate from UI accent roles.
 * Expressive screens can opt into Today’s tinted canvas. */
export function quietPalette(
  themeId: string,
  dark: boolean,
  derived: ThemeTokens,
  context: QuietContext = 'functional',
  tinted = false,
) {
  const name = NAME_BY_THEME_ID[themeId] ?? 'Coastal Night';
  const original = raw.themes[name];
  const edition =
    raw.editions[themeId as keyof typeof raw.editions]?.[
      dark ? 'dark' : 'light'
    ];
  const base =
    edition?.palette ??
    (isDarkPalette(original) === dark ? original : fromDerived(derived));
  const neutral = dark ? raw.neutral.dark : raw.neutral.light;
  const light: LightRefinement = raw.lightRefinements[name];
  const { navigationSurface, navigationInactive, ...lightColors } = light;
  const interactive =
    edition || dark
      ? base
      : {
          ...base,
          ...lightColors,
          onAccent: '#FFFFFF',
          focus: light.strongAccent ?? base.focus,
          success: light.strongAccent ?? base.success,
        };
  // Keep the existing dark interactive accent. If its soft surface cannot
  // support normal-size accent text, use the neutral surface for selection.
  const accentSoft =
    contrast(interactive.strongAccent, interactive.accentSoft) >= 4.5
      ? interactive.accentSoft
      : neutral.surface;
  const palette: QuietPalette =
    context === 'immersive'
      ? { ...base, progressTrack: base.accentSoft }
      : {
          ...interactive,
          accentSoft,
          onAccent:
            contrast(interactive.onAccent, interactive.strongAccent) >= 4.5
              ? interactive.onAccent
              : readableOn(
                  interactive.strongAccent,
                  raw.neutral.dark.canvas,
                  raw.neutral.light.canvas,
                ),
          progressTrack: neutral.progressTrack,
          ...(context === 'expressive' && tinted
            ? {}
            : {
                background: neutral.canvas,
                surface: neutral.surface,
                elevated: neutral.elevated,
                text: neutral.textPrimary,
                secondary: neutral.textSecondary,
                muted: neutral.textMuted,
                divider: neutral.divider,
              }),
        };
  const navigation = edition?.navigation ?? {
    surface: dark
      ? contrast(interactive.strongAccent, base.surface) >= 4.5 &&
        contrast(neutral.textSecondary, base.surface) >= 4.5
        ? base.surface
        : neutral.canvas
      : navigationSurface,
    active: interactive.strongAccent,
    inactive: dark
      ? neutral.textSecondary
      : (navigationInactive ?? neutral.textSecondary),
    divider: neutral.divider,
  };
  return { palette, navigation };
}

const FAMILY: Record<string, string> = {
  'Lora-400': 'Lora_400Regular',
  'Inter-400': 'Inter_400Regular',
  'Inter-500': 'Inter_500Medium',
  'Inter-600': 'Inter_600SemiBold',
};

export type TypeName = keyof typeof raw.type;

/** A text style from the type scale. Weight is carried by the font file
 * itself (no synthetic bold), so no fontWeight is set. */
export function type(name: TypeName): TextStyle {
  const t = raw.type[name];
  return {
    fontFamily: FAMILY[`${t.family}-${t.weight}`],
    fontSize: t.size,
    lineHeight: t.lineHeight,
    letterSpacing: t.letterSpacing,
  };
}

/** Horizontal screen padding: 20 below 360dp wide, otherwise 28. */
export const gutterFor = (width: number) =>
  width < layout.compactWidthBelow ? layout.compactPadding : layout.padding;
