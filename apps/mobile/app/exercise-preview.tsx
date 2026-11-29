import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { useExercise, useExercises } from '@/hooks/useExercises';
import { usePlanScheduler } from '@/hooks/usePlanScheduler';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { foundationCollectionIds } from '@/lib/foundations';
import { localToday } from '@/lib/practiceHistory';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

/**
 * An exercise, previewed: its collections (Foundation ones softly
 * highlighted), tags and cues. Add it to Today, schedule it, or open the
 * full exercise; close by swiping down or with Close.
 */
export default function ExercisePreviewScreen() {
  return (
    <QuietSurface context="functional">
      <ExercisePreviewBody />
    </QuietSurface>
  );
}

function ExercisePreviewBody() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exercise = useExercise(id);
  const library = useExercises(undefined, 'all');
  const allCollections = useCollections();
  const actions = usePracticeActions();
  const scheduler = usePlanScheduler();
  const [choice, setChoice] = useState<DateChoice | null>(null);

  const foundationIds = useMemo(
    () => foundationCollectionIds(allCollections.data),
    [allCollections.data],
  );
  const pills = (
    library.data?.find((e) => e.id === id)?.collectionExercises ?? []
  ).map(({ collection }) => ({
    key: collection.id,
    label: collection.name,
    emphasized: foundationIds.has(collection.id),
  }));

  const data = exercise.data;
  const metadata = data?.metadata;
  const tags = metadata
    ? [
        metadata.difficulty,
        metadata.movement_pattern,
        ...(metadata.muscle_groups ?? []),
        ...(metadata.equipment ?? []),
      ].filter(Boolean)
    : [];

  async function addToToday() {
    await actions.addToToday([id]);
    router.back();
  }

  function schedule() {
    if (!data) return;
    const target = {
      targetType: 'exercise' as const,
      targetId: data.id,
      label: data.name,
      preview: { exercise: data },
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
            {data?.name ?? ''}
          </Text>
          <QuietButton
            label="Close"
            variant="text"
            onPress={() => router.back()}
          />
        </View>

        {!data ? (
          <View style={styles.center}>
            {exercise.isError ? (
              <>
                <Text style={styles.muted}>Could not load this exercise.</Text>
                <QuietButton
                  label="Retry"
                  variant="secondary"
                  onPress={() => void exercise.refetch()}
                />
              </>
            ) : (
              <ActivityIndicator color={q.strongAccent} />
            )}
          </View>
        ) : (
          <>
            <AttributePills
              pills={pills}
              onPressPill={(id) => router.push(`/collections/${id}`)}
            />
            <View style={styles.actions}>
              <QuietButton
                label="Add to Today"
                variant="primary"
                disabled={actions.adding}
                onPress={() => void addToToday()}
              />
              <QuietButton
                label="Schedule…"
                variant="secondary"
                onPress={schedule}
              />
              <QuietButton
                label="Open exercise"
                variant="text"
                onPress={() => router.push(`/exercises/${id}`)}
              />
            </View>
            {tags.length > 0 && (
              <Text style={styles.tags}>
                {tags.map((t) => String(t).replace(/_/g, ' ')).join(' · ')}
              </Text>
            )}
            {!!data.description && (
              <Text style={styles.body}>{data.description}</Text>
            )}
            {!!data.notes && data.notes !== data.description && (
              <Text style={styles.body}>{data.notes}</Text>
            )}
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
    tags: { ...type('meta'), color: q.secondary, textTransform: 'capitalize' },
    body: { ...type('body'), color: q.text },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space[2],
    },
  });
