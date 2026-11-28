import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuietButton } from '@/components/quiet/Button';
import { PillRow } from '@/components/quiet/PillRow';
import { useExercises } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import { collectionsIn } from '@/lib/library';
import type { Exercise } from '@/lib/types';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

export interface Suggestion {
  exercise: Exercise;
  reasons: string[];
}

/**
 * Choose exercises from the library: search, filter by collection, tick
 * several, then add them together. Exercises already present are shown as
 * such and can't be picked twice. Optional suggestions appear first, with
 * their reasons - recommendations only; nothing is added until you choose.
 */
export function ExercisePickerSheet(props: {
  visible: boolean;
  title: string;
  /** Already there: shown with a check, not selectable. */
  presentIds: string[];
  onSelectionChange?: (ids: string[]) => void;
  suggestions?: Suggestion[];
  addLabel: (count: number) => string;
  saving: boolean;
  onAdd: (ids: string[]) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={props.onClose}
    >
      {props.visible && <Picker {...props} />}
    </Modal>
  );
}

function Picker({
  title,
  presentIds,
  suggestions = [],
  addLabel,
  saving,
  onAdd,
  onClose,
  onSelectionChange,
}: Parameters<typeof ExercisePickerSheet>[0]) {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const insets = useSafeAreaInsets();
  const { data, isPending } = useExercises();
  const [search, setSearch] = useState('');
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(
    onSelectionChange ? presentIds : [],
  );

  const collections = useMemo(() => collectionsIn(data), [data]);
  const query = search.trim().toLowerCase();
  const matches = (e: Exercise) =>
    (!query || e.name.toLowerCase().includes(query)) &&
    (!collectionId ||
      e.collectionExercises?.some((c) => c.collection.id === collectionId));
  const suggested = suggestions.filter(
    (s) => !presentIds.includes(s.exercise.id) && matches(s.exercise),
  );
  const suggestedIds = new Set(suggested.map((s) => s.exercise.id));
  const rest = (data ?? [])
    .filter((e) => matches(e) && !suggestedIds.has(e.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const reasonsFor = new Map(suggested.map((s) => [s.exercise.id, s.reasons]));

  const sections = [
    ...(suggested.length
      ? [
          {
            key: 'suggested',
            title: 'Suggested',
            data: suggested.map((s) => s.exercise),
          },
        ]
      : []),
    { key: 'all', title: suggested.length ? 'All exercises' : '', data: rest },
  ];

  function toggle(id: string) {
    haptics.tick();
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <View style={[styles.sheet, { paddingHorizontal: gutter }]}>
      <View style={styles.head}>
        <QuietButton label="Cancel" variant="text" onPress={onClose} />
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.spacer} />
      </View>
      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Search exercises"
        placeholderTextColor={q.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Search exercises"
      />
      {collections.length > 0 && (
        <View style={styles.pills}>
          <PillRow
            options={[
              { value: '__all__', label: 'All' },
              ...collections.map((c) => ({ value: c.id, label: c.name })),
            ]}
            value={collectionId ?? '__all__'}
            onChange={(v) => setCollectionId(v === '__all__' ? null : v)}
          />
        </View>
      )}
      {isPending ? (
        <ActivityIndicator color={q.strongAccent} style={styles.loading} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(e) => e.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: 96 }}
          ItemSeparatorComponent={() => <View style={styles.divider} />}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <Text style={styles.section}>{section.title}</Text>
            ) : null
          }
          ListEmptyComponent={
            <Text style={styles.muted}>Nothing matches.</Text>
          }
          renderItem={({ item }) => {
            const present = !onSelectionChange && presentIds.includes(item.id);
            const on = selected.includes(item.id);
            const reasons = reasonsFor.get(item.id);
            return (
              <Pressable
                onPress={() => !present && toggle(item.id)}
                disabled={present}
                accessibilityRole="checkbox"
                accessibilityState={{
                  checked: on || present,
                  disabled: present,
                }}
                style={styles.row}
              >
                <View style={styles.text}>
                  <Text
                    style={[styles.name, present && styles.present]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                  {present ? (
                    <Text style={styles.meta}>Already added</Text>
                  ) : reasons?.length ? (
                    <Text style={styles.meta}>{reasons.join(' · ')}</Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.check,
                    (on || present) && {
                      backgroundColor: present ? q.divider : q.strongAccent,
                      borderColor: present ? q.divider : q.strongAccent,
                    },
                  ]}
                >
                  {(on || present) && (
                    <SymbolView
                      name={{
                        ios: 'checkmark',
                        android: 'check',
                        web: 'check',
                      }}
                      size={12}
                      weight="semibold"
                      tintColor={present ? q.text : q.onAccent}
                    />
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      )}
      <View
        style={[
          styles.footer,
          {
            paddingHorizontal: gutter,
            paddingBottom: Math.max(insets.bottom, space[3]),
          },
        ]}
      >
        <QuietButton
          label={
            saving
              ? 'Saving...'
              : onSelectionChange
                ? 'Update Today'
                : addLabel(selected.length)
          }
          disabled={saving || (!onSelectionChange && selected.length === 0)}
          onPress={() => (onSelectionChange ?? onAdd)(selected)}
        />
      </View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.elevated, paddingTop: space[3] },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: space[3],
    },
    title: { ...type('title'), color: q.text, flex: 1, textAlign: 'center' },
    spacer: { width: 60 },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
    },
    pills: { marginTop: space[3] },
    loading: { marginTop: space[8] },
    section: {
      ...type('label'),
      color: q.secondary,
      marginTop: space[5],
      marginBottom: space[1],
    },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight - 8,
      paddingVertical: space[2],
    },
    text: { flex: 1, gap: 2 },
    name: { ...type('title'), color: q.text },
    present: { color: q.secondary },
    meta: { ...type('meta'), color: q.secondary },
    check: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: stroke.control,
      borderColor: q.secondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    muted: { ...type('body'), color: q.secondary, paddingVertical: space[6] },
    footer: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingTop: space[3],
      backgroundColor: q.elevated,
      borderTopWidth: stroke.divider,
      borderTopColor: q.divider,
    },
  });
