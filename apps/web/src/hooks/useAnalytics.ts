import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import { localDate } from './usePractice';

import type { AnalyticsDays, AnalyticsResponse } from '@/lib/analyticsTable';
export type {
  AnalyticsCollection,
  AnalyticsDays,
  AnalyticsExercise,
  AnalyticsPace,
  AnalyticsResponse,
} from '@/lib/analyticsTable';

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
