import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CollectionPicker } from '@/components/exercises/CollectionPicker';
import { QuietButton } from '@/components/quiet/Button';
import { Field, SelectField } from '@/components/quiet/Field';
import { Stepper } from '@/components/quiet/Stepper';
import { useCollections } from '@/hooks/useCollections';
import {
  useAddExerciseMedia,
  useBulkUpdateExercises,
  useExercise,
  useExercises,
  useUpdateExercise,
} from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { ContextMenuHost } from '@/components/quiet/ContextMenu';
import { confirmDestructive, pickOne } from '@/lib/actions';
import { DIFFICULTIES, csv, isVideoUrl } from '@/lib/exerciseOptions';
import { haptics } from '@/lib/haptics';
import { ATTRIBUTE_HINTS, sameIdSet } from '@/lib/library';
import type { Exercise } from '@/lib/types';
import { uuidv4 } from '@/lib/uuid';
import { toast } from '@/stores/toastStore';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

/** Edit one exercise. Mounts the form only once the exercise has loaded,
 * so every field starts from its saved value. */
export default function ExerciseEditScreen() {
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const { data: exercise } = useExercise(id);
  const library = useExercises(undefined, 'all');
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  if (!exercise || !library.data) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={q.strongAccent} />
      </View>
    );
  }
  const memberships =
    library.data
      .find((e) => e.id === id)
      ?.collectionExercises?.map((c) => c.collection.id) ?? [];
  return (
    <>
      <EditForm
        exercise={exercise}
        savedCollections={memberships}
        openCollections={focus === 'collections'}
      />
      {/* Pickers can't use the root Modal over this native modal screen. */}
      <ContextMenuHost inline />
    </>
  );
}

/**
 * Every field the web form has, grouped: what it is, how often, the
 * details. Collections are managed here too, saved with the same atomic
 * bulk update the Edit segment uses. Unsaved changes are protected: swipe
 * to dismiss is off while there are any, and Cancel asks first.
 */
