import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet } from '@/hooks/useQuiet';
import type { PracticeHistory } from '@/hooks/usePracticeHistory';
import {
  cellKey,
  dateLabel,
  localToday,
  weekDates,
} from '@/lib/practiceHistory';
import { motion, radius, type } from '@/theme/quietJoy';

export function PracticeDayStrip({
  exerciseId,
  name,
  week,
  history,
}: {
  exerciseId: string;
  name: string;
  week: string;
  history: PracticeHistory;
}) {
  const { q } = useQuiet();
  const [inspecting, setInspecting] = useState<string | null>(null);
  const today = localToday();
  const records = history.logs.filter((l) => l.exerciseId === exerciseId);
  return (
    <>
      <View style={styles.grid}>
        {weekDates(week).map((date) => {
          const logs = records.filter((l) => l.date === date);
          const status = history.states.get(cellKey(exerciseId, date));
          return (
            <DayCell
              key={date}
              date={date}
              name={name}
              count={logs.length}
              today={date === today}
              future={date > today}
              pending={status === 'pending'}
              failed={status === 'error'}
              unavailable={!history.query.data || history.query.isError}
              onPress={() =>
                logs.length
                  ? setInspecting(date)
                  : void history.add(exerciseId, date)
              }
            />
          );
        })}
      </View>
      <Modal
        visible={!!inspecting}
        transparent
        animationType="none"
        onRequestClose={() => setInspecting(null)}
      >
        <View
          style={[styles.modal, { backgroundColor: q.background }]}
          accessibilityViewIsModal
        >
          <Text style={[type('section'), { color: q.text }]}>{name}</Text>
          <Text style={[type('body'), { color: q.secondary }]}>
            {inspecting && dateLabel(inspecting)}
          </Text>
          <ScrollView style={{ flexGrow: 0 }}>
            {records
              .filter((log) => log.date === inspecting)
              .map((log, i) => (
                <View
                  key={log.id}
                  style={[styles.record, { borderBottomColor: q.divider }]}
                >
                  <Text style={[type('body'), { color: q.text, flex: 1 }]}>
                    Practice {i + 1}
                  </Text>
                  <QuietButton
                    label="Remove"
                    variant="text"
                    disabled={
                      history.states.get(cellKey(exerciseId, log.date)) ===
                      'pending'
                    }
                    accessibilityLabel={`Remove practice ${i + 1} on ${dateLabel(log.date)}`}
                    onPress={() =>
                      Alert.alert(
                        'Remove this practice?',
                        `Only this record for ${dateLabel(log.date)} will be removed. Other records are kept.`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Remove',
                            style: 'destructive',
                            onPress: () => void history.remove(log),
                          },
                        ],
                      )
                    }
                  />
                </View>
              ))}
            {inspecting && !records.some((l) => l.date === inspecting) && (
              <Text style={[type('body'), { color: q.secondary }]}>
                No recorded practices.
              </Text>
            )}
          </ScrollView>
          <QuietButton
            label="Done"
            variant="secondary"
            onPress={() => setInspecting(null)}
          />
        </View>
      </Modal>
    </>
  );
}
function DayCell({
  date,
  name,
  count,
  today,
  future,
  pending,
  failed,
  unavailable,
  onPress,
}: {
  date: string;
  name: string;
  count: number;
  today: boolean;
  future: boolean;
  pending: boolean;
  failed: boolean;
  unavailable: boolean;
  onPress: () => void;
}) {
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));
  const disabled = future || pending || unavailable;
  return (
    <View style={styles.column}>
      <Animated.View style={animated}>
        <Pressable
          disabled={disabled}
          onPress={() => {
            if (!count && !reduced)
              scale.set(
                withSequence(
                  withTiming(motion.pressScale, { duration: 70 }),
                  withSpring(1, motion.springFallback),
                ),
              );
            onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${dateLabel(date, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}, ${future ? 'future date' : unavailable ? 'history unavailable' : `${count} ${count === 1 ? 'practice' : 'practices'}`}${failed ? ', save failed' : ''}`}
          accessibilityHint={
            count
              ? 'Inspect or remove an individual record'
              : 'Record practice for this date'
          }
          accessibilityState={{ disabled, busy: pending, selected: count > 0 }}
          style={[
            styles.square,
            {
              backgroundColor: count
                ? q.strongAccent
                : future
                  ? q.background
                  : q.surface,
              borderColor: failed
                ? q.danger
                : today
                  ? q.strongAccent
                  : future
                    ? q.divider
                    : 'transparent',
              borderWidth: today || failed ? 2 : 1,
            },
          ]}
        >
          {today && count > 0 && (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                inset: 2,
                borderWidth: 1,
                borderRadius: radius.small - 2,
                borderColor: q.onAccent,
              }}
            />
          )}
          <Text
            style={[
              type('body'),
              {
                color: count ? q.onAccent : disabled ? q.muted : q.strongAccent,
              },
            ]}
          >
            {failed
              ? '!'
              : unavailable
                ? '–'
                : count
                  ? '✓'
                  : future
                    ? '–'
                    : '+'}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 4 },
  column: { flex: 1, minWidth: 0 },
  square: {
    aspectRatio: 1,
    minHeight: 44,
    borderRadius: radius.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modal: {
    marginTop: 'auto',
    padding: 24,
    paddingBottom: 40,
    gap: 16,
    maxHeight: '80%',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
});
