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
import { dateLabel } from '@/lib/practiceHistory';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

export type NearbyDayChoice = 'yesterday' | 'tomorrow';

export function DayLinks({
  selected,
  onSelect,
}: {
  selected: NearbyDayChoice | null;
  onSelect: (value: NearbyDayChoice | null) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const links = [
    { value: 'yesterday', label: 'Yesterday' },
    { value: null, label: 'Go to today' },
    { value: 'tomorrow', label: 'Tomorrow' },
  ] as const;
  return (
    <View style={styles.links}>
      {links
        .filter(({ value }) => value !== selected)
        .map(({ value, label }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            style={styles.link}
            onPress={() => onSelect(value)}
          >
            <Text style={styles.linkText}>{label}</Text>
          </Pressable>
        ))}
    </View>
  );
}

export function NearbyDay({
  date,
  selected,
  onSelect,
}: {
  date: string;
  selected: NearbyDayChoice;
  onSelect: (value: NearbyDayChoice | null) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const yesterday = selected === 'yesterday';
  const practice = usePractice(yesterday ? date : undefined);
  const plan = usePlan(date, date, !yesterday);
  const pending = yesterday
    ? practice.today.isPending || practice.stats.isPending
    : plan.isPending;
  const failed = yesterday
    ? practice.today.isError || practice.stats.isError
    : plan.isError;
  const refreshing = yesterday
    ? practice.today.isRefetching || practice.stats.isRefetching
    : plan.isRefetching;
  const refresh = () => {
    if (yesterday) {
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
  const rows = yesterday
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
        {yesterday ? 'Yesterday' : 'Tomorrow'}
      </Text>
      <DayLinks selected={selected} onSelect={onSelect} />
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
          {yesterday ? 'No exercises for this day.' : 'Nothing scheduled.'}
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
