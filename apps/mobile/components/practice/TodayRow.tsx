import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { PracticeStats, TodayItem } from '@/lib/types';
import type { ThemeTokens } from '@/theme/tokens';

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
  /** When the day has just been closed: delay (ms) before this card's
   * check stamp lands, in step with the night ring. Null = no stamp. */
  stampDelay: number | null;
  onComplete: () => void;
  onUndo: (logId: string) => void;
  onRemove: () => void;
}

/** One scheduled exercise on Today - native counterpart to the web's
 * TodayRow, minus drag reordering and the Focus basket for now. */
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
}: TodayRowProps) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const completed = todayLogs.length > 0;
  // The API returns today's logs newest first.
  const latestLogId = todayLogs[0]?.id;

  return (
    <View
      style={[
        styles.card,
        completed && styles.cardCompleted,
        highlight && styles.cardHighlight,
      ]}
    >
      {completed && stampDelay !== null && (
        // Mounting plays the entrance, so it lands once, when the day closes,
        // and never replays on reload.
        <Animated.View
          entering={
            reducedMotion
              ? undefined
              : ZoomIn.delay(stampDelay).springify().damping(11)
          }
          style={styles.stamp}
          accessibilityLabel="Completed"
        >
          <SymbolView
            name={{
              ios: 'checkmark.circle.fill',
              android: 'check_circle',
              web: 'check_circle',
            }}
            size={22}
            tintColor={colors.achievement}
          />
        </Animated.View>
      )}
      {highlight && <Text style={styles.startHere}>Start here</Text>}
      <Pressable
        onPress={() => router.push(`/exercises/${item.exerciseId}`)}
        accessibilityRole="link"
      >
        <Text style={styles.name}>{item.exercise.name}</Text>
      </Pressable>
      {item.exercise.notes && (
        <Text style={styles.notes} numberOfLines={2}>
          {item.exercise.notes}
        </Text>
      )}
      {completed && (
        <Text style={styles.done}>Completed · {todayLogs.length} today</Text>
      )}
      {mode !== 'rest' && (
        <View style={styles.actions}>
          {mode === 'active' && (
            <Button
              label={completed ? 'Do again' : 'Complete'}
              variant={completed ? 'outline' : 'primary'}
              disabled={busy}
              onPress={onComplete}
            />
          )}
          {mode === 'active' && latestLogId && (
            <Button
              label="Undo latest"
              variant="ghost"
              disabled={busy}
              onPress={() => onUndo(latestLogId)}
            />
          )}
          <Button
            label="Remove"
            variant="ghost"
            disabled={busy}
            onPress={onRemove}
          />
        </View>
      )}
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      gap: 6,
    },
    stamp: { position: 'absolute', top: 12, right: 12 },
    cardCompleted: { borderColor: c.primary },
    cardHighlight: { borderColor: c.primary, borderWidth: 2 },
    startHere: {
      alignSelf: 'flex-start',
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.4,
      color: c.primaryForeground,
      backgroundColor: c.primary,
      borderRadius: 999,
      overflow: 'hidden',
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    name: { fontSize: 17, fontWeight: '600', color: c.foreground },
    notes: { fontSize: 14, lineHeight: 20, color: c.mutedForeground },
    done: { fontSize: 14, fontWeight: '600', color: c.foreground },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
      marginTop: 6,
    },
  });
