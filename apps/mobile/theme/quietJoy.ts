import type { TextStyle } from 'react-native';
import type { ColorMode } from '@/stores/themeStore';
import { luminance } from './contrast';
import raw from './quietJoy.tokens.json';
import type { ThemeTokens } from './tokens';

/**
 * Quiet Joy design tokens (docs/design/quiet-joy.md). The JSON file is the
 * authority for every value; this module only types it and maps the app's
 * six theme ids onto it.
 */
export const tokens = raw;
export const { space, radius, stroke, layout, component, motion } = raw;

export type QuietPalette = (typeof raw.themes)['Warm Forest'];

const NAME_BY_THEME_ID: Record<string, keyof typeof raw.themes> = {
  'coastal-night': 'Coastal Night',
  'warm-forest': 'Warm Forest',
  'mint-lilac': 'Mint & Lilac',
  'golden-grove': 'Golden Grove',
  starlight: 'Starlight',
  'autumn-cafe': 'Autumn Café',
};

export const isDarkPalette = (p: QuietPalette) => luminance(p.background) < 0.2;

/** Maps the app's older derived colors onto the semantic roles, for the one
 * case the design doesn't cover: a theme forced into the opposite
 * appearance from its own (e.g. Warm Forest set to Dark). */
function fromDerived(c: ThemeTokens): QuietPalette {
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

/**
 * The palette for a theme. Each theme owns one appearance in the design
 * (Coastal Night and Starlight are dark, the rest light), and that is what
 * Light, Dark and System all show by default. Only an explicit Light or
 * Dark choice that contradicts the theme's own appearance falls back to
 * the derived colors.
 */
export function quietPalette(
  themeId: string,
  mode: ColorMode,
  derived: ThemeTokens,
): { palette: QuietPalette; dark: boolean } {
  const palette = raw.themes[NAME_BY_THEME_ID[themeId] ?? 'Coastal Night'];
  const nativeDark = isDarkPalette(palette);
  const wantsOpposite =
    (mode === 'dark' && !nativeDark) || (mode === 'light' && nativeDark);
  return wantsOpposite
    ? { palette: fromDerived(derived), dark: !nativeDark }
    : { palette, dark: nativeDark };
}

/**
 * Quiet Joy v1.1: every screen is one of three color contexts.
 *
 * - `immersive` (the default): the theme's own tinted palette, unchanged
 *   from v1.0 - the Start/End Day rituals, Weekly Journey and celebrations.
 * - `functional`: a neutral canvas (white or near-black charcoal, shared
 *   across every theme) with that theme's accent, strongAccent, accentSoft
 *   and motif preserved exactly - everyday working screens (Library, Bulk
 *   Edit, Collections, Past Practice, Analytics, Plan, Settings) and the
 *   expressive ones that keep the theme alive through typography,
 *   illustration and accents rather than a tinted background (Today,
 *   Focus, Analytics' overview, Authentication).
 *
 * `functional` is a palette resolution, not a visual style - Expressive
 * screens use the same neutral colors as purely Functional ones and differ
 * only in how much editorial type, illustration and motion they layer on
 * top. See docs/design/quiet-joy v1.1.
 */
export type QuietContext = 'immersive' | 'functional';

const NEUTRAL = raw.neutral;

/** The neutral foundation for this appearance - same for every theme that
 * shares it, so it's computed once rather than duplicated per theme. */
function neutralFoundation(dark: boolean) {
  const n = dark ? NEUTRAL.dark : NEUTRAL.light;
  return {
    background: n.canvas,
    surface: n.surface,
    elevated: n.elevated,
    text: n.textPrimary,
    secondary: n.textSecondary,
    muted: n.textMuted,
    divider: n.divider,
    onAccent: n.onAccent,
  };
}

/** `palette` with its neutral surfaces swapped for the shared functional
 * foundation; accent, strongAccent, accentSoft, motif and the semantic
 * success/danger/focus tokens are preserved exactly from the theme. */
export function functionalPalette(
  palette: QuietPalette,
  dark: boolean,
): QuietPalette {
  return { ...palette, ...neutralFoundation(dark) };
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
