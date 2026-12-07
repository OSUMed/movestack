import {
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError, apiClient } from '@/services/apiClient';
import {
  applyPending,
  cellKey,
  localToday,
  shiftDate,
  type HistoryEdit,
  type HistoryLog,
} from '@/lib/practiceHistory';
import { useAuthStore } from '@/stores/authStore';

// A second click on the same square cannot start a duplicate request before
// React rerenders.
const locks = new Set<string>();

/**
 * One week of practice logs, with add/remove for past days (Past practice).
 * Same contract as the mobile app: each change carries a request ID, so a
 * retry can never log twice.
 */
export function usePracticeHistory(week: string) {
  const user = useAuthStore((s) => s.session?.user.id);
  const client = useQueryClient();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const prefix = ['practice', 'week', user];
  const mutationKey = ['practice-history-edit', user];

  const query = useQuery({
    queryKey: [...prefix, week, timezone],
    queryFn: () =>
      apiClient.get<HistoryLog[]>(
        `/practice/week?date=${week}&timezone=${encodeURIComponent(timezone)}`,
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
        toast('Practice recorded', {
          action: {
            label: 'Undo',
            onClick: () =>
              void save({
                exerciseId: log.exerciseId,
                date: log.date,
                removeId: log.id,
                requestId: crypto.randomUUID(),
              }),
          },
        });
    },
    onError: () =>
      toast.error('Could not save this change. Click the date to retry.'),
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
    try {
      await mutation.mutateAsync(edit);
    } catch {
      /* toast above */
    }
  }

  return {
    query,
    saving: pending.length > 0,
    logs: applyPending(query.data ?? [], pending).filter(
      (l) => l.date >= week && l.date <= shiftDate(week, 6),
    ),
    add: (exerciseId: string, date: string) =>
      save({ exerciseId, date, requestId: crypto.randomUUID() }),
    remove: (log: HistoryLog) =>
      save({
        exerciseId: log.exerciseId,
        date: log.date,
        removeId: log.id,
        requestId: crypto.randomUUID(),
      }),
  };
}
