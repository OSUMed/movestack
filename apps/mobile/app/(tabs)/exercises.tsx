import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BulkEditView } from '@/components/exercises/BulkEditView';
import { CollectionsView } from '@/components/exercises/CollectionsView';
import { LibraryView } from '@/components/exercises/LibraryView';
import { QuietButton } from '@/components/quiet/Button';
import { Segmented } from '@/components/quiet/Segmented';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { useLibraryStore, type ExercisesSegment } from '@/stores/libraryStore';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

const SEGMENTS: { value: ExercisesSegment; label: string }[] = [
  { value: 'library', label: 'Library' },
  { value: 'edit', label: 'Edit' },
  { value: 'collections', label: 'Collections' },
];

/**
 * The Exercises tab: the heading and Add, then Library · Edit · Collections.
 * All three stay mounted, so switching between them keeps each one's scroll
 * position and working state.
 */
export default function ExercisesScreen() {
  const styles = useQuietStyles(makeStyles);
  const { gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segment = useLibraryStore((s) => s.segment);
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
            Exercises
          </Text>
          <QuietButton
            label="Add"
            variant="secondary"
            accessibilityLabel="Add exercise"
            onPress={() => router.push('/quick-add')}
          />
        </View>
        <Segmented
          options={SEGMENTS}
          value={segment}
          onChange={(value) => set({ segment: value })}
        />
      </View>
      <View style={[styles.body, segment !== 'library' && styles.hidden]}>
        <LibraryView />
      </View>
      <View style={[styles.body, segment !== 'edit' && styles.hidden]}>
        <BulkEditView />
      </View>
      <View style={[styles.body, segment !== 'collections' && styles.hidden]}>
        <CollectionsView />
      </View>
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
    title: { ...type('page'), color: q.text },
    body: { flex: 1 },
    hidden: { display: 'none' },
  });
