import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useThemedStyles } from '@/hooks/useTheme';
import { useThemeStore } from '@/stores/themeStore';
import { mix } from '@/theme/color';
import {
  THEMES,
  getThemeArtwork,
  type ThemeDefinition,
} from '@/theme/registry';
import type { ThemeTokens } from '@/theme/tokens';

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
  const styles = useThemedStyles(makeStyles);
  const { colors } = theme;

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
      <View style={[styles.preview, { backgroundColor: colors.base }]}>
        <View
          style={[styles.previewSidebar, { backgroundColor: colors.structure }]}
        >
          <Image
            source={getThemeArtwork(theme.id)}
            style={styles.artwork}
            contentFit="cover"
            contentPosition="bottom"
          />
        </View>
        <View style={styles.previewCanvas}>
          <View style={[styles.pill, { backgroundColor: colors.primary }]} />
          <View
            style={[
              styles.track,
              { backgroundColor: mix(colors.base, colors.structure, 8) },
            ]}
          >
            <View style={[styles.fill, { backgroundColor: colors.primary }]} />
          </View>
        </View>
        {selected && (
          <View style={[styles.check, { backgroundColor: colors.achievement }]}>
            <SymbolView
              name={{ ios: 'checkmark', android: 'check', web: 'check' }}
              size={11}
              weight="bold"
              tintColor={colors.structure}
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

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    card: {
      borderRadius: 14,
      borderWidth: 2,
      borderColor: c.border,
      backgroundColor: c.card,
      overflow: 'hidden',
    },
    cardSelected: { borderColor: c.achievement },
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
    name: { fontSize: 14, fontWeight: '600', color: c.foreground },
    description: {
      fontSize: 12,
      lineHeight: 16,
      marginTop: 2,
      color: c.mutedForeground,
    },
  });
