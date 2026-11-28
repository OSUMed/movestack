import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { Segmented } from '@/components/quiet/Segmented';
import { useCollections } from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { dateLabel } from '@/lib/practiceHistory';
import type { PlanTargetType } from '@/lib/types';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/**
 * Schedule one exercise or collection onto a day: search, tap, done - no
 * multi-select, since scheduling is an immediate action, not a batch add.
 * Workouts aren't offered yet; mobile has no Workouts feature to point at.
 */
export function PlanAddSheet({
  visible,
  date,
  onClose,
  onSchedule,
}: {
  visible: boolean;
  date: string | null;
  onClose: () => void;
  onSchedule: (type: PlanTargetType, id: string, name: string) => void;
}) {
  return (
    <Modal
      visible={visible && !!date}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible && date && (
        <Form date={date} onClose={onClose} onSchedule={onSchedule} />
      )}
    </Modal>
  );
}

function Form({
  date,
  onClose,
  onSchedule,
}: {
  date: string;
  onClose: () => void;
  onSchedule: (type: PlanTargetType, id: string, name: string) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<PlanTargetType>('exercise');
  const [search, setSearch] = useState('');
  const exercises = useExercises(undefined, 'all');
  const collections = useCollections();

  const query = search.trim().toLowerCase();
  const rows = useMemo(() => {
    if (kind === 'collection') {
      return (collections.data ?? [])
        .filter((c) => c.name.toLowerCase().includes(query))
        .map((c) => ({ id: c.id, name: c.name, sub: c.description ?? null }));
    }
    return (exercises.data ?? [])
      .filter((e) => !e.archivedAt && e.name.toLowerCase().includes(query))
      .map((e) => ({ id: e.id, name: e.name, sub: null }));
  }, [kind, query, exercises.data, collections.data]);

  const loading =
    kind === 'exercise' ? exercises.isPending : collections.isPending;

  return (
    <View style={[styles.sheet, { paddingTop: insets.top }]}>
      <View style={[styles.head, { paddingHorizontal: gutter }]}>
        <QuietButton label="Cancel" variant="text" onPress={onClose} />
        <Text style={styles.title} numberOfLines={1}>
          {dateLabel(date, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })}
        </Text>
        <View style={{ width: 60 }} />
      </View>
      <View style={[styles.body, { paddingHorizontal: gutter }]}>
        <Segmented
          options={[
            { value: 'exercise', label: 'Exercises' },
            { value: 'collection', label: 'Collections' },
          ]}
          value={kind}
          onChange={(v) => setKind(v as PlanTargetType)}
        />
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder={
            kind === 'exercise' ? 'Search exercises' : 'Search collections'
          }
          placeholderTextColor={q.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>
      {loading ? (
        <ActivityIndicator color={q.strongAccent} style={styles.loading} />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingBottom: space[6],
          }}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          ListEmptyComponent={
            <Text style={styles.empty}>Nothing matches.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onSchedule(kind, item.id, item.name)}
              accessibilityRole="button"
              accessibilityLabel={`Schedule ${item.name}`}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: q.surface },
              ]}
            >
              <View style={styles.rowText}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                {item.sub ? (
                  <Text style={styles.sub} numberOfLines={1}>
                    {item.sub}
                  </Text>
                ) : null}
              </View>
              <SymbolView
                name={{
                  ios: 'plus.circle',
                  android: 'add_circle',
                  web: 'add_circle',
                }}
                size={22}
                tintColor={q.strongAccent}
              />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.elevated },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: space[2],
    },
    title: { ...type('title'), color: q.text, flex: 1, textAlign: 'center' },
    body: { gap: space[3], paddingBottom: space[3] },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
    },
    loading: { marginTop: space[8] },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: layout.rowMinHeight,
      columnGap: space[3],
    },
    rowText: { flex: 1, gap: layout.rowGap },
    name: { ...type('title'), color: q.text },
    sub: { ...type('meta'), color: q.secondary },
    empty: { ...type('body'), color: q.secondary, paddingVertical: space[6] },
  });
