import { Stack, useRouter } from 'expo-router';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CoverageRow } from '@/components/foundations/FoundationCoverage';
import { FoundationWorkoutRow } from '@/components/foundations/FoundationWorkoutRow';
import { AnimatedBar } from '@/components/quiet/AnimatedBar';
import { QuietButton } from '@/components/quiet/Button';
import { useFoundationsOverview } from '@/hooks/useFoundations';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { QuietSurface, useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { neglectedFoundations } from '@/lib/foundations';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

/** Every foundation and how this week's practice is going, most in need
 * first. Each row opens the existing collection drill-down. */
export default function FoundationsScreen() {
  return (
    <QuietSurface context="functional">
      <FoundationsBody />
    </QuietSurface>
  );
}

function FoundationsBody() {
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const router = useRouter();
  const overview = useFoundationsOverview();
  const actions = usePracticeActions();
  const data = overview.data;
  const rows = useMemo(() => {
    if (!data) return [];
    const needing = neglectedFoundations(data.collections, data.today);
    return [...needing, ...data.collections.filter((c) => c.covered)];
  }, [data]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Foundations' }} />
      {!data ? (
        <View style={styles.center}>
          {overview.isError ? (
            <>
              <Text style={styles.muted}>Could not load Foundations.</Text>
              <QuietButton
                label="Retry"
                variant="secondary"
                onPress={() => void overview.refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={q.strongAccent} />
          )}
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(c) => c.key}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingTop: space[3],
            paddingBottom: space[8],
          }}
          refreshControl={
            <RefreshControl
              refreshing={overview.isRefetching}
              onRefresh={() => void overview.refetch()}
              tintColor={q.strongAccent}
            />
          }
          ListHeaderComponent={
            <View style={styles.head}>
              <Text style={styles.value}>
                {data.covered} of {data.total} covered this week
              </Text>
              <AnimatedBar
                percent={data.total ? (data.covered / data.total) * 100 : 0}
              />
              {data.recommendations.length > 0 && (
                <View>
                  <Text style={styles.label}>Suggested workouts</Text>
                  {data.recommendations.map((w) => (
                    <FoundationWorkoutRow
                      key={w.workoutId}
                      workout={w}
                      coverage={data.collections}
                      disabled={actions.adding}
                      onAdd={() => void actions.addToToday(w.exerciseIds)}
                    />
                  ))}
                  <Text style={[styles.label, { marginTop: space[4] }]}>
                    Foundations
                  </Text>
                </View>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <CoverageRow
              c={item}
              today={data.today}
              onPress={() =>
                router.push({
                  pathname: '/analytics/exercises',
                  params: { collectionId: item.collectionId },
                })
              }
            />
          )}
        />
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: q.background },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space[3],
    },
    muted: { ...type('body'), color: q.secondary },
    head: { gap: space[2], paddingVertical: space[4] },
    value: { ...type('title'), color: q.text },
    label: { ...type('label'), color: q.secondary, marginTop: space[4] },
  });
