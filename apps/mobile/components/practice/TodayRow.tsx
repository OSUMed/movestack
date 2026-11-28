import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { QuietButton } from '@/components/quiet/Button';
import { SwipeRow, type SwipeAction } from '@/components/quiet/SwipeRow';
import {
  useContextMenu,
  type MenuAnchor,
} from '@/components/quiet/ContextMenu';
import type { ContextMenuGroups } from '@/stores/contextMenuStore';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import type { PracticeStats, TodayItem } from '@/lib/types';
import {
  component,
  stroke,
  layout,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** How the row behaves for the current day's lifecycle:
 * dormant - before starting: readable, no completion yet.
 * active  - the day is on: everything available.
 * rest    - the day is done: calm, nothing to act on. */
export type RowMode = 'dormant' | 'active' | 'rest';

interface TodayRowProps {
  item: TodayItem;
  todayLogs: PracticeStats['todayLogs'];
  mode: RowMode;
  /** Gently marks the suggested first exercise after starting the day. */
  highlight: boolean;
  busy: boolean;
  /** When the day has just been closed: delay (ms) before this row's check
   * lands, in step with the night ring. Null = no stamp. */
  stampDelay: number | null;
  onComplete: () => void;
  onUndo: (logId: string) => void;
  onRemove: () => void;
  /** Long-press actions and swipe shortcuts, once the day has started.
   * Practice passes none. */
  /** Long-press menu, built when opened. */
  menu?: () => ContextMenuGroups;
  swipeLeft?: SwipeAction[];
  swipeRight?: SwipeAction[];
}

/**
 * One scheduled exercise on Today: a flat row on the canvas, title and a
 * line of meta, and a 26dp circle (inside a 44dp touch target) that is an
 * empty ring until the exercise is done. Tapping the row opens its details
 * inline: the full notes, doing it again, undoing, removing, or opening the
 * exercise.
 */
export function TodayRow({
  item,
  todayLogs,
  mode,
  highlight,
  busy,
  stampDelay,
  onComplete,
  onUndo,
  onRemove,
  menu,
  swipeLeft,
  swipeRight,
}: TodayRowProps) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const lineRef = useRef<MenuAnchor>(null);
  const { open: openMenu, hidden: menuHidden } = useContextMenu(lineRef);
  const pulse = useSharedValue(0);
  const completed = todayLogs.length > 0;
  // The API returns today's logs newest first.
  const latestLogId = todayLogs[0]?.id;
  const { name, notes } = item.exercise;

  const meta = highlight
    ? 'Start here'
    : completed
      ? `Done · ${todayLogs.length} today`
      : notes;
  const canAct = mode === 'active' && !busy;
  // Before the day is started nothing on the row responds: no completing,
  // no details, no removing. Starting the day is what wakes the list.
  const locked = mode === 'dormant';

  // When the day closes, each done row's check answers the night ring with a
  // small bump and an outward ring, at its own moment. It is a pulse on a
  // check that was already true, so it never implies anything new was done.
  useEffect(() => {
    if (stampDelay === null || !completed || reducedMotion) return;
    pulse.set(0);
    pulse.set(withDelay(stampDelay, withTiming(1, { duration: 750 })));
  }, [stampDelay, completed, reducedMotion, pulse]);
  const bumpStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 + 0.18 * Math.sin(Math.PI * Math.min(1, pulse.get() * 2.2)) },
    ],
  }));
  const pulseRing = useAnimatedStyle(() => ({
    opacity: pulse.get() > 0 && pulse.get() < 1 ? 0.6 * (1 - pulse.get()) : 0,
    transform: [{ scale: 1 + 0.9 * pulse.get() }],
  }));

  function onCircle() {
    if (!canAct) return;
    if (completed && latestLogId) onUndo(latestLogId);
    else if (!completed) onComplete();
  }

  // The whole line lifts with its menu, so it is drawn by one function in
  // both places.
  const canMenu = !!menu && !locked;
  function showMenu() {
    if (menu && !locked)
      void openMenu(name, menu(), {
        content: lineContent(),
        style: styles.line,
      });
  }

  function lineContent() {
    return (
      <>
        <Pressable
          onPress={() => setOpen((v) => !v)}
          onLongPress={canMenu ? showMenu : undefined}
          delayLongPress={450}
          accessibilityActions={
            canMenu ? [{ name: 'longpress', label: 'More actions' }] : undefined
          }
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'longpress') showMenu();
          }}
          disabled={locked}
          accessibilityRole="button"
          accessibilityState={{ expanded: open, disabled: locked }}
          accessibilityLabel={name}
          accessibilityHint={
            locked
              ? 'Start your day to use this'
              : open
                ? 'Hides details'
                : 'Shows details'
          }
          style={styles.text}
        >
          <Text style={styles.title}>{name}</Text>
          {meta ? (
            <Text
              style={[styles.meta, highlight && { color: q.strongAccent }]}
              numberOfLines={open ? undefined : 1}
            >
              {meta}
            </Text>
          ) : null}
        </Pressable>

        <Pressable
          onPress={onCircle}
          disabled={!canAct}
          accessibilityRole={mode === 'active' ? 'checkbox' : 'image'}
          accessibilityLabel={
            completed
              ? `${name}, done. Undo latest completion`
              : mode === 'active'
                ? `Mark ${name} done`
                : `${name}, not done`
          }
          accessibilityState={{ checked: completed, disabled: !canAct }}
          style={styles.hit}
        >
          <View style={styles.ring} />
          {completed && (
            <>
              <Animated.View
                pointerEvents="none"
                style={[styles.pulseRing, { borderColor: q.focus }, pulseRing]}
              />
              <Animated.View style={[styles.fill, bumpStyle]}>
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                  size={component.exercise.checkIcon}
                  weight="semibold"
                  tintColor={q.onAccent}
                />
              </Animated.View>
            </>
          )}
        </Pressable>
      </>
    );
  }
  const line = (
    <View ref={lineRef} style={[styles.line, menuHidden && { opacity: 0 }]}>
      {lineContent()}
    </View>
  );

  return (
    <View>
      {/* Swipes are for the compact row; an opened row uses its buttons. */}
      {locked || open ? (
        line
      ) : (
        <SwipeRow left={swipeLeft} right={swipeRight}>
          {line}
        </SwipeRow>
      )}

      {open && !locked && (
        <View style={styles.details}>
          {notes ? <Text style={styles.notes}>{notes}</Text> : null}
          <View style={styles.actions}>
            {mode === 'active' && (
              <QuietButton
                label={completed ? 'Do again' : 'Mark done'}
                variant="secondary"
                disabled={busy}
                onPress={onComplete}
              />
            )}
            {mode === 'active' && latestLogId && (
              <QuietButton
                label="Undo latest"
                variant="text"
                disabled={busy}
                onPress={() => onUndo(latestLogId)}
              />
            )}
            <QuietButton
              label="View exercise"
              variant="text"
              onPress={() => router.push(`/exercises/${item.exerciseId}`)}
            />
            {mode !== 'rest' && (
              <QuietButton
                label="Remove"
                variant="text"
                disabled={busy}
                onPress={onRemove}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) => {
  const d = component.exercise.checkDiameter;
  return StyleSheet.create({
    line: {
      backgroundColor: q.background,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
      columnGap: space[3],
    },
    text: { flex: 1, gap: layout.rowGap },
    title: { ...type('title'), color: q.text },
    meta: { ...type('meta'), color: q.secondary },
    hit: {
      width: layout.hitTarget,
      height: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ring: {
      position: 'absolute',
      width: d,
      height: d,
      borderRadius: d / 2,
      borderWidth: component.exercise.checkStroke,
      borderColor: q.secondary,
    },
    pulseRing: {
      position: 'absolute',
      width: d,
      height: d,
      borderRadius: d / 2,
      borderWidth: stroke.focus,
    },
    fill: {
      width: d,
      height: d,
      borderRadius: d / 2,
      backgroundColor: q.strongAccent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    details: { paddingBottom: space[4], gap: space[3] },
    notes: { ...type('body'), color: q.text },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space[2],
    },
  });
};
