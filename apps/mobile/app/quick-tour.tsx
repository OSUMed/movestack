import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  isTutorialId,
  muteScript,
  quickTourHtml,
  TUTORIALS,
  tutorialUrl,
} from '@/lib/quickTour';
import { useTutorialStore } from '@/stores/tutorialStore';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';

/**
 * A tutorial video (`?video=quick-tour` or `getting-started`), streamed from
 * Supabase Storage and played by the system video player inside a web view.
 * Closing the screen unmounts the player, which stops playback. Sound starts
 * muted; the speaker button toggles it and the choice is remembered for both
 * tutorials.
 */
export default function QuickTourScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { video } = useLocalSearchParams<{ video?: string }>();
  const id = isTutorialId(video) ? video : 'quick-tour';
  const videoUrl = tutorialUrl(SUPABASE_URL, id);
  const { title } = TUTORIALS[id];
  const muted = useTutorialStore((s) => s.muted);
  const setMuted = useTutorialStore((s) => s.setMuted);
  // The page is built once with the starting sound setting; later toggles
  // are sent to the playing video so it doesn't restart.
  const [startMuted] = useState(muted);
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(
    videoUrl ? 'loading' : 'failed',
  );

  function toggleSound() {
    const next = !muted;
    setMuted(next);
    web.current?.injectJavaScript(muteScript(next));
  }

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Pressable
          onPress={toggleSound}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Turn sound on' : 'Turn sound off'}
          style={styles.sound}
        >
          <SymbolView
            name={{
              ios: muted ? 'speaker.slash' : 'speaker.wave.2',
              android: muted ? 'volume_off' : 'volume_up',
              web: muted ? 'volume_off' : 'volume_up',
            }}
            size={18}
            tintColor={q.secondary}
          />
        </Pressable>
        <QuietButton
          label="Close"
          variant="text"
          onPress={() => router.back()}
        />
      </View>
      <View style={styles.player}>
        {videoUrl && state !== 'failed' && (
          <WebView
            ref={web}
            source={{ html: quickTourHtml(videoUrl, q.background, startMuted) }}
            originWhitelist={['about:*']}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo
            onLoadEnd={() => setState('ready')}
            onError={() => setState('failed')}
            style={styles.web}
            accessibilityLabel={`${title} video`}
          />
        )}
        {state === 'loading' && (
          <View style={styles.overlay}>
            <ActivityIndicator color={q.secondary} />
          </View>
        )}
        {state === 'failed' && (
          <View style={styles.overlay}>
            <Text style={styles.note}>
              The tour couldn&apos;t load. Check your connection and try again.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space[5],
      paddingTop: space[5],
      paddingBottom: space[3],
    },
    title: { ...type('section'), color: q.text, flex: 1 },
    sound: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    player: { flex: 1 },
    web: { flex: 1, backgroundColor: q.background },
    overlay: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      padding: space[6],
    },
    note: { ...type('body'), color: q.secondary, textAlign: 'center' },
  });
