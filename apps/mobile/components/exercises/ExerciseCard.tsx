import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { Exercise } from '@/lib/types';
import type { ThemeTokens } from '@/theme/tokens';
import { getYoutubeId } from '../../../web/src/lib/youtube';

export function youtubeThumbnail(url: string | undefined): string | null {
  const id = url ? getYoutubeId(url) : null;
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** One row of the exercise library - native counterpart to
 * apps/web/src/components/exercises/ExerciseCard.tsx, as a compact row
 * rather than a grid tile so more fit on a phone screen. */
export function ExerciseCard({ exercise }: { exercise: Exercise }) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const router = useRouter();
  const thumbnail = youtubeThumbnail(exercise.media?.[0]?.url);
  const tags = [
    exercise.metadata.difficulty,
    ...(exercise.metadata.muscle_groups?.slice(0, 1) ?? []),
  ].filter(Boolean) as string[];

  return (
    <Pressable
      onPress={() => router.push(`/exercises/${exercise.id}`)}
      accessibilityRole="button"
      accessibilityLabel={exercise.name}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.thumbnail}>
        {thumbnail ? (
          <Image
            source={thumbnail}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <SymbolView
            name={{
              ios: 'figure.strengthtraining.traditional',
              android: 'fitness_center',
              web: 'fitness_center',
            }}
            size={24}
            tintColor={colors.mutedForeground}
          />
        )}
      </View>
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={2}>
          {exercise.name}
        </Text>
        {tags.length > 0 && (
          <View style={styles.tags}>
            {tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      <SymbolView
        name={{
          ios: 'chevron.right',
          android: 'chevron_right',
          web: 'chevron_right',
        }}
        size={14}
        tintColor={colors.mutedForeground}
      />
    </Pressable>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 10,
    },
    pressed: { opacity: 0.7 },
    thumbnail: {
      width: 96,
      aspectRatio: 16 / 9,
      borderRadius: 8,
      backgroundColor: c.muted,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: 6 },
    name: { fontSize: 16, fontWeight: '600', color: c.foreground },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tag: {
      backgroundColor: c.secondary,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    tagText: {
      fontSize: 12,
      color: c.mutedForeground,
      textTransform: 'capitalize',
    },
  });
