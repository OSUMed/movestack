import { Stack } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PracticeDayStrip } from '@/components/history/PracticeDayStrip';
import { HistoryActivity } from '@/components/history/HistoryActivity';
import { WeekHeader } from '@/components/history/WeekHeader';
import { QuietButton } from '@/components/quiet/Button';
import { PillRow } from '@/components/quiet/PillRow';
import { useCollections } from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { usePracticeHistory } from '@/hooks/usePracticeHistory';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useQuiet } from '@/hooks/useQuiet';
import { gridGutter, localToday, mondayOf } from '@/lib/practiceHistory';
import type { Exercise } from '@/lib/types';
import { layout, radius, type } from '@/theme/quietJoy';

type Row =
  | { kind: 'week'; id: string }
  | { kind: 'exercise'; id: string; exercise: Exercise };
export default function PastPracticeScreen() {
  const { q, width, gutter } = useQuiet();
  const refresh = usePullRefresh('practice', 'exercises', 'collections');
  const insets = useSafeAreaInsets();
  const [week, setWeek] = useState(() => mondayOf(localToday()));
  const [search, setSearch] = useState('');
  const [collection, setCollection] = useState('all');
  const [sleeping, setSleeping] = useState(false);
  const [stuck, setStuck] = useState(false);
  const preambleHeight = useRef(0);
  const exercises = useExercises(undefined, 'all');
  const collections = useCollections();
  const history = usePracticeHistory(week);
  const padding = gridGutter(Math.min(width, layout.maxContentWidth), gutter);
  const rows = useMemo<Row[]>(
    () => [
      { kind: 'week', id: 'week' },
      ...(exercises.data ?? [])
        .filter(
          (e) =>
            (sleeping || !e.archivedAt) &&
            e.name
              .toLocaleLowerCase()
              .includes(search.trim().toLocaleLowerCase()) &&
            (collection === 'all' ||
              e.collectionExercises?.some(
                (c) => c.collection.id === collection,
              )),
        )
        .map((exercise) => ({
          kind: 'exercise' as const,
          id: exercise.id,
          exercise,
        })),
    ],
    [exercises.data, sleeping, search, collection],
  );
  return (
    <View style={{ flex: 1, backgroundColor: q.background }}>
      <Stack.Screen
        options={{
          title: '',
          headerBackButtonDisplayMode: 'minimal',
          headerStyle: { backgroundColor: q.background },
          headerTintColor: q.text,
          headerShadowVisible: false,
        }}
      />
      <FlatList<Row>
        refreshControl={
          <RefreshControl {...refresh} tintColor={q.strongAccent} />
        }
        style={styles.list}
        data={rows}
        keyExtractor={(row) => row.id}
        stickyHeaderIndices={[1]}
        extraData={[week, history.logs, history.states, stuck]}
        contentContainerStyle={{
          paddingHorizontal: padding,
          paddingBottom: insets.bottom + 80,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={16}
        onScroll={(event) => {
          const next =
            event.nativeEvent.contentOffset.y > preambleHeight.current;
          if (next !== stuck) setStuck(next);
        }}
        ListHeaderComponent={
          <View
            onLayout={(e) => {
              preambleHeight.current = e.nativeEvent.layout.height;
            }}
            style={[styles.preamble, { borderBottomColor: q.divider }]}
          >
            <Text
              style={[type('page'), { color: q.text }]}
              accessibilityRole="header"
            >
              Past practice
            </Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Find an exercise"
              accessibilityLabel="Find an exercise"
              placeholderTextColor={q.muted}
              autoCorrect={false}
              clearButtonMode="while-editing"
              style={[
                styles.search,
                type('body'),
                { color: q.text, backgroundColor: q.surface },
              ]}
            />
            <PillRow
              options={[
                { value: 'all', label: 'All' },
                ...(collections.data ?? []).map((c) => ({
                  value: c.id,
                  label: c.name,
                })),
              ]}
              value={collection}
              onChange={setCollection}
              accessibilityLabel="Filter by collection"
            />
            {collections.isError && (
              <QuietButton
                label="Retry collections"
                variant="text"
                onPress={() => void collections.refetch()}
              />
            )}
            <View style={styles.sleeping}>
              <Text style={[type('meta'), { color: q.secondary }]}>
                Include sleeping exercises
              </Text>
              <Switch
                value={sleeping}
                onValueChange={setSleeping}
                accessibilityLabel="Include sleeping exercises"
                trackColor={{ true: q.strongAccent }}
              />
            </View>
          </View>
        }
        renderItem={({ item }) =>
          item.kind === 'week' ? (
            <View style={{ backgroundColor: q.background }}>
              <WeekHeader
                week={week}
                onChange={setWeek}
                divider={stuck}
                saving={history.saving}
              />
              {history.query.isError && (
                <QuietButton
                  label="History unavailable · Retry"
                  variant="text"
                  onPress={() => void history.query.refetch()}
                />
              )}
            </View>
          ) : (
            <View style={[styles.exercise, { borderBottomColor: q.divider }]}>
              <Text style={[type('title'), { color: q.text }]}>
                {item.exercise.name}
              </Text>
              <PracticeDayStrip
                exerciseId={item.id}
                name={item.exercise.name}
                week={week}
                history={history}
              />
            </View>
          )
        }
        ListFooterComponent={
          <View style={{ paddingVertical: 16, gap: 12 }}>
            {(exercises.isError || history.query.isError) && (
              <>
                <Text style={[type('body'), { color: q.danger }]}>
                  Could not load practice history. Dates are disabled until it
                  loads.
                </Text>
                <QuietButton
                  label="Retry"
                  variant="text"
                  onPress={() => {
                    void exercises.refetch();
                    void history.query.refetch();
                  }}
                />
              </>
            )}
            {!exercises.isPending &&
              !exercises.isError &&
              rows.length === 1 && (
                <Text style={[type('body'), { color: q.secondary }]}>
                  No exercises match these filters.
                </Text>
              )}
          </View>
        }
      />
      {(exercises.isFetching || history.query.isFetching || history.saving) && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: gutter,
            bottom: insets.bottom + 16,
          }}
        >
          <HistoryActivity saving={history.saving} />
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  list: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  preamble: {
    paddingTop: 16,
    paddingBottom: 16,
    gap: 16,
    borderBottomWidth: 1,
  },
  search: { minHeight: 48, borderRadius: radius.field, paddingHorizontal: 12 },
  sleeping: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
  },
  exercise: {
    paddingTop: 20,
    paddingBottom: 24,
    gap: 12,
    borderBottomWidth: 1,
  },
});
