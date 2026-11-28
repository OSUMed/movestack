import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SheetContext } from '@/components/focus/SheetContext';
import { VideoPlayer } from '@/components/focus/VideoPlayer';
import { QuietButton } from '@/components/quiet/Button';
import { useExercise } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { videosOf } from '@/lib/exerciseMedia';
import { openLink } from '@/lib/video';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

const PROVIDER: Record<string, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  instagram: 'Instagram',
  external: 'the browser',
};

/**
 * The exercise's videos as a sheet over the session. YouTube and Vimeo play
 * right here in a 16:9 player (removed when the sheet closes, which stops
 * playback); anything else opens in the in-app browser. Either way the
 * session, queue and paused timer are exactly where you left them.
 */
export default function FocusVideoSheet() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: exercise } = useExercise(id);
  if (!exercise) return <View style={styles.sheet} />;
  const videos = videosOf(exercise);

  return (
    <ScrollView
      style={styles.sheet}
      contentContainerStyle={{ padding: gutter, paddingTop: space[6] }}
    >
      <SheetContext name={exercise.name} />
      <View style={styles.head}>
        <Text style={styles.title}>
          {videos.length > 1 ? 'Demonstrations' : 'Demonstration'}
        </Text>
        <QuietButton
          label="Close"
          variant="text"
          onPress={() => router.back()}
        />
      </View>
      {videos.map((v) => (
        <View key={v.url} style={styles.video}>
          {v.embedUrl ? (
            <VideoPlayer embedUrl={v.embedUrl} url={v.url} />
          ) : (
            <Pressable
              onPress={() => openLink(v.url)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${v.title}`}
              style={({ pressed }) => [
                styles.player,
                pressed && { opacity: 0.85 },
              ]}
            >
              {v.thumbnail && (
                <Image
                  source={v.thumbnail}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={150}
                />
              )}
              <View style={[styles.play, { backgroundColor: q.strongAccent }]}>
                <SymbolView
                  name={{
                    ios: 'arrow.up.right',
                    android: 'open_in_new',
                    web: 'open_in_new',
                  }}
                  size={22}
                  tintColor={q.onAccent}
                />
              </View>
            </Pressable>
          )}
          <Text style={styles.name} numberOfLines={2}>
            {v.title}
          </Text>
          <Pressable
            onPress={() => openLink(v.url)}
            accessibilityRole="link"
            style={styles.external}
          >
            <SymbolView
              name={{
                ios: 'arrow.up.right.square',
                android: 'open_in_new',
                web: 'open_in_new',
              }}
              size={16}
              tintColor={q.secondary}
            />
            <Text style={styles.meta}>Open in {PROVIDER[v.provider]}</Text>
          </Pressable>
        </View>
      ))}
      <View style={styles.back}>
        <QuietButton label="Back to practice" onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.elevated },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: { ...type('section'), color: q.text, flex: 1 },
    video: { marginTop: space[5], gap: space[2] },
    player: {
      aspectRatio: 16 / 9,
      borderRadius: radius.panel,
      overflow: 'hidden',
      backgroundColor: q.text,
      alignItems: 'center',
      justifyContent: 'center',
    },
    play: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: { ...type('title'), color: q.text },
    external: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: 44,
    },
    meta: { ...type('meta'), fontSize: 13, color: q.secondary },
    back: { marginTop: space[6] },
  });
