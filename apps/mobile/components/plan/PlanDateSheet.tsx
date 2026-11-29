import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { dateLabel, mondayOf, shiftDate } from '@/lib/practiceHistory';
import {
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { chevron } from './PlanBoard';

export type DateChoice = {
  title: string;
  initial: string;
  unavailable: string[];
  unavailableDescription?: string;
  onChoose: (date: string) => void;
};

export function PlanDateSheet({
  choice,
  onClose,
}: {
  choice: DateChoice | null;
  onClose: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  return (
    <Modal
      visible={!!choice}
      animationType="fade"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {choice && <DateGrid choice={choice} onClose={onClose} styles={styles} />}
    </Modal>
  );
}

function DateGrid({
  choice,
  onClose,
  styles,
}: {
  choice: DateChoice;
  onClose: () => void;
  styles: ReturnType<typeof makeStyles>;
}) {
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(choice.initial.slice(0, 7) + '-01');
  const start = mondayOf(month);

  function monthAt(offset: number) {
    const date = new Date(month + 'T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + offset);
    return date.toISOString().slice(0, 10);
  }

  return (
    <ScrollView
      style={styles.sheet}
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingTop: insets.top + space[3],
        paddingBottom: insets.bottom + space[4],
      }}
    >
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {choice.title}
        </Text>
        <QuietButton label="Cancel" variant="text" onPress={onClose} />
      </View>
      <View style={styles.header}>
        <Pressable
          style={styles.arrow}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          onPress={() => setMonth(monthAt(-1))}
        >
          <SymbolView
            name={chevron.previous}
            size={17}
            tintColor={q.strongAccent}
          />
        </Pressable>
        <Text style={styles.title} accessibilityLiveRegion="polite">
          {dateLabel(month, { month: 'long', year: 'numeric' })}
        </Text>
        <Pressable
          style={styles.arrow}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => setMonth(monthAt(1))}
        >
          <SymbolView
            name={chevron.next}
            size={17}
            tintColor={q.strongAccent}
          />
        </Pressable>
      </View>
      <View style={styles.week}>
        {Array.from({ length: 7 }, (_, col) => (
          <Text key={col} style={styles.weekday}>
            {dateLabel(shiftDate(start, col), { weekday: 'narrow' })}
          </Text>
        ))}
      </View>
      {Array.from(
        {
          length: Math.ceil(
            (Date.parse(monthAt(1)) - Date.parse(start)) / (86400000 * 7),
          ),
        },
        (_, row) => (
          <View key={row} style={styles.week}>
            {Array.from({ length: 7 }, (_, col) => {
              const date = shiftDate(start, row * 7 + col);
              const inMonth = date.slice(0, 7) === month.slice(0, 7);
              const unavailable = choice.unavailable.includes(date);
              if (!inMonth) return <View key={date} style={styles.day} />;
              return (
                <Pressable
                  key={date}
                  style={[
                    styles.day,
                    date === choice.initial && styles.initial,
                  ]}
                  disabled={unavailable}
                  accessibilityRole="button"
                  accessibilityLabel={
                    dateLabel(date, {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    }) +
                    (unavailable
                      ? ', ' +
                        (choice.unavailableDescription ?? 'already scheduled')
                      : '')
                  }
                  accessibilityState={{ disabled: unavailable }}
                  onPress={() => {
                    onClose();
                    choice.onChoose(date);
                  }}
                >
                  <Text style={[styles.number, unavailable && styles.disabled]}>
                    {Number(date.slice(8))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ),
      )}
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: space[2],
    },
    title: { ...type('title'), color: q.text, flexShrink: 1 },
    arrow: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    week: { flexDirection: 'row' },
    weekday: {
      ...type('meta'),
      flex: 1,
      color: q.secondary,
      textAlign: 'center',
    },
    day: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.field,
    },
    initial: { borderColor: q.strongAccent, borderWidth: stroke.control },
    number: { ...type('body'), color: q.text },
    disabled: { color: q.muted, textDecorationLine: 'line-through' },
  });
