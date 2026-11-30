import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { quickTourHtml, quickTourUrl } from '@/lib/quickTour';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

const VIDEO_URL = quickTourUrl(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');

/**
 * The Quick Tour: a short video of the app, streamed from Supabase Storage
 * and played by the system video player inside a web view. Closing the
 * screen unmounts the player, which stops playback.
 */
export default function QuickTourScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(
    VIDEO_URL ? 'loading' : 'failed',
  );

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <View style={styles.head}>
        <Text style={styles.title}>Quick tour</Text>
        <QuietButton
          label="Close"
          variant="text"
          onPress={() => router.back()}
        />
      </View>
      <View style={styles.player}>
        {VIDEO_URL && state !== 'failed' && (
          <WebView
            source={{ html: quickTourHtml(VIDEO_URL, q.background) }}
            originWhitelist={['about:*']}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo
            onLoadEnd={() => setState('ready')}
            onError={() => setState('failed')}
            style={styles.web}
            accessibilityLabel="Quick tour video"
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
