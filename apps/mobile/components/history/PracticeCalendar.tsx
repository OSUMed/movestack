import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useQuiet } from '@/hooks/useQuiet';
import { useExercises } from '@/hooks/useExercises';
import { useAuthStore } from '@/stores/authStore';
import { apiClient } from '@/lib/apiClient';
import {
  localToday,
  mondayOf,
  shiftDate,
  dateLabel,
  type HistoryLog,
} from '@/lib/practiceHistory';
import { QuietButton } from '@/components/quiet/Button';
import { type } from '@/theme/quietJoy';

export function PracticeCalendar() {
  const { q, gutter } = useQuiet();
  const refresh = usePullRefresh('practice', 'exercises');
  const today = localToday();
  const currentStart = shiftDate(mondayOf(today), -14);
  const [start, setStart] = useState(currentStart);
  const [selected, setSelected] = useState(today);
  const user = useAuthStore((s) => s.session?.user.id);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const library = useExercises(undefined, 'all');
  const queries = useQueries({
    queries: Array.from({ length: 3 }, (_, i) => {
      const week = shiftDate(start, i * 7);
      return {
        queryKey: ['practice', 'week', user, week, timezone],
        enabled: !!user,
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          apiClient.get<HistoryLog[]>(
            `/practice/week?date=${week}&timezone=${encodeURIComponent(timezone)}`,
            { signal },
          ),
      };
    }),
  });
  const logs = queries.flatMap((query) => query.data ?? []);
  function move(delta: number) {
    const next = shiftDate(start, delta * 21);
    setStart(next);
    const offset = Math.round(
      (new Date(selected + 'T12:00:00Z').getTime() -
        new Date(start + 'T12:00:00Z').getTime()) /
        86400000,
    );
    const nextSelected = shiftDate(next, Math.max(0, Math.min(20, offset)));
    setSelected(nextSelected > today ? today : nextSelected);
  }
  return (
    <ScrollView
      refreshControl={
        <RefreshControl {...refresh} tintColor={q.strongAccent} />
      }
      contentContainerStyle={{
        paddingHorizontal: gutter,
        paddingTop: 12,
        paddingBottom: 24,
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <QuietButton
          label="‹"
          accessibilityLabel="Previous three weeks"
          variant="text"
          onPress={() => move(-1)}
        />
        <Text style={[type('label'), { color: q.text }]}>
          {dateLabel(start, { month: 'short', day: 'numeric' })} –{' '}
          {dateLabel(shiftDate(start, 20))}
        </Text>
        <QuietButton
          label="›"
          accessibilityLabel="Next three weeks"
          variant="text"
          disabled={start >= currentStart}
          onPress={() => move(1)}
        />
      </View>
      <QuietButton
        label="Back to today"
        variant="text"
        onPress={() => {
          setStart(currentStart);
          setSelected(today);
        }}
      />
      <View style={{ flexDirection: 'row' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text
            key={i}
            style={[
              type('meta'),
              { flex: 1, textAlign: 'center', color: q.secondary },
            ]}
          >
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: 3 }, (_, row) => (
        <View key={row} style={{ flexDirection: 'row' }}>
          {Array.from({ length: 7 }, (_, col) => {
            const date = shiftDate(start, row * 7 + col);
            const practiced = logs.some((l) => l.date === date);
            return (
              <Pressable
                key={date}
                onPress={() => setSelected(date)}
                accessibilityRole="button"
                accessibilityLabel={`${dateLabel(date)}${practiced ? ', practiced' : ''}`}
                accessibilityState={{ selected: selected === date }}
                style={{
                  flex: 1,
                  minHeight: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 8,
                  backgroundColor:
                    selected === date ? q.accentSoft : q.background,
                  borderWidth: date === today || selected === date ? 2 : 0,
                  borderColor: selected === date ? q.strongAccent : q.secondary,
                }}
              >
                <Text
                  style={[
                    type('body'),
                    {
                      color: date <= today ? q.text : q.muted,
                    },
                  ]}
                >
                  {Number(date.slice(8))}
                </Text>
                <Text style={{ color: q.strongAccent, fontSize: 10 }}>
                  {practiced ? '●' : ' '}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text style={[type('section'), { color: q.text }]}>
        {dateLabel(selected)}
      </Text>
      {queries.some((q) => q.isPending) ? (
        <Text style={{ color: q.secondary }}>Loading practice…</Text>
      ) : queries.some((q) => q.isError) ? (
        <QuietButton
          label="Retry calendar"
          variant="text"
          onPress={() => {
            for (const query of queries) void query.refetch();
          }}
        />
      ) : logs.filter((l) => l.date === selected).length === 0 ? (
        <Text style={[type('body'), { color: q.secondary }]}>
          No recorded practice.
        </Text>
      ) : (
        logs
          .filter((l) => l.date === selected)
          .map((log) => (
            <Text
              key={log.id}
              style={[
                type('body'),
                {
                  color: q.text,
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: q.divider,
                },
              ]}
            >
              {library.data?.find((e) => e.id === log.exerciseId)?.name ??
                'Exercise'}
            </Text>
          ))
      )}
    </ScrollView>
  );
}
