import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import type { PracticeLog, PracticeStats, TodayItem } from '@/lib/types';
import { useAuthStore } from '@/stores/authStore';

/** Native counterpart to apps/web/src/hooks/usePractice.ts, without
 * reordering yet. `date` is the behavioral date from useDay - queries wait
 * until it's known. */
export function usePractice(date: string | undefined) {
  const session = useAuthStore((s) => s.session);
  const client = useQueryClient();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const stats = useQuery({
    queryKey: ['practice', 'stats', session?.user.id, date, timezone],
    queryFn: ({ signal }) =>
      apiClient.get<PracticeStats[]>(
        `/practice/stats?date=${date}&timezone=${encodeURIComponent(timezone)}`,
        { signal },
      ),
    enabled: !!session && !!date,
  });
  const today = useTodayQueue(date);

  const invalidate = () => client.invalidateQueries({ queryKey: ['practice'] });

  const complete = useMutation({
    mutationFn: (body: { exerciseIds: string[]; requestId: string }) =>
      apiClient.post<PracticeLog[]>('/practice/logs', body),
    retry: 2,
    onSuccess: invalidate,
  });
  const undo = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/practice/logs/${id}`),
    onSuccess: invalidate,
  });
  const refreshAssignments = () =>
    Promise.all([
      invalidate(),
      client.invalidateQueries({
        queryKey: ['plan', 'list', session?.user.id],
      }),
    ]);
  const add = useMutation({
    mutationFn: (exerciseIds: string[]) =>
      apiClient.post('/practice/today', { exerciseIds, date }),
    onSuccess: refreshAssignments,
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/practice/today/${id}`),
    onSuccess: refreshAssignments,
  });

  return { stats, today, complete, undo, add, remove };
}

export function useTodayQueue(date: string | undefined) {
  const owner = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['practice', 'today', owner, date],
    queryFn: ({ signal }) =>
      apiClient.get<TodayItem[]>(`/practice/today?date=${date}`, { signal }),
    enabled: !!owner && !!date,
  });
}
