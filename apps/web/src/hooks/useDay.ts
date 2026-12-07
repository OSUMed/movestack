import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiClient } from '@/services/apiClient';
import type { DayState } from '@/lib/day';
import { useAuthStore } from '@/stores/authStore';

const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
// setTimeout overflows above ~24.8 days.
const MAX_TIMER_MS = 2_147_483_647;

/**
 * The current behavioral day from GET /day: the server decides which day it
 * is (reset hour, timezone, extensions). Same contract as the mobile app's
 * useDay; every lifecycle mutation returns the full DayState.
 */
export function useDay() {
  const session = useAuthStore((s) => s.session);
  const client = useQueryClient();
  const queryKey = ['day', session?.user.id];

  const day = useQuery({
    queryKey,
    queryFn: () =>
      apiClient.get<DayState>(
        `/day?timezone=${encodeURIComponent(deviceTimezone())}`,
      ),
    enabled: !!session,
  });

  // Roll over to the next day while the page stays open.
  const resetsAt = day.data?.resetsAt;
  useEffect(() => {
    if (!resetsAt) return;
    const ms = Date.parse(resetsAt) - Date.now() + 1_000;
    const timer = setTimeout(
      () => void client.invalidateQueries({ queryKey: ['day'] }),
      Math.min(Math.max(ms, 0), MAX_TIMER_MS),
    );
    return () => clearTimeout(timer);
  }, [resetsAt, client]);

  const onSuccess = (state: DayState) => {
    client.setQueryData(queryKey, state);
    void client.invalidateQueries({ queryKey: ['practice'] });
  };
  // A rejected transition (e.g. the day already reset on another device)
  // means our copy is stale: refetch rather than guess.
  const onError = () => void client.invalidateQueries({ queryKey: ['day'] });

  const start = useMutation({
    mutationFn: () =>
      apiClient.post<DayState>('/day/start', { timezone: deviceTimezone() }),
    onSuccess,
    onError,
  });
  const end = useMutation({
    mutationFn: (behavioralDate: string) =>
      apiClient.post<DayState>('/day/end', {
        timezone: deviceTimezone(),
        behavioralDate,
      }),
    onSuccess,
    onError,
  });
  const reopen = useMutation({
    mutationFn: (behavioralDate: string) =>
      apiClient.post<DayState>('/day/reopen', {
        timezone: deviceTimezone(),
        behavioralDate,
      }),
    onSuccess,
    onError,
  });
  const setResetHour = useMutation({
    mutationFn: (dayResetHour: number) =>
      apiClient.patch<DayState>('/day/settings', {
        dayResetHour,
        timezone: deviceTimezone(),
      }),
    onSuccess,
    onError,
  });

  return { day, start, end, reopen, setResetHour };
}
