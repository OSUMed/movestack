import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AttributePills } from '@/components/quiet/AttributePills';
import { QuietButton } from '@/components/quiet/Button';
import {
  PlanDateSheet,
  type DateChoice,
} from '@/components/plan/PlanDateSheet';
import { useCollections } from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { usePlanScheduler } from '@/hooks/usePlanScheduler';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useWorkout } from '@/hooks/useWorkouts';
import {
  foundationCollectionIds,
  foundationCollectionsOf,
  prescription,
} from '@/lib/foundations';
import { localToday } from '@/lib/practiceHistory';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/**
 * A workout, previewed: its Foundation collections (from its exercises as
 * they are now) and its exercises in order with what each asks for. Add it to
 * Today or schedule it; close by swiping down or with Close.
 */
export default function WorkoutPreviewScreen() {
  return (
    <QuietSurface context="functional">
      <WorkoutPreviewBody />
    </QuietSurface>
  );
}

function WorkoutPreviewBody() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkout(id);
  const library = useExercises(undefined, 'all');
  const collections = useCollections();
  const actions = usePracticeActions();
  const scheduler = usePlanScheduler();
  const [choice, setChoice] = useState<DateChoice | null>(null);

  const entries = workout.data?.exercises ?? [];
  const exerciseIds = entries.map((e) => e.exerciseId);
  const pills = useMemo(
    () =>
      foundationCollectionsOf(
        entries.map((e) => e.exerciseId),
        library.data ?? [],
        foundationCollectionIds(collections.data),
      ).map((c) => ({ key: c.id, label: c.name })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [workout.data, library.data, collections.data],
  );

  async function addToToday() {
    await actions.addToToday(exerciseIds);
    router.back();
  }

  function schedule() {
    if (!workout.data) return;
    const target = {
      targetType: 'workout' as const,
      targetId: workout.data.id,
      label: workout.data.name,
      preview: { workout: workout.data },
    };
    setChoice({
      title: 'Schedule on date',
      initial: localToday(),
      unavailable: [],
      onChoose: (date) => void scheduler.add(target, date),
    });
  }

  return (
    <>
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={{
          padding: gutter,
          paddingTop: space[6],
          gap: space[3],
        }}
      >
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.head}>
          <Text
            style={styles.title}
            numberOfLines={2}
            accessibilityRole="header"
          >
            {workout.data?.name ?? ''}
          </Text>
          <QuietButton
            label="Close"
            variant="text"
            onPress={() => router.back()}
          />
        </View>

        {!workout.data ? (
          <View style={styles.center}>
            {workout.isError ? (
              <>
                <Text style={styles.muted}>Could not load this workout.</Text>
                <QuietButton
                  label="Retry"
                  variant="secondary"
                  onPress={() => void workout.refetch()}
                />
              </>
            ) : (
              <ActivityIndicator color={q.strongAccent} />
            )}
          </View>
        ) : (
          <>
            <AttributePills
              pills={pills.map((p) => ({ ...p, emphasized: true }))}
              onPressPill={(id) => router.push(`/collections/${id}`)}
            />
            <Text style={styles.muted}>
              {entries.length} {entries.length === 1 ? 'exercise' : 'exercises'}
            </Text>
            <View style={styles.actions}>
              <QuietButton
                label="Add to Today"
                variant="primary"
                disabled={actions.adding || entries.length === 0}
                onPress={() => void addToToday()}
              />
              <QuietButton
                label="Schedule…"
                variant="secondary"
                onPress={schedule}
              />
            </View>
            <View>
              {entries.map((entry) => {
                const detail = prescription(entry);
                return (
                  <Pressable
                    key={entry.id}
                    onPress={() =>
                      router.push(`/exercises/${entry.exerciseId}`)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${entry.exercise.name}${detail ? `. ${detail}` : ''}`}
                    accessibilityHint="Opens the exercise"
                    style={({ pressed }) => [
                      styles.row,
                      pressed && { backgroundColor: q.surface },
                    ]}
                  >
                    <View style={{ flex: 1, gap: space[1] }}>
                      <Text style={styles.name}>{entry.exercise.name}</Text>
                      {!!detail && <Text style={styles.meta}>{detail}</Text>}
                    </View>
                    <SymbolView
                      name={{
                        ios: 'chevron.right',
                        android: 'chevron_right',
                        web: 'chevron_right',
                      }}
                      size={14}
                      tintColor={q.secondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
      <PlanDateSheet choice={choice} onClose={() => setChoice(null)} />
    </>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.elevated },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    title: { ...type('section'), color: q.text, flex: 1 },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
      paddingVertical: space[8],
    },
    muted: { ...type('meta'), color: q.secondary },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: space[2],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    name: { ...type('title'), color: q.text },
    meta: { ...type('meta'), color: q.secondary },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space[2],
    },
  });
