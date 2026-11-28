import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiClient, ApiError } from '@/lib/apiClient';
import {
  applyPending,
  cellKey,
  localToday,
  shiftDate,
  type HistoryEdit,
  type HistoryLog,
} from '@/lib/practiceHistory';
import { haptics } from '@/lib/haptics';
import { uuidv4 } from '@/lib/uuid';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

// Synchronous, shared across the detail and list surfaces: a second tap in
// the same frame cannot start a duplicate request before React rerenders.
const locks = new Set<string>();
export function usePracticeHistory(week: string) {
  const user = useAuthStore((s) => s.session?.user.id);
  const client = useQueryClient();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const prefix = ['practice', 'week', user];
  const mutationKey = ['practice-history-edit', user];
  const query = useQuery({
    queryKey: [...prefix, week, timezone],
    queryFn: ({ signal }) =>
      apiClient.get<HistoryLog[]>(
        `/practice/week?date=${week}&timezone=${encodeURIComponent(timezone)}`,
        { signal },
      ),
    enabled: !!user,
  });
  const edits = useMutationState({
    filters: { mutationKey },
    select: (m) => ({
      edit: m.state.variables as HistoryEdit,
      status: m.state.status,
    }),
  });
  const pending = edits
    .filter((e) => e.status === 'pending')
    .map((e) => e.edit);
  const mutation = useMutation({
    mutationKey,
    mutationFn: async (edit: HistoryEdit) => {
      if (edit.removeId) {
        await apiClient.delete(`/practice/logs/${edit.removeId}`);
        return null;
      }
      const result = await apiClient.post<{ log: HistoryLog | null }>(
        '/practice/historical',
        {
          exerciseId: edit.exerciseId,
          date: edit.date,
          timezone,
          requestId: edit.requestId,
        },
      );
      return result.log;
    },
    retry: (count, error) =>
      count < 2 &&
      (!(error instanceof ApiError) || !error.status || error.status >= 500),
    onMutate: () => client.cancelQueries({ queryKey: prefix }),
    onSuccess: async (log, edit) => {
      await client.cancelQueries({ queryKey: prefix });
      for (const [key, rows] of client.getQueriesData<HistoryLog[]>({
        queryKey: prefix,
      })) {
        const start = key[3] as string;
        if (!rows || edit.date < start || edit.date > shiftDate(start, 6))
          continue;
        client.setQueryData(
          key,
          edit.removeId
            ? rows.filter((r) => r.id !== edit.removeId)
            : log
              ? [...rows.filter((r) => r.id !== log.id), log]
              : rows,
        );
      }
      if (log)
        toast('Practice recorded', () =>
          save({
            exerciseId: log.exerciseId,
            date: log.date,
            removeId: log.id,
            requestId: uuidv4(),
          }),
        );
    },
    onError: () => {
      haptics.error();
      toast('Could not save this change. Tap the marked date to retry.');
    },
    onSettled: (_data, _error, edit) => {
      locks.delete(`${user}:${cellKey(edit.exerciseId, edit.date)}`);
      void client.invalidateQueries({ queryKey: ['practice'] });
      void client.invalidateQueries({ queryKey: ['analytics'] });
    },
  });
  async function save(edit: HistoryEdit) {
    const key = `${user}:${cellKey(edit.exerciseId, edit.date)}`;
    if (!user || edit.date > localToday() || locks.has(key)) return;
    locks.add(key);
    haptics.engage();
    try {
      await mutation.mutateAsync(edit);
    } catch {
      /* toast + per-cell error */
    }
  }
  const states = new Map<string, string>();
  for (const e of edits)
    if (e.edit) states.set(cellKey(e.edit.exerciseId, e.edit.date), e.status);
  return {
    query,
    saving: pending.length > 0,
    logs: applyPending(query.data ?? [], pending).filter(
      (l) => l.date >= week && l.date <= shiftDate(week, 6),
    ),
    states,
    add: (exerciseId: string, date: string) =>
      save({ exerciseId, date, requestId: uuidv4() }),
    remove: (log: HistoryLog) =>
      save({
        exerciseId: log.exerciseId,
        date: log.date,
        removeId: log.id,
        requestId: uuidv4(),
      }),
  };
}
export type PracticeHistory = ReturnType<typeof usePracticeHistory>;
