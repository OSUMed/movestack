import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { youtubeThumbnail } from '@/components/exercises/ExerciseCard';
import { useExercise } from '@/hooks/useExercises';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

// Media and source URLs are user-entered; only open real web links.
function openLink(url: string) {
  if (/^https?:\/\//i.test(url)) void WebBrowser.openBrowserAsync(url);
}

export default function ExerciseDetailScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: exercise, isPending, isError, failureCount } = useExercise(id);

  if (isPending || isError || !exercise) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title: 'Exercise' }} />
        {isPending ? (
          <>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.muted}>
              {failureCount === 0
                ? 'Loading...'
                : 'API is waking up. The free tier can take up to a minute.'}
            </Text>
          </>
        ) : (
          <Text style={styles.muted}>Exercise not found.</Text>
        )}
      </View>
    );
  }

  const { metadata } = exercise;
  const badges = [
    metadata.difficulty,
    ...(metadata.movement_pattern ? [metadata.movement_pattern] : []),
    ...(metadata.muscle_groups ?? []),
  ].filter(Boolean) as string[];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen options={{ title: 'Exercise' }} />
      <Text style={styles.title}>{exercise.name}</Text>

      {badges.length > 0 && (
        <View style={styles.tags}>
          {badges.map((badge) => (
            <View key={badge} style={styles.tag}>
              <Text style={styles.tagText}>{badge}</Text>
            </View>
          ))}
        </View>
      )}

      {exercise.media && exercise.media.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.heading}>Media</Text>
          {exercise.media.map((item) => {
            const thumbnail = youtubeThumbnail(item.url);
            return (
              <Pressable
                key={item.id}
                onPress={() => openLink(item.url)}
                accessibilityRole="link"
                style={({ pressed }) => [
                  styles.mediaCard,
                  pressed && styles.pressed,
                ]}
              >
                {thumbnail && (
                  <View style={styles.video}>
                    <Image
                      source={thumbnail}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={150}
                    />
                    <View style={styles.play}>
                      <SymbolView
                        name={{
                          ios: 'play.fill',
                          android: 'play_arrow',
                          web: 'play_arrow',
                        }}
                        size={20}
                        tintColor={colors.primaryForeground}
                      />
                    </View>
                  </View>
                )}
                <View style={styles.mediaRow}>
                  <Text style={styles.mediaTitle} numberOfLines={1}>
                    {item.title ?? item.url}
                  </Text>
                  <Text style={styles.provider}>{item.provider}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      {metadata.sourceUrl && (
        <Pressable
          onPress={() => openLink(metadata.sourceUrl!)}
          accessibilityRole="link"
          style={({ pressed }) => [styles.source, pressed && styles.pressed]}
        >
          <Text style={styles.sourceLabel}>Learn from source</Text>
          {metadata.sourceTitle && (
            <Text style={styles.sourceTitle}>{metadata.sourceTitle}</Text>
          )}
          {metadata.sourceProvider && (
            <Text style={styles.muted}>{metadata.sourceProvider}</Text>
          )}
          {metadata.sourceCaveat && (
            <Text style={[styles.muted, styles.caveat]}>
              {metadata.sourceCaveat}
            </Text>
          )}
        </Pressable>
      )}

      {exercise.description && (
        <View style={styles.section}>
          <Text style={styles.heading}>Description</Text>
          <Text style={styles.body}>{exercise.description}</Text>
        </View>
      )}

      {exercise.notes && (
        <View style={styles.section}>
          <Text style={styles.heading}>Coaching notes</Text>
          <Text style={styles.body}>{exercise.notes}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: 20, paddingBottom: 48, gap: 16 },
    center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
    title: { fontSize: 26, fontWeight: '700', color: c.foreground },
    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tag: {
      backgroundColor: c.secondary,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    tagText: {
      fontSize: 13,
      color: c.mutedForeground,
      textTransform: 'capitalize',
    },
    section: { gap: 8 },
    heading: { fontSize: 17, fontWeight: '600', color: c.foreground },
    body: { fontSize: 15, lineHeight: 22, color: c.mutedForeground },
    muted: { fontSize: 13, color: c.mutedForeground },
    pressed: { opacity: 0.7 },
    mediaCard: {
      backgroundColor: c.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      overflow: 'hidden',
    },
    video: {
      aspectRatio: 16 / 9,
      backgroundColor: c.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    play: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mediaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
    },
    mediaTitle: { flex: 1, fontSize: 14, color: c.foreground },
    provider: {
      fontSize: 12,
      color: c.mutedForeground,
      textTransform: 'capitalize',
    },
    source: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.achievement,
      backgroundColor: c.card,
      padding: 14,
      gap: 2,
    },
    sourceLabel: { fontSize: 12, fontWeight: '600', color: c.foreground },
    sourceTitle: { fontSize: 15, fontWeight: '600', color: c.foreground },
    caveat: { fontStyle: 'italic', marginTop: 4 },
  });