function EditForm({
  exercise,
  savedCollections,
  openCollections,
}: {
  exercise: Exercise;
  savedCollections: string[];
  openCollections: boolean;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const update = useUpdateExercise(exercise.id);
  const bulk = useBulkUpdateExercises();
  const addMedia = useAddExerciseMedia(exercise.id);
  const collections = useCollections();

  const [name, setName] = useState(exercise.name);
  const [notes, setNotes] = useState(exercise.notes ?? '');
  const [description, setDescription] = useState(exercise.description ?? '');
  const [difficulty, setDifficulty] = useState<string>(
    exercise.metadata.difficulty ?? '',
  );
  const [equipment, setEquipment] = useState(
    exercise.metadata.equipment?.join(', ') ?? '',
  );
  const [muscles, setMuscles] = useState(
    exercise.metadata.muscle_groups?.join(', ') ?? '',
  );
  const [video, setVideo] = useState('');
  const [priority, setPriority] = useState(exercise.priority);
  const [target, setTarget] = useState(exercise.targetPerWeek);
  const [collectionIds, setCollectionIds] = useState(savedCollections);
  const [newCollections, setNewCollections] = useState<
    { tempId: string; name: string }[]
  >([]);
  const [picking, setPicking] = useState(openCollections);
  const [error, setError] = useState<string | null>(null);

  const fieldsDirty =
    name !== exercise.name ||
    notes !== (exercise.notes ?? '') ||
    description !== (exercise.description ?? '') ||
    difficulty !== (exercise.metadata.difficulty ?? '') ||
    equipment !== (exercise.metadata.equipment?.join(', ') ?? '') ||
    muscles !== (exercise.metadata.muscle_groups?.join(', ') ?? '') ||
    priority !== exercise.priority ||
    target !== exercise.targetPerWeek;
  const collectionsDirty = !sameIdSet(collectionIds, savedCollections);
  const dirty = fieldsDirty || collectionsDirty || video.trim() !== '';
  const saving = update.isPending || bulk.isPending || addMedia.isPending;
  const valid = name.trim().length > 0 && isVideoUrl(video);

  const options = [
    ...(collections.data ?? []).map((c) => ({ id: c.id, name: c.name })),
    ...newCollections.map((c) => ({ id: c.tempId, name: c.name })),
  ];
  const nameOf = (cid: string) => options.find((o) => o.id === cid)?.name ?? '';

  function cancel() {
    if (!dirty) return router.back();
    confirmDestructive(
      'Discard changes?',
      'Your edits to this exercise will be lost.',
      'Discard',
      () => router.back(),
    );
  }

  async function save() {
    if (!valid || saving) return;
    setError(null);
    try {
      if (fieldsDirty) {
        await update.mutateAsync({
          name: name.trim(),
          notes: notes.trim() || null,
          description: description.trim() || null,
          priority,
          targetPerWeek: target,
          metadata: {
            ...exercise.metadata,
            difficulty: (difficulty ||
              undefined) as Exercise['metadata']['difficulty'],
            equipment: csv(equipment),
            muscle_groups: csv(muscles),
          },
        });
      }
      if (collectionsDirty) {
        const referenced = new Set(collectionIds);
        await bulk.mutateAsync({
          newCollections: newCollections.filter((c) =>
            referenced.has(c.tempId),
          ),
          updates: [{ id: exercise.id, collectionIds }],
        });
      }
      if (video.trim()) await addMedia.mutateAsync(video.trim());
      haptics.snap();
      toast('Exercise updated');
      router.back();
    } catch {
      setError('Could not save. Your changes are still here; try again.');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ gestureEnabled: !dirty }} />
      <View style={[styles.head, { paddingHorizontal: gutter }]}>
        <QuietButton label="Cancel" variant="text" onPress={cancel} />
        <Text style={styles.title}>Edit exercise</Text>
        <QuietButton
          label={saving ? 'Saving...' : 'Save'}
          variant="text"
          disabled={!dirty || !valid || saving}
          onPress={() => void save()}
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          {
            paddingHorizontal: gutter,
            paddingBottom: insets.bottom + space[8],
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {error && <Text style={styles.error}>{error}</Text>}

        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          maxLength={200}
        />
        <Field
          label="Coaching cues"
          value={notes}
          onChangeText={setNotes}
          multiline
        />
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <Text style={styles.section}>Goals</Text>
        <View style={styles.inline}>
          <View style={styles.attribute}>
            <Text style={styles.label}>Weekly target</Text>
            <Text style={styles.hint}>
              {target > 0
                ? ATTRIBUTE_HINTS.weeklyTarget
                : 'No weekly goal of its own.'}
            </Text>
          </View>
          <Stepper
            label="Weekly target"
            value={target}
            min={0}
            max={7}
            onChange={setTarget}
          />
        </View>
        <View style={styles.inline}>
          <View style={styles.attribute}>
            <Text style={styles.label}>Priority</Text>
            <Text style={styles.hint}>{ATTRIBUTE_HINTS.priority}</Text>
          </View>
          <Stepper
            label="Priority"
            value={priority}
            min={0}
            max={5}
            onChange={setPriority}
          />
        </View>

        <Text style={styles.section}>Collections</Text>
        <View style={styles.chips}>
          {collectionIds.map((cid) => (
            <Pressable
              key={cid}
              onPress={() =>
                setCollectionIds((ids) => ids.filter((x) => x !== cid))
              }
              accessibilityRole="button"
              accessibilityLabel={`Remove from ${nameOf(cid)}`}
              style={styles.chip}
            >
              <Text style={styles.chipText}>{nameOf(cid)}</Text>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={10}
                weight="semibold"
                tintColor={q.text}
              />
            </Pressable>
          ))}
          <QuietButton
            label={collectionIds.length ? 'Change' : 'Add to a collection'}
            variant="text"
            onPress={() => setPicking(true)}
          />
        </View>

        <Text style={styles.section}>Details</Text>
        <SelectField
          label="Difficulty"
          value={
            DIFFICULTIES.find((d) => d.value === difficulty)?.label ?? 'Not set'
          }
          onPress={(e) =>
            pickOne(
              e.currentTarget,
              'Difficulty',
              DIFFICULTIES,
              difficulty,
              setDifficulty,
            )
          }
        />
        <Field
          label="Equipment"
          value={equipment}
          onChangeText={setEquipment}
          placeholder="dumbbell, bench"
          autoCapitalize="none"
        />
        <Field
          label="Muscle groups"
          value={muscles}
          onChangeText={setMuscles}
          placeholder="quads, glutes"
          autoCapitalize="none"
        />
        <Field
          label="Add a video"
          value={video}
          onChangeText={setVideo}
          placeholder="https://youtube.com/watch?v=..."
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          hint={
            isVideoUrl(video)
              ? undefined
              : 'Enter a full link starting with https://'
          }
        />
      </ScrollView>

      <CollectionPicker
        visible={picking}
        title={exercise.name}
        options={options}
        selected={collectionIds}
        onToggle={(cid) =>
          setCollectionIds((ids) =>
            ids.includes(cid) ? ids.filter((x) => x !== cid) : [...ids, cid],
          )
        }
        onCreate={(n) => {
          const tempId = `temp-${uuidv4()}`;
          setNewCollections((list) => [...list, { tempId, name: n }]);
          setCollectionIds((ids) => [...ids, tempId]);
        }}
        onClose={() => setPicking(false)}
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.elevated },
    center: { alignItems: 'center', justifyContent: 'center' },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: space[3],
    },
    title: { ...type('title'), color: q.text },
    body: { gap: space[5], paddingTop: space[3] },
    section: { ...type('milestone'), color: q.text, marginTop: space[3] },
    label: { ...type('label'), color: q.text },
    attribute: { flex: 1, gap: 2, paddingRight: space[3] },
    hint: { ...type('meta'), color: q.secondary },
    inline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space[2],
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: 36,
      paddingHorizontal: space[3],
      borderRadius: radius.pill,
      backgroundColor: q.accentSoft,
    },
    chipText: { ...type('label'), fontSize: 14, color: q.text },
    error: { ...type('body'), color: q.danger },
  });
