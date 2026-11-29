import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CollectionPicker } from '@/components/exercises/CollectionPicker';
import { QuietButton } from '@/components/quiet/Button';
import { Field, SelectField } from '@/components/quiet/Field';
import { Stepper } from '@/components/quiet/Stepper';
import { useCollections, useCreateCollection } from '@/hooks/useCollections';
import { useQuickAddExercise } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { ContextMenuHost } from '@/components/quiet/ContextMenu';
import { pickOne } from '@/lib/actions';
import { haptics } from '@/lib/haptics';
import { CADENCE_OPTIONS, cadenceToInput, type Cadence } from '@/lib/library';
import { DIFFICULTIES, csv, isVideoUrl } from '@/lib/exerciseOptions';
import type { ExerciseMetadata } from '@/lib/types';
import { toast } from '@/stores/toastStore';
import { radius, space, type, type QuietPalette } from '@/theme/quietJoy';

/**
 * Quick Add: capture an exercise in seconds. Name, how often, collections;
 * everything else waits under More details. "Add another" keeps the cadence,
 * collections and priority and puts the cursor back in the name, for
 * writing down a whole class's worth of movements. Saving reuses the web's
 * resumable sequence, so a retry never creates a duplicate.
 */
export default function QuickAddScreen() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const save = useQuickAddExercise();
  const collections = useCollections();
  const createCollection = useCreateCollection();

  const [name, setName] = useState('');
  const [cadence, setCadence] = useState<Cadence>('none');
  const [customTarget, setCustomTarget] = useState(3);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [details, setDetails] = useState(false);
  const [cue, setCue] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<string>('');
  const [equipment, setEquipment] = useState('');
  const [muscles, setMuscles] = useState('');
  const [video, setVideo] = useState('');
  const [priority, setPriority] = useState(3);
  const [error, setError] = useState<string | null>(null);

  const options = (collections.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
  }));
  const nameOf = (id: string) => options.find((o) => o.id === id)?.name ?? '';
  const cadenceLabel =
    CADENCE_OPTIONS.find((o) => o.value === cadence)?.label ??
    'No weekly target';
  const videoOk = isVideoUrl(video);
  const canSave = name.trim().length > 0 && videoOk && !save.isPending;

  async function submit(another: boolean) {
    if (!canSave) return;
    setError(null);
    try {
      const exercise = await save.mutateAsync({
        input: {
          name: name.trim(),
          notes: cue.trim() || null,
          description: description.trim() || null,
          priority,
          ...cadenceToInput(cadence, customTarget),
          metadata: {
            difficulty: difficulty || undefined,
            equipment: csv(equipment),
            muscle_groups: csv(muscles),
          } as ExerciseMetadata,
        },
        collectionIds,
        videoUrl: video.trim(),
      });
      haptics.snap();
      if (another) {
        toast(`Added ${exercise.name}`);
        // Keep cadence, collections and priority for the next one.
        setName('');
        setCue('');
        setDescription('');
        setVideo('');
        requestAnimationFrame(() => nameRef.current?.focus());
      } else {
        toast(`Added ${exercise.name}`);
        router.back();
      }
    } catch {
      // Everything typed stays; the next attempt resumes where this stopped.
      setError('Could not save. Check your connection and try again.');
    }
  }

  async function create(newName: string) {
    try {
      const created = await createCollection.mutateAsync({ name: newName });
      setCollectionIds((ids) => [...ids, created.id]);
    } catch {
      toast('Could not create that collection');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.head, { paddingHorizontal: gutter }]}>
        <QuietButton
          label="Cancel"
          variant="text"
          onPress={() => router.back()}
        />
        <Text style={styles.title}>New exercise</Text>
        <View style={styles.headSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.body, { paddingHorizontal: gutter }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.lede}>Capture it now. Refine it anytime.</Text>
        <Field
          ref={nameRef}
          label="Name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          placeholder="What would you like to practice?"
          autoFocus
          maxLength={200}
          returnKeyType="done"
          onSubmitEditing={() => void submit(false)}
        />
        <SelectField
          label="Times per week"
          value={
            cadence === 'custom' ? `${customTarget} per week` : cadenceLabel
          }
          onPress={(e) =>
            pickOne(
              e.currentTarget,
              'Times per week',
              CADENCE_OPTIONS,
              cadence,
              setCadence,
            )
          }
        />
        {cadence === 'custom' && (
          <View style={styles.inline}>
            <Text style={styles.label}>Weekly target</Text>
            <Stepper
              label="Weekly target"
              value={customTarget}
              min={0}
              max={7}
              onChange={setCustomTarget}
            />
          </View>
        )}

        <View style={styles.group}>
          <Text style={styles.label}>Collections</Text>
          <View style={styles.chips}>
            {collectionIds.map((id) => (
              <Pressable
                key={id}
                onPress={() =>
                  setCollectionIds((ids) => ids.filter((x) => x !== id))
                }
                accessibilityRole="button"
                accessibilityLabel={`Remove ${nameOf(id)}`}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{nameOf(id)}</Text>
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
        </View>

        <Pressable
          onPress={() => {
            if (!reduced) {
              LayoutAnimation.configureNext(
                LayoutAnimation.create(240, 'easeInEaseOut', 'opacity'),
              );
            }
            setDetails((d) => !d);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded: details }}
          style={styles.more}
        >
          <SymbolView
            name={{
              ios: 'chevron.right',
              android: 'chevron_right',
              web: 'chevron_right',
            }}
            size={13}
            weight="semibold"
            tintColor={q.secondary}
            style={{ transform: [{ rotate: details ? '90deg' : '0deg' }] }}
          />
          <Text style={styles.moreText}>More details</Text>
        </Pressable>

        {details && (
          <View style={styles.details}>
            <Field
              label="Coaching cues"
              value={cue}
              onChangeText={setCue}
              multiline
              placeholder="What to feel or remember"
            />
            <Field
              label="Description"
              value={description}
              onChangeText={setDescription}
              multiline
            />
            <SelectField
              label="Difficulty"
              value={
                DIFFICULTIES.find((d) => d.value === difficulty)?.label ??
                'Not set'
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
              label="Video URL"
              value={video}
              onChangeText={setVideo}
              placeholder="https://youtube.com/watch?v=..."
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              hint={
                videoOk ? undefined : 'Enter a full link starting with https://'
              }
            />
            <View style={styles.inline}>
              <Text style={styles.label}>Priority</Text>
              <Stepper
                label="Priority"
                value={priority}
                min={1}
                max={5}
                onChange={setPriority}
              />
            </View>
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            paddingHorizontal: gutter,
            paddingBottom: Math.max(insets.bottom, space[3]),
          },
        ]}
      >
        {error && <Text style={styles.error}>{error}</Text>}
        <View style={styles.actions}>
          <View style={styles.action}>
            <QuietButton
              label="Add another"
              variant="secondary"
              disabled={!canSave}
              onPress={() => void submit(true)}
            />
          </View>
          <View style={styles.action}>
            <QuietButton
              label={save.isPending ? 'Saving...' : 'Add exercise'}
              disabled={!canSave}
              onPress={() => void submit(false)}
            />
          </View>
        </View>
      </View>

      <CollectionPicker
        visible={picking}
        title="Collections"
        options={options}
        selected={collectionIds}
        onToggle={(id) =>
          setCollectionIds((ids) =>
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
          )
        }
        onCreate={(n) => void create(n)}
        onClose={() => setPicking(false)}
      />
      {/* Pickers can't use the root Modal over this native modal screen. */}
      <ContextMenuHost inline />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.elevated },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: space[3],
    },
    headSpacer: { width: 60 },
    title: { ...type('title'), color: q.text },
    body: { gap: space[5], paddingTop: space[3], paddingBottom: space[8] },
    lede: { ...type('body'), color: q.secondary },
    label: { ...type('label'), color: q.text },
    inline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    group: { gap: space[2] },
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
    more: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
      minHeight: 44,
    },
    moreText: { ...type('label'), color: q.secondary },
    details: { gap: space[5] },
    footer: {
      paddingTop: space[3],
      gap: space[2],
      backgroundColor: q.elevated,
      borderTopWidth: 1,
      borderTopColor: q.divider,
    },
    error: { ...type('body'), color: q.danger },
    actions: { flexDirection: 'row', columnGap: space[3] },
    action: { flex: 1 },
  });
