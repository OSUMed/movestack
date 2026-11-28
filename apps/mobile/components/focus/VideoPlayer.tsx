import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

const LOAD_TIMEOUT_MS = 12_000;

/**
 * An embedded 16:9 player for a trusted embed URL (see getVideoEmbedUrl).
 * Mounted only while visible, so closing the sheet removes it and playback
 * stops. Navigation is locked to the embed's own origin. If the player
 * can't load (offline, blocked, or too slow), it is replaced by a plain
 * button that opens the video's own link outside the app.
 */
export function VideoPlayer({
  embedUrl,
  url,
}: {
  embedUrl: string;
  url: string;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const origin = new URL(embedUrl).origin;

  useEffect(() => {
    if (state !== 'loading') return;
    const timer = setTimeout(() => setState('failed'), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [state]);

  if (state === 'failed') {
    return (
      <Pressable
        onPress={() => void Linking.openURL(url)}
        accessibilityRole="link"
        accessibilityLabel="This video can't play here. Open it outside the app."
        style={({ pressed }) => [
          styles.frame,
          styles.failed,
          pressed && { opacity: 0.85 },
        ]}
      >
        <SymbolView
          name={{
            ios: 'arrow.up.right.square',
            android: 'open_in_new',
            web: 'open_in_new',
          }}
          size={26}
          tintColor={q.onAccent}
        />
        <Text style={styles.failedTitle}>Open video</Text>
        <Text style={styles.failedMeta}>
          {"It can't play here. This opens it in your browser."}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.frame}>
      <WebView
        source={{ uri: embedUrl }}
        style={styles.web}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        allowsFullscreenVideo
        javaScriptEnabled
        originWhitelist={[origin]}
        onShouldStartLoadWithRequest={(req) =>
          req.url.startsWith(origin) || req.url === 'about:blank'
        }
        onLoadEnd={() => setState((s) => (s === 'failed' ? s : 'ready'))}
        onError={() => setState('failed')}
        onHttpError={() => setState('failed')}
        accessibilityLabel="Exercise video"
      />
      {state === 'loading' && (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={q.onAccent} />
        </View>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    frame: {
      aspectRatio: 16 / 9,
      borderRadius: radius.panel,
      overflow: 'hidden',
      backgroundColor: q.text,
    },
    web: { flex: 1, backgroundColor: 'transparent' },
    loading: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    failed: {
      backgroundColor: q.strongAccent,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[2],
      padding: space[4],
    },
    failedTitle: { ...type('title'), color: q.onAccent },
    failedMeta: { ...type('meta'), color: q.onAccent, textAlign: 'center' },
  });
