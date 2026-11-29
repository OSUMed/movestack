import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useDay } from '@/hooks/useDay';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { pickOne } from '@/lib/actions';
import { resetHourLabel } from '@/lib/dayCopy';
import { toast } from '@/stores/toastStore';
import { space, type, radius, type QuietPalette } from '@/theme/quietJoy';

// Midnight through 11 AM: late enough for a night owl, never past the morning.
const HOURS = Array.from({ length: 12 }, (_, h) => ({
  value: String(h),
  label: resetHourLabel(h),
}));

/** When the day resets. Until then, a day you are still in stays the same
 * day - so staying up past midnight doesn't start tomorrow's. Practice
 * already logged keeps the day it was recorded on. */
export function DaySettings() {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const { day, setResetHour } = useDay();
  const hour = day.data?.dayResetHour;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={(e) =>
          pickOne(
            e.currentTarget,
            'Day resets at',
            HOURS,
            hour === undefined ? null : String(hour),
            (value) =>
              setResetHour.mutate(Number(value), {
                onError: () => toast('Could not change when the day resets'),
              }),
          )
        }
        disabled={hour === undefined || setResetHour.isPending}
        accessibilityRole="button"
        accessibilityLabel={`Day resets at ${hour === undefined ? '' : resetHourLabel(hour)}`}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
      >
        <Text style={styles.title}>Day resets at</Text>
        <View style={styles.value}>
          <Text style={styles.valueText}>
            {hour === undefined ? '—' : resetHourLabel(hour)}
          </Text>
          <SymbolView
            name={{
              ios: 'chevron.up.chevron.down',
              android: 'unfold_more',
              web: 'unfold_more',
            }}
            size={12}
            tintColor={q.secondary}
          />
        </View>
      </Pressable>
      <Text style={styles.hint}>
        Until then, today stays today, even past midnight.
      </Text>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: q.elevated,
      borderRadius: radius.field,
      padding: space[4],
      gap: space[2],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 44,
    },
    title: { ...type('title'), color: q.text },
    value: { flexDirection: 'row', alignItems: 'center', columnGap: space[2] },
    valueText: { ...type('label'), color: q.text },
    hint: { ...type('meta'), color: q.secondary },
  });
