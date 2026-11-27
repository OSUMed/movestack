import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AddExercisesModal } from '@/components/practice/AddExercisesModal';
import { TodayProgress } from '@/components/practice/TodayProgress';
import { TodayRow } from '@/components/practice/TodayRow';
import { Button } from '@/components/ui/Button';
import { usePractice } from '@/hooks/usePractice';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { uuidv4 } from '@/lib/uuid';
import type { ThemeTokens } from '@/theme/tokens';

export default function TodayScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const p = usePractice();
  const [adding, setAdding] = useState(false);

  const rows = p.today.data;
  const logsByExercise = useMemo(
    () => new Map((p.stats.data ?? []).map((s) => [s.exerciseId, s.todayLogs])),
    [p.stats.data],
  );
  const completedCount = (rows ?? []).filter(
    (item) => (logsByExercise.get(item.exerciseId)?.length ?? 0) > 0,
  ).length;
  const busy = p.complete.isPending || p.undo.isPending || p.remove.isPending;
  const refreshing = p.today.isRefetching || p.stats.isRefetching;

  function refresh() {
    void p.today.refetch();
    void p.stats.refetch();
  }

  function complete(exerciseId: string) {
    p.complete.mutate(
      { exerciseIds: [exerciseId], requestId: uuidv4() },
      { onError: () => Alert.alert('Could not record practice') },
    );
  }

  function undo(logId: string) {
    p.undo.mutate(logId, { onError: () => Alert.alert('Could not undo') });
  }

  function remove(id: string) {
    p.remove.mutate(id, {
      onError: () => Alert.alert('Could not remove exercise'),
    });
  }

  function add(exerciseIds: string[]) {
    p.add.mutate(exerciseIds, {
      onSuccess: () => setAdding(false),
      onError: () => Alert.alert('Could not add exercises'),
    });
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.subtitle}>A little practice, consistently.</Text>
        <Button label="Add Exercises" onPress={() => setAdding(true)} />
      </View>
      {rows && <TodayProgress completed={completedCount} total={rows.length} />}
      {(p.today.isError || p.stats.isError) && (
        <Pressable onPress={refresh}>
          <Text style={styles.error}>
            Could not load practice data. Tap to retry.
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={styles.screen}>
      {p.today.isPending ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>
            {p.today.failureCount === 0
              ? 'Loading your practice...'
              : 'API is waking up. The free tier can take up to a minute.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={rows ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            p.today.isError ? undefined : (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>
                  Nothing scheduled for today
                </Text>
                <Text style={styles.muted}>
                  Add an exercise to start your practice.
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => (
            <TodayRow
              item={item}
              todayLogs={logsByExercise.get(item.exerciseId) ?? []}
              busy={busy || p.stats.isPending || p.stats.isError}
              onComplete={() => complete(item.exerciseId)}
              onUndo={undo}
              onRemove={() => remove(item.id)}
            />
          )}
        />
      )}

      <AddExercisesModal
        visible={adding}
        excludeIds={(rows ?? []).map((item) => item.exerciseId)}
        saving={p.add.isPending}
        onClose={() => setAdding(false)}
        onAdd={add}
      />
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    list: { padding: 16, paddingBottom: 48 },
    header: { gap: 14, marginBottom: 16 },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    subtitle: { flex: 1, fontSize: 15, color: c.mutedForeground },
    separator: { height: 10 },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 32,
    },
    muted: { fontSize: 15, color: c.mutedForeground, textAlign: 'center' },
    error: { fontSize: 14, color: c.destructive },
    empty: {
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.input,
      borderRadius: 14,
      padding: 32,
    },
    emptyTitle: { fontSize: 17, fontWeight: '600', color: c.foreground },
  });
