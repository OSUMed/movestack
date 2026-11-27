import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { useThemedStyles } from '@/hooks/useTheme';
import type { PracticeStats, TodayItem } from '@/lib/types';
import type { ThemeTokens } from '@/theme/tokens';

interface TodayRowProps {
  item: TodayItem;
  todayLogs: PracticeStats['todayLogs'];
  busy: boolean;
  onComplete: () => void;
  onUndo: (logId: string) => void;
  onRemove: () => void;
}

/** One scheduled exercise on Today - native counterpart to the web's
 * TodayRow, minus drag reordering and the Focus basket for now. */
export function TodayRow({
  item,
  todayLogs,
  busy,
  onComplete,
  onUndo,
  onRemove,
}: TodayRowProps) {
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const completed = todayLogs.length > 0;
  // The API returns today's logs newest first.
  const latestLogId = todayLogs[0]?.id;

  return (
    <View style={[styles.card, completed && styles.cardCompleted]}>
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
      <View style={styles.actions}>
        <Button
          label={completed ? 'Do again' : 'Complete'}
          variant={completed ? 'outline' : 'primary'}
          disabled={busy}
          onPress={onComplete}
        />
        {latestLogId && (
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
    cardCompleted: { borderColor: c.primary },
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
