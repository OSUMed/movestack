import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { useQuietStyles } from '@/hooks/useQuiet';
import { useConfirmStore, type ConfirmRequest } from '@/stores/confirmStore';
import {
  motion,
  radius,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const SCRIM = 'rgba(0, 0, 0, 0.32)';

/**
 * The Quiet Joy stand-in for a native confirm alert: a card on the elevated
 * surface, anchored to the bottom, with the question and a cancel/confirm
 * pair - never the system's own white alert box. Mounted once in the root
 * layout; opened with `confirm`/`confirmDestructive` from lib/actions.
 */
export function ConfirmHost() {
  const request = useConfirmStore((s) => s.request);

  function finish() {
    useConfirmStore.getState().clear();
  }

  return (
    <Modal
      visible={!!request}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => useConfirmStore.getState().close(false)}
    >
      {request && <Sheet key={request.id} request={request} onGone={finish} />}
    </Modal>
  );
}

function Sheet({
  request,
  onGone,
}: {
  request: ConfirmRequest;
  onGone: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const closing = useConfirmStore((s) => s.closing);
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      reduced
        ? withTiming(1, { duration: motion.reducedFade })
        : withSpring(1, motion.springFallback),
    );
  }, [progress, reduced]);

  useEffect(() => {
    if (!closing) return;
    const ms = reduced ? motion.reducedFade : motion.fade;
    progress.set(withTiming(0, { duration: ms }));
    const t = setTimeout(onGone, ms + 10);
    return () => clearTimeout(t);
  }, [closing, reduced, progress, onGone]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 24 }],
  }));

  return (
    <View style={styles.fill}>
      <Animated.View
        style={[styles.fill, { backgroundColor: SCRIM }, scrimStyle]}
      >
        <Pressable
          style={styles.fill}
          onPress={() => useConfirmStore.getState().close(false)}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.card,
          { paddingBottom: insets.bottom + space[4] },
          cardStyle,
        ]}
        accessibilityViewIsModal
        accessibilityRole="alert"
      >
        <Text style={styles.title} accessibilityRole="header">
          {request.title}
        </Text>
        <Text style={styles.message}>{request.message}</Text>
        <View style={styles.actions}>
          <QuietButton
            label={request.confirmLabel}
            variant="primary"
            danger={request.destructive}
            onPress={() => useConfirmStore.getState().close(true)}
          />
          <QuietButton
            label="Cancel"
            variant="text"
            onPress={() => useConfirmStore.getState().close(false)}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    card: {
      position: 'absolute',
      left: space[4],
      right: space[4],
      bottom: space[4],
      backgroundColor: q.elevated,
      borderRadius: radius.sheet,
      padding: space[6],
      gap: space[2],
    },
    title: { ...type('milestone'), color: q.text },
    message: { ...type('body'), color: q.secondary, marginBottom: space[2] },
    actions: { gap: space[2] },
  });
