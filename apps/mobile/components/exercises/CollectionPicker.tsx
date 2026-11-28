import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/**
 * Choose which collections an exercise belongs to: search, tick, or create
 * one by typing a name that doesn't exist yet. A native sheet, so it never
 * stacks on another sheet's content. The caller decides what "create"
 * means (saved now, or kept as a draft until Save).
 */
export function CollectionPicker({
  visible,
  title,
  options,
  selected,
  onToggle,
  onCreate,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { id: string; name: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  onCreate?: (name: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible && (
        <Picker
          title={title}
          options={options}
          selected={selected}
          onToggle={onToggle}
          onCreate={onCreate}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function Picker({
  title,
  options,
  selected,
  onToggle,
  onCreate,
  onClose,
}: Omit<Parameters<typeof CollectionPicker>[0], 'visible'>) {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const [query, setQuery] = useState('');
  const trimmed = query.trim();
  const matches = options.filter((o) =>
    o.name.toLowerCase().includes(trimmed.toLowerCase()),
  );
  const exact = options.some(
    (o) => o.name.toLowerCase() === trimmed.toLowerCase(),
  );

  return (
    <View style={[styles.sheet, { paddingHorizontal: gutter }]}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <QuietButton label="Done" variant="text" onPress={onClose} />
      </View>
      <TextInput
        style={styles.search}
        value={query}
        onChangeText={setQuery}
        placeholder="Search or create a collection"
        placeholderTextColor={q.muted}
        autoFocus
        returnKeyType="done"
        accessibilityLabel="Search collections"
      />
      <FlatList
        data={matches}
        keyExtractor={(o) => o.id}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.divider} />}
        ListHeaderComponent={
          onCreate && trimmed && !exact ? (
            <Pressable
              onPress={() => {
                haptics.tick();
                onCreate(trimmed);
                setQuery('');
              }}
              accessibilityRole="button"
              style={styles.row}
            >
              <SymbolView
                name={{
                  ios: 'plus.circle',
                  android: 'add_circle',
                  web: 'add_circle',
                }}
                size={20}
                tintColor={q.strongAccent}
              />
              <Text style={[styles.name, { color: q.strongAccent }]}>
                Create “{trimmed}”
              </Text>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          !trimmed ? (
            <Text style={styles.empty}>
              No collections yet. Type a name to create one.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => {
          const on = selected.includes(item.id);
          return (
            <Pressable
              onPress={() => {
                haptics.tick();
                onToggle(item.id);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={styles.row}
            >
              <Text style={styles.name} numberOfLines={2}>
                {item.name}
              </Text>
              {on && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                  size={16}
                  weight="semibold"
                  tintColor={q.strongAccent}
                />
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.elevated, paddingTop: space[4] },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: space[3],
    },
    title: { ...type('section'), color: q.text, flex: 1 },
    search: {
      minHeight: 44,
      borderRadius: radius.field,
      paddingHorizontal: space[3],
      backgroundColor: q.surface,
      ...type('body'),
      color: q.text,
      marginBottom: space[2],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
      minHeight: layout.hitTarget + space[2],
    },
    name: { ...type('body'), color: q.text, flex: 1 },
    divider: { height: stroke.divider, backgroundColor: q.divider },
    empty: { ...type('body'), color: q.secondary, paddingVertical: space[4] },
  });
