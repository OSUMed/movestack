import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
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
import { ExerciseHistory } from '@/components/history/ExerciseHistory';
import { gridGutter } from '@/lib/practiceHistory';
import { useCollections } from '@/hooks/useCollections';
import { useDay } from '@/hooks/useDay';
import {
  useDeleteExercise,
  useExercise,
  useExercises,
  useSleepExercise,
} from '@/hooks/useExercises';
import { useFocusBasket } from '@/hooks/useFocusBasket';
import { usePractice } from '@/hooks/usePractice';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { confirmDestructive } from '@/lib/actions';
import { foundationCollectionIds } from '@/lib/foundations';
import { adherence14, secondaryLine, weeklyTargetLabel } from '@/lib/library';
import { openLink, youtubeThumbnail } from '@/lib/video';
import { toast } from '@/stores/toastStore';
import {
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/**
 * One exercise, arranged for the moment of practice: its name, the coaching
 * cues, the video, then the practice actions, and after those this week's
 * progress and the supporting details. Logging stays on this screen, with
 * Undo, so you can move straight on.
 */
export default function ExerciseDetailScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter, width } = useQuiet();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: exercise, isPending, isError, failureCount } = useExercise(id);
  const library = useExercises(undefined, 'all');
  const { day } = useDay();
  const p = usePractice(day.data?.behavioralDate);
  const actions = usePracticeActions();
  const focus = useFocusBasket();
  const sleep = useSleepExercise();
  const remove = useDeleteExercise();

  const stats = p.stats.data?.find((s) => s.exerciseId === id);
  // The detail endpoint has no memberships; the library list does.
  const collections = useMemo(
    () =>
      library.data
        ?.find((e) => e.id === id)
        ?.collectionExercises?.map((c) => c.collection) ?? [],
    [library.data, id],
  );
  // Foundation membership is read from the collections themselves.
  const allCollections = useCollections();
  const foundationIds = useMemo(
    () => foundationCollectionIds(allCollections.data),
    [allCollections.data],
  );

  if (isPending || isError || !exercise) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title: '' }} />
        {isPending ? (
          <>
            <ActivityIndicator color={q.strongAccent} />
            <Text style={styles.muted}>
              {failureCount === 0
                ? 'Loading...'
                : 'API is waking up. The free tier can take up to a minute.'}
            </Text>
          </>
        ) : (
          <Text style={styles.muted}>Exercise not found.</Text>
        )}
      </View>
    );
  }

  const { metadata } = exercise;
  const tags = [
    metadata.difficulty,
    metadata.movement_pattern,
    ...(metadata.muscle_groups ?? []),
    ...(metadata.equipment ?? []),
  ].filter(Boolean) as string[];
  const onToday = actions.isOnToday(exercise.id);
  const inFocus = focus.has(exercise.id);
  const sleeping = exercise.archivedAt != null;
  const adherence = adherence14(stats);
  const target = exercise.targetPerWeek;

  function del() {
    confirmDestructive(
      `Delete ${exercise!.name}?`,
      'This permanently removes the exercise and its practice history. It cannot be undone.',
      'Delete',
      async () => {
        try {
          await remove.mutateAsync(exercise!.id);
          focus.forget(exercise!.id);
          toast(`Deleted ${exercise!.name}`);
          router.back();
        } catch {
          toast('Could not delete that exercise');
        }
      },
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: gridGutter(width, gutter) },
      ]}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <QuietButton
              label="Edit"
              variant="text"
              onPress={() =>
                router.push({
                  pathname: '/exercise-edit',
                  params: { id: exercise.id },
                })
              }
            />
          ),
        }}
      />

      <View style={styles.gap8}>
        <Text style={styles.title} accessibilityRole="header">
          {exercise.name}
        </Text>
        {tags.length > 0 && (
          <Text style={styles.tags}>
            {tags.map((t) => t.replace(/_/g, ' ')).join(' · ')}
          </Text>
        )}
        <Text style={styles.goal}>
          {[
            exercise.targetPerWeek > 0
              ? `Weekly target ${weeklyTargetLabel(exercise.targetPerWeek)}`
              : 'No weekly target',
            exercise.priority > 0
              ? `Priority ${exercise.priority}`
              : 'Priority 0 · not suggested',
            sleeping ? 'Sleeping' : 'Active',
          ].join(' · ')}
        </Text>
      </View>

      {exercise.notes ? (
        <View style={styles.gap8}>
          <Text style={styles.heading}>Coaching cues</Text>
          <Text style={styles.cues}>{exercise.notes}</Text>
        </View>
      ) : null}

      {exercise.media?.map((item) => {
        const thumbnail = youtubeThumbnail(item.url);
        return (
          <Pressable
            key={item.id}
            onPress={() => openLink(item.url)}
            accessibilityRole="link"
            accessibilityLabel={`Open video: ${item.title ?? item.provider}`}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            {thumbnail ? (
              <View style={styles.video}>
                <Image
                  source={thumbnail}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={150}
                />
                <View
                  style={[styles.play, { backgroundColor: q.strongAccent }]}
                >
                  <SymbolView
                    name={{
                      ios: 'play.fill',
                      android: 'play_arrow',
                      web: 'play_arrow',
                    }}
                    size={18}
                    tintColor={q.onAccent}
                  />
                </View>
              </View>
            ) : null}
            <Text style={styles.link} numberOfLines={1}>
              {item.title ?? item.url}
            </Text>
          </Pressable>
        );
      })}

      <View style={styles.actions}>
        <QuietButton
          label={actions.logging ? 'Logging...' : 'Just did it'}
          disabled={actions.logging}
          onPress={() => void actions.log([exercise.id])}
        />
        <View style={styles.actionRow}>
          <View style={styles.flex}>
            <QuietButton
              label={onToday ? 'On Today' : 'Add to Today'}
              variant="secondary"
              disabled={onToday || actions.adding}
              onPress={() => void actions.addToToday([exercise.id])}
            />
          </View>
          <View style={styles.flex}>
            <QuietButton
              label={inFocus ? 'Remove from Focus' : 'Add to Focus'}
              variant="secondary"
              onPress={() => focus.toggle(exercise.id)}
            />
          </View>
        </View>
      </View>

      <View style={styles.gap8}>
        <Text style={styles.heading}>This week</Text>
        <Text style={styles.body}>
          {target > 0
            ? `${Math.min(stats?.weekCount ?? 0, 99)} of ${target} planned practices`
            : `${stats?.weekCount ?? 0} ${stats?.weekCount === 1 ? 'practice' : 'practices'}, no weekly target`}
        </Text>
        {stats && <Text style={styles.muted}>{secondaryLine(stats)}</Text>}
        {adherence !== null && (
          <View
            style={styles.bar}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="14-day adherence"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round(adherence),
            }}
          >
            <View
              style={[
                styles.barFill,
                { width: `${Math.min(100, adherence)}%` },
              ]}
            />
          </View>
        )}
      </View>

      <ExerciseHistory id={exercise.id} name={exercise.name} />

      {exercise.description ? (
        <View style={styles.gap8}>
          <Text style={styles.heading}>Description</Text>
          <Text style={styles.body}>{exercise.description}</Text>
        </View>
      ) : null}

      {collections.length > 0 && (
        <View style={styles.gap8}>
          <Text style={styles.heading}>Collections</Text>
          <AttributePills
            pills={collections.map((c) => ({
              key: c.id,
              label: c.name,
              emphasized: foundationIds.has(c.id),
            }))}
            onPressPill={(id) => router.push(`/collections/${id}`)}
          />
        </View>
      )}

      {metadata.sourceUrl && (
        <Pressable
          onPress={() => openLink(metadata.sourceUrl!)}
          accessibilityRole="link"
          style={({ pressed }) => [styles.gap8, pressed && styles.pressed]}
        >
          <Text style={styles.heading}>Learn from source</Text>
          {metadata.sourceTitle && (
            <Text style={styles.link}>{metadata.sourceTitle}</Text>
          )}
          {metadata.sourceProvider && (
            <Text style={styles.muted}>{metadata.sourceProvider}</Text>
          )}
          {metadata.sourceCaveat && (
            <Text style={styles.muted}>{metadata.sourceCaveat}</Text>
          )}
        </Pressable>
      )}

      <View style={styles.footer}>
        <QuietButton
          label={sleeping ? 'Wake up' : 'Sleep'}
          variant="text"
          onPress={() => void sleep(exercise, !sleeping)}
        />
        <Pressable
          onPress={del}
          accessibilityRole="button"
          style={styles.delete}
        >
          <Text style={[styles.deleteText, { color: q.danger }]}>
            Delete exercise
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
      padding: space[8],
    },
    content: { paddingTop: space[4], paddingBottom: space[12], gap: space[8] },
    gap8: { gap: space[2] },
    flex: { flex: 1 },
    title: { ...type('page'), color: q.text },
    tags: { ...type('meta'), color: q.secondary, textTransform: 'capitalize' },
    goal: { ...type('meta'), color: q.secondary },
    heading: { ...type('label'), color: q.text },
    cues: { ...type('body'), fontSize: 17, lineHeight: 26, color: q.text },
    body: { ...type('body'), color: q.text },
    muted: { ...type('body'), color: q.secondary },
    link: { ...type('label'), color: q.strongAccent, marginTop: space[2] },
    video: {
      aspectRatio: 16 / 9,
      borderRadius: radius.panel,
      overflow: 'hidden',
      backgroundColor: q.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    play: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.7 },
    actions: { gap: space[3] },
    actionRow: { flexDirection: 'row', columnGap: space[3] },
    bar: {
      height: 8,
      borderRadius: 4,
      backgroundColor: q.accentSoft,
      overflow: 'hidden',
      marginTop: space[1],
    },
    barFill: { height: 8, backgroundColor: q.strongAccent },
    footer: {
      borderTopWidth: stroke.divider,
      borderTopColor: q.divider,
      paddingTop: space[4],
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    delete: { minHeight: 44, justifyContent: 'center' },
    deleteText: { ...type('button') },
  });
