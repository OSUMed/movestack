import { ThemeLandscape } from '@/components/quiet/ThemeLandscape';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { quietPalette } from '@/theme/quietJoy';
import { buildTokens } from '@/theme/tokens';
import { useThemeStore } from '@/stores/themeStore';
import {
  THEMES,
  getThemeArtwork,
  type ThemeDefinition,
} from '@/theme/registry';
import type { QuietPalette } from '@/theme/quietJoy';

const GAP = 12;

/** Settings > Theme: the 6-theme card gallery - native counterpart to
 * apps/web/src/components/settings/ThemeGallery.tsx. Each preview is drawn
 * from that theme's own colors, not the active theme's. */
export function ThemeGallery({
  horizontalPadding,
}: {
  horizontalPadding: number;
}) {
  const themeId = useThemeStore((s) => s.themeId);
  const setTheme = useThemeStore((s) => s.setTheme);
  const { width } = useWindowDimensions();
  const cardWidth = (width - horizontalPadding * 2 - GAP) / 2;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
      {THEMES.map((theme) => (
        <ThemeCard
          key={theme.id}
          theme={theme}
          width={cardWidth}
          selected={theme.id === themeId}
          onSelect={() => setTheme(theme.id)}
        />
      ))}
    </View>
  );
}

function ThemeCard({
  theme,
  width,
  selected,
  onSelect,
}: {
  theme: ThemeDefinition;
  width: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { dark } = useTheme();
  const { q } = useQuiet();
  const { palette: preview } = quietPalette(
    theme.id,
    dark,
    buildTokens(theme, dark),
  );

  const artwork = getThemeArtwork(theme.id);

  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${theme.name} theme`}
      style={({ pressed }) => [
        styles.card,
        { width },
        selected && styles.cardSelected,
        pressed && { transform: [{ scale: 0.97 }] },
      ]}
    >
      <View style={[styles.preview, { backgroundColor: preview.background }]}>
        <View
          style={[
            styles.previewSidebar,
            { backgroundColor: theme.colors.structure },
          ]}
        >
          {artwork ? (
            <Image
              source={artwork}
              style={styles.artwork}
              contentFit="cover"
              contentPosition="bottom"
            />
          ) : (
            <ThemeLandscape themeId={theme.id} dark={dark} />
          )}
        </View>
        <View style={styles.previewCanvas}>
          <View
            style={[styles.pill, { backgroundColor: preview.strongAccent }]}
          />
          <View
            style={[styles.track, { backgroundColor: preview.progressTrack }]}
          >
            <View
              style={[styles.fill, { backgroundColor: preview.strongAccent }]}
            />
          </View>
        </View>
        {selected && (
          <View style={[styles.check, { backgroundColor: q.strongAccent }]}>
            <SymbolView
              name={{ ios: 'checkmark', android: 'check', web: 'check' }}
              size={11}
              weight="bold"
              tintColor={q.onAccent}
            />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <Text style={styles.name}>{theme.name}</Text>
        <Text style={styles.description} numberOfLines={2}>
          {theme.description}
        </Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (c: QuietPalette) =>
  StyleSheet.create({
    card: {
      borderRadius: 14,
      borderWidth: 2,
      borderColor: c.divider,
      backgroundColor: c.elevated,
      overflow: 'hidden',
    },
    cardSelected: { borderColor: c.strongAccent },
    preview: { height: 84, flexDirection: 'row' },
    previewSidebar: { width: '30%', height: '100%', overflow: 'hidden' },
    artwork: { width: '100%', height: '100%' },
    previewCanvas: { flex: 1, justifyContent: 'flex-end', gap: 5, padding: 8 },
    pill: { height: 12, width: 40, borderRadius: 999 },
    track: { height: 6, borderRadius: 999, overflow: 'hidden' },
    fill: { height: '100%', width: '66%', borderRadius: 999 },
    check: {
      position: 'absolute',
      top: 6,
      right: 6,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { padding: 10 },
    name: { fontSize: 14, fontWeight: '600', color: c.text },
    description: {
      fontSize: 12,
      lineHeight: 16,
      marginTop: 2,
      color: c.secondary,
    },
  });
