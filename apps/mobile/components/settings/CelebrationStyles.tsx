import { QuietButton } from '@/components/quiet/Button';
import { useCelebrationStore } from '@/stores/celebrationStore';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  resolveStyle,
  editionCelebration,
  shapesFor,
  type PieceShape,
  type Season,
  type StyleChoice,
  type StyleId,
} from '@/components/day/celebrationMath';
import { paletteFor } from '@/components/day/celebrationPalette';
import { Glyph, isGlyph } from '@/components/day/Glyph';
import { useTheme } from '@/hooks/useTheme';
import { useQuietStyles } from '@/hooks/useQuiet';
import { useThemeStore } from '@/stores/themeStore';
import type { QuietPalette } from '@/theme/quietJoy';

const SEASON_LABEL: Record<Season, string> = {
  autumn: 'Autumn',
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
};

const STYLE_LABEL: Partial<Record<StyleId, string>> = {
  confetti: 'classic confetti',
  autumn: 'autumn leaves',
  winter: 'winter snow',
  spring: 'spring blossoms',
  summer: 'summer glitter',
  ocean: 'ocean bubbles',
  night: 'night stars',
};

const OPTIONS: { choice: StyleChoice; title: string; blurb: string }[] = [
  { choice: 'theme', title: 'Match my theme', blurb: '' },
  { choice: 'seasonal', title: 'Seasonal', blurb: '' },
  {
    choice: 'confetti',
    title: 'Classic confetti',
    blurb: 'Streamers, paper and sparkles.',
  },
  {
    choice: 'autumn',
    title: 'Autumn leaves',
    blurb: 'Maple and oak leaves, with amber sparks.',
  },
  {
    choice: 'spring',
    title: 'Spring blossoms',
    blurb: 'Petals and blossoms, with soft motes.',
  },
  {
    choice: 'winter',
    title: 'Winter snow',
    blurb: 'Slow snowflakes, with crystal glints.',
  },
  {
    choice: 'ocean',
    title: 'Ocean bubbles',
    blurb: 'Bubbles rising, with aqua light.',
  },
  {
    choice: 'night',
    title: 'Night stars',
    blurb: 'Falling stars, with stardust.',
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
  const styles = useQuietStyles(makeStyles);
  const choice = useThemeStore((s) => s.celebrationStyle);
  const setChoice = useThemeStore((s) => s.setCelebrationStyle);
  const themeId = useThemeStore((s) => s.themeId);
  const now = new Date();
  const seasonNow = resolveStyle('seasonal', themeId, now) as Season;
  const themeStyle = resolveStyle('theme', themeId, now);
  const celebrate = useCelebrationStore((s) => s.celebrate);
  const { width, height } = useWindowDimensions();

  return (
    <View style={styles.list}>
      {editionCelebration(themeId) && (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <QuietButton
            label="Preview Start Day"
            variant="text"
            onPress={() =>
              celebrate({
                tone: 'morning',
                origin: { x: width / 2, y: height / 2 },
                preview: true,
              })
            }
          />
          <QuietButton
            label="Preview End Day"
            variant="text"
            onPress={() =>
              celebrate({
                tone: 'evening',
                origin: { x: width / 2, y: height / 2 },
                preview: true,
              })
            }
          />
        </View>
      )}
      {OPTIONS.map((option) => {
        const selected = option.choice === choice;
        const previewStyle = resolveStyle(option.choice, themeId, now);
        const blurb =
          option.choice === 'seasonal'
            ? `Follows the calendar. Right now: ${SEASON_LABEL[seasonNow]}.`
            : option.choice === 'theme'
              ? `Picks the look that suits your theme. Right now: ${editionCelebration(themeStyle)?.label ?? STYLE_LABEL[themeStyle]}.`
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
  const palette = paletteFor(style, colors, dark);
  const shapes = [...new Set(shapesFor(style))].slice(0, 4);
  const samples = editionCelebration(style)
    ? Array<PieceShape>(4).fill(shapes[0])
    : shapes;
  return (
    <>
      {samples.map((shape, i) => (
        <Mini
          key={i}
          shape={shape}
          color={palette[i]}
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

const makeStyles = (c: QuietPalette) =>
  StyleSheet.create({
    list: { gap: 10 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.elevated,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: c.divider,
      padding: 12,
    },
    rowSelected: { borderColor: c.strongAccent },
    preview: {
      width: 96,
      height: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: c.surface,
    },
    text: { flex: 1, gap: 2 },
    title: { fontSize: 15, fontWeight: '600', color: c.text },
    blurb: { fontSize: 13, lineHeight: 18, color: c.secondary },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: c.secondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioSelected: { borderColor: c.strongAccent },
    radioDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: c.strongAccent,
    },
  });
