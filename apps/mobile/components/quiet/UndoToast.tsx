import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  layout,
  radius,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { toast, useToastStore } from '@/stores/toastStore';

const DURATION_MS = 6000;

/**
 * The one shared acknowledgment: "Practice logged · Undo". Floats above the
 * tab bar, never blocks anything, replaces itself rather than stacking, and
 * leaves after six seconds. Mounted once in the root layout.
 */
export function UndoToastHost() {
  const current = useToastStore((s) => s.current);
  const dismiss = useToastStore((s) => s.dismiss);
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => dismiss(current.id), DURATION_MS);
    return () => clearTimeout(timer);
  }, [current, dismiss]);

  if (!current) return null;

  async function undo() {
    if (!current?.undo) return;
    dismiss(current.id);
    try {
      await current.undo();
    } catch {
      toast('Could not undo');
    }
  }

  return (
    <Animated.View
      key={current.id}
      entering={reduced ? undefined : FadeInDown.springify().damping(18)}
      exiting={FadeOut.duration(160)}
      style={[
        styles.toast,
        // Above the tab bar and the home indicator.
        { bottom: insets.bottom + layout.tabHeight + space[2] },
      ]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Text style={styles.message} numberOfLines={2}>
        {current.message}
      </Text>
      {current.undo && (
        <Pressable
          onPress={() => void undo()}
          accessibilityRole="button"
          accessibilityLabel={`Undo: ${current.message}`}
          style={styles.undo}
          hitSlop={4}
        >
          <Text style={[styles.undoText, { color: q.accentSoft }]}>Undo</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    toast: {
      position: 'absolute',
      left: space[4],
      right: space[4],
      minHeight: 48,
      borderRadius: radius.field,
      paddingHorizontal: space[4],
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
      // Inverted from the canvas, so it reads in every theme.
      backgroundColor: q.text,
    },
    message: {
      flex: 1,
      ...type('label'),
      fontSize: 13,
      lineHeight: 18,
      color: q.background,
      paddingVertical: space[3],
    },
    undo: {
      minWidth: layout.hitTarget,
      minHeight: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    undoText: { ...type('button'), fontSize: 14 },
  });
