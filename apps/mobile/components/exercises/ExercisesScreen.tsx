import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BulkEditView } from './BulkEditView';
import { CollectionsView } from './CollectionsView';
import { LibraryView } from './LibraryView';
import { QuietButton } from '@/components/quiet/Button';
import { MenuButton } from '@/components/quiet/MenuButton';
import { Segmented } from '@/components/quiet/Segmented';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useLibraryStore, type ExercisesSegment } from '@/stores/libraryStore';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

const SEGMENTS: { value: ExercisesSegment; label: string }[] = [
  { value: 'library', label: 'Library' },
  { value: 'edit', label: 'Edit' },
  { value: 'collections', label: 'Collections' },
];

const TITLES: Record<ExercisesSegment, string> = {
  library: 'Exercises',
  edit: 'Edit exercises',
  collections: 'Collections',
};

/**
 * The Exercises screen: the heading and Add, then Library · Edit ·
 * Collections, all three kept mounted so each keeps its scroll position and
 * working state. When opened from its own tab shortcut (Edit Exercises or
 * Collections) it is pinned to that one view, without the switch.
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
  const chosen = useLibraryStore((s) => s.segment);
  const segment = pinned ?? chosen;
  const set = useLibraryStore((s) => s.set);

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
              style={{
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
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
              accessibilityLabel="Add exercise"
              onPress={() => router.push('/quick-add')}
            />
          </View>
        </View>
        {!pinned && (
          <Segmented
            options={SEGMENTS}
            value={segment}
            onChange={(value) => set({ segment: value })}
          />
        )}
      </View>
      {(!pinned || pinned === 'library') && (
        <View style={[styles.body, segment !== 'library' && styles.hidden]}>
          <LibraryView />
        </View>
      )}
      {(!pinned || pinned === 'edit') && (
        <View style={[styles.body, segment !== 'edit' && styles.hidden]}>
          <BulkEditView />
        </View>
      )}
      {(!pinned || pinned === 'collections') && (
        <View style={[styles.body, segment !== 'collections' && styles.hidden]}>
          <CollectionsView />
        </View>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    top: { gap: space[4] },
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
    body: { flex: 1 },
    hidden: { display: 'none' },
  });
