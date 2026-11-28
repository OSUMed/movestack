import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet } from '@/hooks/useQuiet';
import {
  dateLabel,
  localToday,
  mondayOf,
  shiftDate,
  weekDates,
  weekLabel,
} from '@/lib/practiceHistory';
import { radius, type } from '@/theme/quietJoy';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export function WeekHeader({
  week,
  onChange,
  divider = false,
  saving = false,
}: {
  week: string;
  onChange: (week: string) => void;
  divider?: boolean;
  saving?: boolean;
}) {
  const { q } = useQuiet();
  const today = localToday();
  const current = mondayOf(today);
  const [month, setMonth] = useState<string | null>(null);
  const change = (date: string) => {
    if (!saving) onChange(mondayOf(date));
  };
  return (
    <View
      style={{
        backgroundColor: q.background,
        borderBottomWidth: 1,
        borderBottomColor: divider ? q.divider : q.background,
        paddingBottom: 12,
      }}
    >
      <View style={styles.navigation}>
        <Arrow
          label="Previous week"
          direction="‹"
          disabled={saving}
          onPress={() => change(shiftDate(week, -7))}
        />
        <Pressable
          style={styles.range}
          disabled={saving}
          accessibilityState={{ disabled: saving, busy: saving }}
          onPress={() => setMonth(week.slice(0, 7) + '-01')}
          accessibilityRole="button"
          accessibilityLabel={`${weekLabel(week)}. Choose week`}
        >
          <Text style={[type('label'), { textAlign: 'center', color: q.text }]}>
            {weekLabel(week)}
          </Text>
        </Pressable>
        <Arrow
          label="Next week"
          direction="›"
          disabled={saving || week >= current}
          onPress={() => change(shiftDate(week, 7))}
        />
      </View>
      {/* Reserve this row even in the current week to preserve scroll geometry. */}
      <QuietButton
        label={
          saving
            ? 'Saving practice…'
            : week === current
              ? 'Current week'
              : 'Return to this week'
        }
        variant="text"
        disabled={saving || week === current}
        onPress={() => change(current)}
      />
      <View style={styles.grid}>
        {weekDates(week).map((date, i) => (
          <View
            key={date}
            style={styles.column}
            accessible
            accessibilityLabel={dateLabel(date, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          >
            <Text style={[type('meta'), { color: q.secondary }]}>
              {DAYS[i]}
            </Text>
            <Text
              style={[
                type('label'),
                { color: date === today ? q.strongAccent : q.text },
              ]}
            >
              {Number(date.slice(8))}
            </Text>
          </View>
        ))}
      </View>
      <Modal
        visible={!!month}
        transparent
        animationType="none"
        onRequestClose={() => setMonth(null)}
      >
        <View
          style={[styles.calendar, { backgroundColor: q.elevated }]}
          accessibilityViewIsModal
        >
          <ScrollView>
            <Text style={[type('section'), { color: q.text }]}>
              Choose a week
            </Text>
            {month && (
              <>
                <View style={styles.navigation}>
                  <Arrow
                    label="Previous month"
                    direction="‹"
                    onPress={() => setMonth(moveMonth(month, -1))}
                  />
                  <Text
                    style={[
                      type('label'),
                      { color: q.text, flex: 1, textAlign: 'center' },
                    ]}
                  >
                    {dateLabel(month, { month: 'long', year: 'numeric' })}
                  </Text>
                  <Arrow
                    label="Next month"
                    direction="›"
                    disabled={month.slice(0, 7) >= today.slice(0, 7)}
                    onPress={() => setMonth(moveMonth(month, 1))}
                  />
                </View>
                <View style={styles.navigation}>
                  <QuietButton
                    label="Previous year"
                    variant="text"
                    onPress={() => setMonth(moveMonth(month, -12))}
                  />
                  <QuietButton
                    label="Next year"
                    variant="text"
                    disabled={moveMonth(month, 12) > today}
                    onPress={() => setMonth(moveMonth(month, 12))}
                  />
                </View>
                <View style={styles.grid}>
                  {DAYS.map((d, i) => (
                    <Text
                      key={i}
                      style={[
                        type('meta'),
                        styles.column,
                        { textAlign: 'center', color: q.secondary },
                      ]}
                    >
                      {d}
                    </Text>
                  ))}
                </View>
                {Array.from({ length: 6 }, (_, row) => (
                  <View key={row} style={styles.grid}>
                    {weekDates(shiftDate(mondayOf(month), row * 7)).map(
                      (date) => (
                        <Pressable
                          key={date}
                          disabled={date > today}
                          accessibilityRole="button"
                          accessibilityLabel={`Week containing ${dateLabel(date)}`}
                          accessibilityState={{
                            disabled: date > today,
                            selected: mondayOf(date) === week,
                          }}
                          onPress={() => {
                            change(date);
                            setMonth(null);
                          }}
                          style={[
                            styles.calendarDay,
                            {
                              backgroundColor:
                                mondayOf(date) === week
                                  ? q.accentSoft
                                  : q.elevated,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              type('body'),
                              {
                                color:
                                  date.slice(0, 7) === month.slice(0, 7) &&
                                  date <= today
                                    ? q.text
                                    : q.muted,
                              },
                            ]}
                          >
                            {Number(date.slice(8))}
                          </Text>
                        </Pressable>
                      ),
                    )}
                  </View>
                ))}
              </>
            )}
            <QuietButton
              label="Done"
              variant="secondary"
              onPress={() => setMonth(null)}
            />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
function moveMonth(month: string, offset: number) {
  const date = new Date(`${month}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}
function Arrow({
  label,
  direction,
  disabled,
  onPress,
}: {
  label: string;
  direction: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { q } = useQuiet();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={styles.arrow}
    >
      <Text
        style={{ fontSize: 28, color: disabled ? q.muted : q.strongAccent }}
      >
        {direction}
      </Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  arrow: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  range: { flex: 1, minHeight: 44, justifyContent: 'center' },
  grid: { flexDirection: 'row', gap: 4 },
  column: { flex: 1, alignItems: 'center', minWidth: 0 },
  calendar: {
    marginTop: 'auto',
    maxHeight: '85%',
    padding: 20,
    paddingBottom: 40,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  calendarDay: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radius.small,
  },
});
