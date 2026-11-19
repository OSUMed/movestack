import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { Exercise } from '@/lib/types';
export interface PracticeLog {
  id: string;
  exerciseId: string;
  performedAt: string;
}
export interface PracticeStats {
  exerciseId: string;
  count14: number;
  count28: number;
  weekCount: number;
  latest: string | null;
  todayLogs: Pick<PracticeLog, 'id' | 'performedAt'>[];
}
export interface TodayItem {
  id: string;
  exerciseId: string;
  position: number;
  exercise: Exercise;
}
export function localDate(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function usePractice(date = localDate()) {
  const session = useAuthStore((s) => s.session);
  const client = useQueryClient();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const stats = useQuery({
    queryKey: ['practice', 'stats', session?.user.id, date, timezone],
    queryFn: () =>
      apiClient.get<PracticeStats[]>(
        `/practice/stats?date=${date}&timezone=${encodeURIComponent(timezone)}`,
      ),
    enabled: !!session,
  });
  const today = useQuery({
    queryKey: ['practice', 'today', session?.user.id, date],
    queryFn: () => apiClient.get<TodayItem[]>(`/practice/today?date=${date}`),
    enabled: !!session,
  });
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
  const add = useMutation({
    mutationFn: (exerciseIds: string[]) =>
      apiClient.post('/practice/today', { exerciseIds, date }),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/practice/today/${id}`),
    onSuccess: invalidate,
  });
  const reorder = useMutation({
    mutationFn: (exerciseIds: string[]) =>
      apiClient.patch('/practice/today', { exerciseIds, date }),
    onSuccess: invalidate,
    onError: invalidate,
  });
  return { stats, today, complete, undo, add, remove, reorder };
}
export function usePracticeHistory(id: string) {
  const session = useAuthStore((s) => s.session);
  return useQuery({
    queryKey: ['practice', 'history', session?.user.id, id],
    queryFn: () => apiClient.get<PracticeLog[]>(`/practice/history/${id}`),
    enabled: !!session && !!id,
  });
}
