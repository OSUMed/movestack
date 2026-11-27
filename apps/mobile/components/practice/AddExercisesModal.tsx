import { useState } from 'react';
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
import { SymbolView } from 'expo-symbols';
import { Button } from '@/components/ui/Button';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useExercises } from '@/hooks/useExercises';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

interface AddExercisesModalProps {
  visible: boolean;
  /** Exercises already on Today - hidden from the picker. */
  excludeIds: string[];
  saving: boolean;
  onClose: () => void;
  onAdd: (exerciseIds: string[]) => void;
}

/** "Add Exercises" sheet: search the library and tick what to schedule for
 * today. Mounted only while open, so selection and search start fresh. */
export function AddExercisesModal(props: AddExercisesModalProps) {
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
  excludeIds,
  saving,
  onClose,
  onAdd,
}: AddExercisesModalProps) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const { data, isPending, isError, refetch } = useExercises(
    debouncedSearch || undefined,
  );
  const available = (data ?? []).filter((e) => !excludeIds.includes(e.id));

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Button label="Cancel" variant="ghost" onPress={onClose} />
        <Text style={styles.title}>Add exercises</Text>
        <Button
          label={selected.length > 0 ? `Add ${selected.length}` : 'Add'}
          disabled={selected.length === 0 || saving}
          onPress={() => onAdd(selected)}
        />
      </View>
      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Search exercises"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
      {isPending ? (
        <ActivityIndicator style={styles.status} color={colors.primary} />
      ) : isError ? (
        <Pressable onPress={() => void refetch()} style={styles.status}>
          <Text style={styles.message}>Could not load exercises. Retry</Text>
        </Pressable>
      ) : (
        <FlatList
          data={available}
          keyExtractor={(exercise) => exercise.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={[styles.message, styles.status]}>
              {debouncedSearch
                ? `No exercises match "${debouncedSearch}".`
                : 'Everything is already on Today.'}
            </Text>
          }
          renderItem={({ item }) => {
            const checked = selected.includes(item.id);
            return (
              <Pressable
                onPress={() => toggle(item.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                style={styles.row}
              >
                <View style={[styles.box, checked && styles.boxChecked]}>
                  {checked && (
                    <SymbolView
                      name={{
                        ios: 'checkmark',
                        android: 'check',
                        web: 'check',
                      }}
                      size={12}
                      weight="bold"
                      tintColor={colors.primaryForeground}
                    />
                  )}
                </View>
                <Text style={styles.name}>{item.name}</Text>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 12,
    },
    title: { fontSize: 17, fontWeight: '700', color: c.foreground },
    search: {
      marginHorizontal: 16,
      marginBottom: 8,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.input,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: c.foreground,
    },
    list: { paddingHorizontal: 16, paddingBottom: 32 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    box: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: c.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxChecked: { backgroundColor: c.primary, borderColor: c.primary },
    name: { flex: 1, fontSize: 16, color: c.foreground },
    status: { marginTop: 32, textAlign: 'center' },
    message: { fontSize: 15, color: c.mutedForeground },
  });
