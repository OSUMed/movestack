import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { Exercise } from '@/lib/types';
export interface PracticeLog {
  id: string;
  exerciseId: string;
  performedAt: string;
}
export type Frequency =
  | 'daily'
  | 'every_other_day'
  | 'three_per_week'
  | 'two_per_week'
  | 'weekly'
  | 'as_needed';
export type PracticeStatus =
  'on_track' | 'needs_attention' | 'no_target' | 'not_started';

export interface PracticeStats {
  exerciseId: string;
  priority: number;
  targetPerWeek: number;
  /** The exercise's own setting, or a fallback derived from targetPerWeek - see the backend's scheduling.util.ts. */
  frequency: Frequency;
  trackingStartedDate: string | null;
  lastCompletedDate: string | null;
  count14: number;
  count28: number;
  /** Distinct practice DAYS, not raw completion count - what adherence is measured against. */
  days14: number;
  days28: number;
  weekCount: number;
  dueToday: boolean;
  /** null when there's no target to measure (as_needed, or tracking not started yet). */
  expected14: number | null;
  expected28: number | null;
  status14: PracticeStatus;
  status28: PracticeStatus;
  latest: string | null;
  todayLogs: Pick<PracticeLog, 'id' | 'performedAt'>[];
}

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  daily: 'Daily',
  every_other_day: 'Every other day',
  three_per_week: '3x/week',
  two_per_week: '2x/week',
  weekly: 'Once/week',
  as_needed: 'As needed',
};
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
  // No automatic confetti here - the big celebration is reserved for the
  // Today page crossing 100% (see TodayProgress's onCelebrate), triggered
  // deliberately rather than on every ordinary completion.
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
