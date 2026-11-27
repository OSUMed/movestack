import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ExerciseCard } from '@/components/exercises/ExerciseCard';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useExercises } from '@/hooks/useExercises';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

export default function ExercisesScreen() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const { data, isPending, isError, failureCount, refetch, isRefetching } =
    useExercises(debouncedSearch || undefined);

  return (
    <View style={styles.screen}>
      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Search exercises"
        placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />

      {isPending ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.message}>
            {failureCount === 0
              ? 'Loading exercises...'
              : 'API is waking up. The free tier can take up to a minute.'}
          </Text>
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <Text style={styles.message}>Could not load exercises.</Text>
          <Pressable onPress={() => void refetch()}>
            <Text style={styles.retry}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(exercise) => exercise.id}
          renderItem={({ item }) => <ExerciseCard exercise={item} />}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <Text style={[styles.message, styles.empty]}>
              {debouncedSearch
                ? `No exercises match "${debouncedSearch}".`
                : 'No exercises yet. Add some on the web app.'}
            </Text>
          }
        />
      )}
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    search: {
      margin: 16,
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
    list: { padding: 16, paddingTop: 8 },
    separator: { height: 10 },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 32,
    },
    message: { fontSize: 15, color: c.mutedForeground, textAlign: 'center' },
    empty: { marginTop: 48 },
    retry: { fontSize: 16, fontWeight: '600', color: c.foreground },
  });
