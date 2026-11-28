import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import { parseAnalyticsResponse } from '@/lib/analyticsResponse';
import { useAuthStore } from '@/stores/authStore';
import type {
  AnalyticsDays,
  AnalyticsResponse,
} from '../../web/src/lib/analyticsTable';
import { useDay } from './useDay';

/** Native counterpart to apps/web/src/hooks/useAnalytics.ts. Everything is
 * computed by the API for a rolling window ending on the current day; the
 * app never downloads raw history. */
export function useAnalytics(days: AnalyticsDays, includeArchived: boolean) {
  const session = useAuthStore((s) => s.session);
  const { day } = useDay();
  const date = day.data?.behavioralDate;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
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
    queryFn: async ({ signal }) =>
      parseAnalyticsResponse(
        await apiClient.get<unknown>(
          `/practice/analytics?days=${days}&date=${date}&timezone=${encodeURIComponent(timezone)}&includeArchived=${includeArchived}`,
          { signal },
        ),
      ),
    enabled: !!session && !!date,
    placeholderData: (previous) => previous,
  });
}
