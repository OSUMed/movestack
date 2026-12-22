import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlan } from '@/hooks/usePlan';
import { usePractice } from '@/hooks/usePractice';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { itemName } from '@/lib/planWorkspace';
import { dateLabel, shiftDate } from '@/lib/practiceHistory';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

export function DayLinks({
  date,
  today,
  onSelect,
}: {
  date: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  // "Yesterday" and "Tomorrow" are only true from today; on any other day the
  // same links step one day back or forward.
  const onToday = date === today;
  const links = [
    {
      date: shiftDate(date, -1),
      label: onToday ? 'Yesterday' : 'Previous day',
      action: 'Previous day',
    },
    ...(onToday
      ? []
      : [{ date: today, label: 'Go to today', action: 'Go to today' }]),
    {
      date: shiftDate(date, 1),
      label: onToday ? 'Tomorrow' : 'Next day',
      action: 'Next day',
    },
  ];
  return (
    <View style={styles.links}>
      {links.map((link) => (
        <Pressable
          key={link.label}
          accessibilityRole="button"
          accessibilityLabel={`${link.action}, ${dateLabel(link.date)}`}
          style={styles.link}
          onPress={() => onSelect(link.date)}
        >
          <Text style={styles.linkText}>{link.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function NearbyDay({
  date,
  today,
  onSelect,
}: {
  date: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const past = date < today;
  const heading =
    date === shiftDate(today, -1)
      ? 'Yesterday'
      : date === shiftDate(today, 1)
        ? 'Tomorrow'
        : dateLabel(date, { weekday: 'long' });
  const practice = usePractice(past ? date : undefined);
  const plan = usePlan(date, date, !past);
  const pending = past
    ? practice.today.isPending || practice.stats.isPending
    : plan.isPending;
  const failed = past
    ? practice.today.isError || practice.stats.isError
    : plan.isError;
  const refreshing = past
    ? practice.today.isRefetching || practice.stats.isRefetching
    : plan.isRefetching;
  const refresh = () => {
    if (past) {
      void practice.today.refetch();
      void practice.stats.refetch();
    } else {
      void plan.refetch();
    }
  };

  const practiced = new Map(
    (practice.stats.data ?? [])
      .filter((row) => row.todayLogs.length > 0)
      .map((row) => [row.exerciseId, row.name]),
  );
  const queued = new Set(
    (practice.today.data ?? []).map((item) => item.exerciseId),
  );
  const rows = past
    ? [
        ...(practice.today.data ?? []).map((item) => ({
          key: item.exerciseId,
          name: item.exercise.name,
          detail: practiced.has(item.exerciseId) ? 'Completed' : 'Scheduled',
          exerciseId: item.exerciseId,
        })),
        ...[...practiced]
          .filter(([id]) => !queued.has(id))
          .map(([id, name]) => ({
            key: id,
            name: name ?? 'Exercise',
            detail: 'Completed',
            exerciseId: id,
          })),
      ]
    : (plan.data ?? []).map((item) => ({
        key: item.id,
        name: item.missing ? 'Deleted item' : itemName(item),
        detail: undefined,
        exerciseId:
          item.targetType === 'exercise' && !item.missing
            ? item.targetId
            : undefined,
      }));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingTop: insets.top + space[4],
        paddingBottom: space[8],
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={q.strongAccent}
        />
      }
    >
      <Text style={styles.date}>
        {dateLabel(date, { weekday: 'long', month: 'long', day: 'numeric' })}
      </Text>
      <Text style={styles.title} accessibilityRole="header">
        {heading}
      </Text>
      <DayLinks date={date} today={today} onSelect={onSelect} />
      {pending ? (
        <ActivityIndicator color={q.strongAccent} />
      ) : failed ? (
        <Pressable
          accessibilityRole="button"
          onPress={refresh}
          style={styles.row}
        >
          <Text style={styles.linkText}>
            Could not load this day. Try again
          </Text>
        </Pressable>
      ) : rows.length === 0 ? (
        <Text style={styles.date}>
          {past ? 'No exercises for this day.' : 'Nothing scheduled.'}
        </Text>
      ) : (
        rows.map(({ key, name, detail, exerciseId }) => {
          const content = (
            <>
              <Text style={styles.name}>{name}</Text>
              {detail && <Text style={styles.date}>{detail}</Text>}
            </>
          );
          return exerciseId ? (
            <Pressable
              accessibilityRole="button"
              key={key}
              style={styles.row}
              onPress={() => router.push(`/exercises/${exerciseId}`)}
            >
              {content}
            </Pressable>
          ) : (
            <View key={key} style={styles.row}>
              {content}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { backgroundColor: q.background, flex: 1 },
    date: { ...type('meta'), color: q.secondary },
    title: { ...type('page'), color: q.text, marginTop: space[2] },
    links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[4] },
    link: { minHeight: 44, justifyContent: 'center' },
    linkText: { ...type('meta'), color: q.secondary },
    row: {
      paddingVertical: space[3],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: q.divider,
      gap: space[1],
    },
    name: { ...type('body'), color: q.text },
  });
