import { useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { apiClient } from '@/lib/apiClient';
import { haptics } from '@/lib/haptics';
import { createInflight } from '@/lib/inflight';
import type { TodayItem } from '@/lib/types';
import { uuidv4 } from '@/lib/uuid';
import { toast } from '@/stores/toastStore';
import { useDay } from './useDay';
import { usePractice } from './usePractice';

// Shared by every screen: a row only shows as done after the log is saved
// and stats are refetched, so without this a quick second tap logs twice.
const logging = createInflight();

/**
 * Logging practice and changing Today, from anywhere in the app, each with
 * an acknowledgment whose Undo reverses exactly the persisted change: the
 * specific logs created, or the specific Today entries this action added -
 * never an entry that was there before.
 */
export function usePracticeActions() {
  const { day } = useDay();
  const date = day.data?.behavioralDate;
  const p = usePractice(date);
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['practice'] });

  const todayIds = new Set((p.today.data ?? []).map((i) => i.exerciseId));

  async function log(exerciseIds: string[]) {
    const ids = logging.claim(exerciseIds);
    if (ids.length === 0) return;
    haptics.tick();
    try {
      const logs = await p.complete.mutateAsync({
        exerciseIds: ids,
        requestId: uuidv4(),
      });
      haptics.snap();
      toast(
        logs.length === 1
          ? 'Practice logged'
          : `${logs.length} practices logged`,
        async () => {
          await Promise.all(
            logs.map((l) => apiClient.delete(`/practice/logs/${l.id}`)),
          );
          await refresh();
        },
      );
    } catch {
      Alert.alert('Could not record practice', 'Please try again.');
    } finally {
      // mutateAsync settles after onSuccess has refetched stats, so by now
      // the row shows as done and a later tap means "undo" or "log again".
      logging.release(ids);
    }
  }

  async function addToToday(exerciseIds: string[]) {
    if (!date) {
      Alert.alert('One moment', 'Your day is still loading.');
      return;
    }
    const fresh = [...new Set(exerciseIds)].filter((id) => !todayIds.has(id));
    if (fresh.length === 0) {
      toast('Already on Today');
      return;
    }
    try {
      await p.add.mutateAsync(fresh);
      haptics.tick();
      // The add endpoint returns a count, so read back the entries it made.
      const list = await client.fetchQuery<TodayItem[]>({
        queryKey: ['practice', 'today-check', date, Date.now()],
        queryFn: () => apiClient.get(`/practice/today?date=${date}`),
      });
      const created = list
        .filter((i) => fresh.includes(i.exerciseId))
        .map((i) => i.id);
      toast(
        fresh.length === 1
          ? 'Added to Today'
          : `${fresh.length} added to Today`,
        async () => {
          await Promise.all(
            created.map((id) => apiClient.delete(`/practice/today/${id}`)),
          );
          await Promise.all([
            refresh(),
            client.invalidateQueries({ queryKey: ['plan', 'list'] }),
          ]);
        },
      );
    } catch {
      Alert.alert('Could not add to Today', 'Please try again.');
    }
  }

  async function removeFromToday(item: TodayItem) {
    try {
      await p.remove.mutateAsync(item.id);
      toast('Removed from Today', async () => {
        await p.add.mutateAsync([item.exerciseId]);
      });
    } catch {
      Alert.alert('Could not remove from Today', 'Please try again.');
    }
  }

  return {
    date,
    isOnToday: (exerciseId: string) => todayIds.has(exerciseId),
    log,
    addToToday,
    removeFromToday,
    logging: p.complete.isPending,
    adding: p.add.isPending,
  };
}
