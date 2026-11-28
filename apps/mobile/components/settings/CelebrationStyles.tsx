import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  resolveStyle,
  shapesFor,
  type PieceShape,
  type Season,
  type StyleChoice,
  type StyleId,
} from '@/components/day/celebrationMath';
import { paletteFor } from '@/components/day/celebrationPalette';
import { Glyph, isGlyph } from '@/components/day/Glyph';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useThemeStore } from '@/stores/themeStore';
import type { ThemeTokens } from '@/theme/tokens';

const SEASON_LABEL: Record<Season, string> = {
  autumn: 'Autumn',
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
};

const OPTIONS: { choice: StyleChoice; title: string; blurb: string }[] = [
  { choice: 'auto', title: 'Seasonal', blurb: '' },
  {
    choice: 'confetti',
    title: 'Classic confetti',
    blurb: 'Streamers, paper and sparkles.',
  },
  {
    choice: 'autumn',
    title: 'Autumn leaves',
    blurb: 'Maple and oak leaves drifting down.',
  },
  {
    choice: 'winter',
    title: 'Winter snow',
    blurb: 'Slow snowflakes that hang in the air.',
  },
  {
    choice: 'spring',
    title: 'Spring blossoms',
    blurb: 'Petals and blossoms on the breeze.',
  },
  {
    choice: 'summer',
    title: 'Summer glitter',
    blurb: 'Golden sparkle and sunlit confetti.',
  },
];

/** Settings > Celebration: pick what falls when you start or end the day.
 * "Seasonal" follows the calendar; the rest are fixed, so every look can be
 * tried on its own. */
export function CelebrationStyles() {
  const styles = useThemedStyles(makeStyles);
  const choice = useThemeStore((s) => s.celebrationStyle);
  const setChoice = useThemeStore((s) => s.setCelebrationStyle);
  const today = resolveStyle('auto', new Date()) as Season;

  return (
    <View style={styles.list}>
      {OPTIONS.map((option) => {
        const selected = option.choice === choice;
        const previewStyle = resolveStyle(option.choice, new Date());
        const blurb =
          option.choice === 'auto'
            ? `Follows the calendar. Right now: ${SEASON_LABEL[today]}.`
            : option.blurb;
        return (
          <Pressable
            key={option.choice}
            onPress={() => setChoice(option.choice)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.title}. ${blurb}`}
            style={[styles.row, selected && styles.rowSelected]}
          >
            <View style={styles.preview}>
              <Shapes style={previewStyle} />
            </View>
            <View style={styles.text}>
              <Text style={styles.title}>{option.title}</Text>
              <Text style={styles.blurb}>{blurb}</Text>
            </View>
            <View style={[styles.radio, selected && styles.radioSelected]}>
              {selected && <View style={styles.radioDot} />}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A few of the style's pieces, in the active theme's colors. */
function Shapes({ style }: { style: StyleId }) {
  const { colors, dark } = useTheme();
  const palette = paletteFor(style, 'morning', colors, dark);
  const shapes = [...new Set(shapesFor(style, 'morning'))].slice(0, 4);
  return (
    <>
      {shapes.map((shape, i) => (
        <Mini
          key={shape}
          shape={shape}
          color={palette[i % palette.length]}
          accent={palette[(i + 2) % palette.length]}
        />
      ))}
    </>
  );
}

function Mini({
  shape,
  color,
  accent,
}: {
  shape: PieceShape;
  color: string;
  accent: string;
}) {
  if (isGlyph(shape)) {
    return <Glyph shape={shape} w={20} h={20} color={color} accent={accent} />;
  }
  switch (shape) {
    case 'sparkle':
      return (
        <View style={miniStyles.box}>
          <View style={[miniStyles.barH, { backgroundColor: color }]} />
          <View style={[miniStyles.barV, { backgroundColor: color }]} />
        </View>
      );
    case 'rect':
      return <View style={[miniStyles.rect, { backgroundColor: color }]} />;
    case 'streamer':
      return <View style={[miniStyles.streamer, { backgroundColor: color }]} />;
    case 'diamond':
      return <View style={[miniStyles.diamond, { backgroundColor: color }]} />;
    case 'petal':
      return <View style={[miniStyles.petal, { backgroundColor: color }]} />;
    default:
      return <View style={[miniStyles.dot, { backgroundColor: color }]} />;
  }
}

const miniStyles = StyleSheet.create({
  box: { width: 18, height: 18 },
  barH: { position: 'absolute', top: 8.25, left: 0, right: 0, height: 1.5 },
  barV: { position: 'absolute', left: 8.25, top: 0, bottom: 0, width: 1.5 },
  rect: { width: 11, height: 15, borderRadius: 2 },
  streamer: { width: 5, height: 22, borderRadius: 2 },
  diamond: {
    width: 11,
    height: 11,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
  petal: { width: 9, height: 16, borderRadius: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    list: { gap: 10 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: c.border,
      padding: 12,
    },
    rowSelected: { borderColor: c.primary },
    preview: {
      width: 96,
      height: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: c.muted,
    },
    text: { flex: 1, gap: 2 },
    title: { fontSize: 15, fontWeight: '600', color: c.foreground },
    blurb: { fontSize: 13, lineHeight: 18, color: c.mutedForeground },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: c.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: { borderColor: c.primary },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: c.primary,
    },
  });
