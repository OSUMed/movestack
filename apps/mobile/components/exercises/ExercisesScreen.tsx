import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BulkEditView } from './BulkEditView';
import { CollectionEditView } from './CollectionEditView';
import { CollectionFormSheet } from './CollectionFormSheet';
import { CollectionsView } from './CollectionsView';
import { LibraryView } from './LibraryView';
import { QuietButton } from '@/components/quiet/Button';
import { openAnchoredMenu } from '@/components/quiet/ContextMenu';
import { MenuButton } from '@/components/quiet/MenuButton';
import { PillRow } from '@/components/quiet/PillRow';
import { Segmented } from '@/components/quiet/Segmented';
import { useCreateCollection } from '@/hooks/useCollections';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  useLibraryStore,
  type ExercisesEntity,
  type ExercisesMode,
  type ExercisesSegment,
} from '@/stores/libraryStore';
import { toast } from '@/stores/toastStore';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

const MODES: { value: ExercisesMode; label: string }[] = [
  { value: 'library', label: 'Library' },
  { value: 'edit', label: 'Edit' },
];
const ENTITIES: { value: ExercisesEntity; label: string }[] = [
  { value: 'exercises', label: 'Exercises' },
  { value: 'collections', label: 'Collections' },
];

const TITLES: Record<ExercisesSegment, string> = {
  library: 'Exercises',
  edit: 'Edit exercises',
  collections: 'Collections',
};

/**
 * The Exercises screen: the heading and Add, then Library · Edit with
 * Exercises · Collections inside each - Library to browse, Edit to set
 * targets, priorities and Sleep. All four views stay mounted so each keeps
 * its scroll position and working state. Add is a menu: a new exercise or a
 * new collection, from anywhere. When opened from a tab shortcut (Edit
 * Exercises or Collections) it is pinned to that one view, without switches.
 */
export function ExercisesScreen({ pinned }: { pinned?: ExercisesSegment }) {
  return (
    <QuietSurface context="functional">
      <ExercisesScreenBody pinned={pinned} />
    </QuietSurface>
  );
}

function ExercisesScreenBody({ pinned }: { pinned?: ExercisesSegment }) {
  const styles = useQuietStyles(makeStyles);
  const { gutter, q } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const s = useLibraryStore();
  const create = useCreateCollection();
  const mode: ExercisesMode = pinned
    ? pinned === 'edit'
      ? 'edit'
      : 'library'
    : s.segment;
  const entity: ExercisesEntity = pinned
    ? pinned === 'collections'
      ? 'collections'
      : 'exercises'
    : s.entity;
  const view = `${mode}:${entity}`;
  const show = (v: string) => !pinned || view === v;

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.top,
          { paddingTop: insets.top + space[3], paddingHorizontal: gutter },
        ]}
      >
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">
            {TITLES[pinned ?? 'library']}
          </Text>
          <View style={styles.actions}>
            <Pressable
              onPress={() => router.push('/past-practice')}
              accessibilityRole="button"
              accessibilityLabel="Past practice"
              style={styles.icon}
            >
              <SymbolView
                name={{
                  ios: 'clock.arrow.circlepath',
                  android: 'history',
                  web: 'history',
                }}
                size={22}
                tintColor={q.secondary}
              />
            </Pressable>
            <MenuButton />
            <QuietButton
              label="Add"
              variant="secondary"
              accessibilityLabel="Add exercise or collection"
              onPress={(e) =>
                void openAnchoredMenu(e.currentTarget, 'Add', [
                  [
                    {
                      label: 'Add exercise',
                      icon: {
                        ios: 'plus',
                        android: 'add',
                        web: 'add',
                      } satisfies SymbolViewProps['name'],
                      onPress: () => router.push('/quick-add'),
                    },
                    {
                      label: 'Add collection',
                      icon: {
                        ios: 'square.stack',
                        android: 'library_add',
                        web: 'library_add',
                      } satisfies SymbolViewProps['name'],
                      onPress: () => s.set({ creatingCollection: true }),
                    },
                  ],
                ])
              }
            />
          </View>
        </View>
        {!pinned && (
          <View style={styles.switches}>
            <Segmented
              options={MODES}
              value={mode}
              onChange={(value) => s.set({ segment: value })}
            />
            <PillRow
              options={ENTITIES}
              value={entity}
              onChange={(value) => s.set({ entity: value })}
              accessibilityLabel="Exercises or collections"
            />
          </View>
        )}
      </View>
      {show('library:exercises') && (
        <View
          style={[styles.body, view !== 'library:exercises' && styles.hidden]}
        >
          <LibraryView />
        </View>
      )}
      {show('library:collections') && (
        <View
          style={[styles.body, view !== 'library:collections' && styles.hidden]}
        >
          <CollectionsView />
        </View>
      )}
      {show('edit:exercises') && (
        <View style={[styles.body, view !== 'edit:exercises' && styles.hidden]}>
          <BulkEditView />
        </View>
      )}
      {show('edit:collections') && (
        <View
          style={[styles.body, view !== 'edit:collections' && styles.hidden]}
        >
          <CollectionEditView />
        </View>
      )}
      <CollectionFormSheet
        visible={s.creatingCollection}
        saving={create.isPending}
        onClose={() => s.set({ creatingCollection: false })}
        onSave={async (input) => {
          try {
            const created = await create.mutateAsync(input);
            s.set({ creatingCollection: false });
            router.push(`/collections/${created.id}`);
          } catch {
            toast('Could not create that collection');
          }
        }}
      />
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    top: { gap: space[3] },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: { ...type('page'), color: q.text, flexShrink: 1 },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[1],
    },
    icon: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    switches: { gap: space[2] },
    body: { flex: 1 },
    hidden: { display: 'none' },
  });
