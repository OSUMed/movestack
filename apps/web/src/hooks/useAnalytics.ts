import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import { localDate } from './usePractice';

export type AnalyticsPace = 'good' | 'behind' | 'no_target';
export type AnalyticsDays = 7 | 14 | 28;

export interface AnalyticsExercise {
  exerciseId: string;
  name: string;
  priority: number;
  frequency: string;
  sleeping: boolean;
  expected: number;
  current: number;
  previous: number;
  delta: number;
  pace: AnalyticsPace;
  goalFulfillment: number | null;
  previousGoalFulfillment: number | null;
  insufficientHistory: boolean;
}

export interface AnalyticsCollection {
  id: string;
  name: string;
  exerciseCount: number;
  score: number | null;
  previousScore: number | null;
  deltaPp: number | null;
}

export interface AnalyticsResponse {
  days: AnalyticsDays;
  exercises: AnalyticsExercise[];
  collections: AnalyticsCollection[];
}

/** Practice analytics for a rolling `days`-length window, computed entirely
 * server-side (see apps/api practice.service.ts#analytics) - this hook never
 * fetches raw log history. Sleeping exercises are excluded unless
 * `includeArchived` is set, for the explicit historical-inspection view. */
export function useAnalytics(days: AnalyticsDays, includeArchived = false) {
  const session = useAuthStore((s) => s.session);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = localDate();
  return useQuery<AnalyticsResponse>({
    queryKey: [
      'practice',
      'analytics',
      session?.user.id,
      days,
      date,
      timezone,
      includeArchived,
    ],
    queryFn: () =>
      apiClient.get<AnalyticsResponse>(
        `/practice/analytics?days=${days}&date=${date}&timezone=${encodeURIComponent(timezone)}&includeArchived=${includeArchived}`,
      ),
    enabled: !!session,
  });
}
