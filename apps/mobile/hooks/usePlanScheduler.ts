import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { apiClient } from '@/lib/apiClient';
import {
  planWindow,
  useClearPlan,
  useCopyPlanDay,
  useCreatePlanItem,
  useMovePlanItem,
  useRemovePlanItem,
  useReorderPlanDay,
  type ClearPlanInput,
  type CreatePlanItemInput,
} from '@/hooks/usePlan';
import { haptics } from '@/lib/haptics';
import {
  isScheduledOn,
  itemName,
  moveId,
  relativeDay,
  targetKey,
} from '@/lib/planWorkspace';
import { localToday } from '@/lib/practiceHistory';
import type { PlanItem, TodayItem } from '@/lib/types';
import { useApiConfigStore } from '@/stores/apiConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

export type PlanTarget = Omit<CreatePlanItemInput, 'date'>;

export function targetForItem(item: PlanItem): PlanTarget {
  return {
    targetType: item.targetType,
    targetId: item.targetId,
    label: itemName(item),
    preview: {
      exercise: item.exercise,
      collection: item.collection,
      workout: item.workout,
    },
  };
}

export function targetForTodayItem(item: TodayItem): PlanTarget {
  return {
    targetType: 'exercise',
    targetId: item.exerciseId,
    label: item.exercise.name,
    preview: { exercise: item.exercise },
  };
}

// Settings and Plan share the same queue because both patch Plan caches.
let queue = Promise.resolve();

export function usePlanScheduler() {
  const owner = useAuthStore((s) => s.session?.user.id);
  const baseUrl = useApiConfigStore((s) => s.baseUrl);
  const client = useQueryClient();
  const create = useCreatePlanItem();
  const move = useMovePlanItem();
  const remove = useRemovePlanItem();
  const reorder = useReorderPlanDay();
  const clear = useClearPlan();
  const copy = useCopyPlanDay();
  const pendingAdds = useRef(new Set<string>());

  // Keep optimistic transactions serial, including their rollback and refetch.
  // Recheck the exact destination during execution, even outside the horizon.
  function run(message: string, action: () => Promise<void>) {
    const next = queue.then(async () => {
      if (!inScope()) return;
      try {
        await action();
      } catch {
        if (!inScope()) return;
        haptics.error();
        toast(message);
      }
    });
    queue = next;
    return next;
  }

  function inScope() {
    return (
      !!owner &&
      useAuthStore.getState().session?.user.id === owner &&
      useApiConfigStore.getState().baseUrl === baseUrl
    );
  }

  async function day(date: string) {
    if (!inScope()) throw new Error('Session changed');
    const rows = await client.fetchQuery({
      ...planWindow(owner, date, date),
      staleTime: 0,
    });
    if (!inScope()) throw new Error('Session changed');
    return rows.slice().sort((a, b) => a.position - b.position);
  }

  const dayName = (date: string) => relativeDay(date, localToday());
  const duplicate = (date: string) =>
    toast('Already scheduled · ' + dayName(date));

  function add(target: PlanTarget, date: string) {
    const key = date + ':' + targetKey(target.targetType, target.targetId);
    const pending = pendingAdds.current;
    if (pending.has(key)) return;
    pending.add(key);
    return run('Could not schedule that', async () => {
      if (
        isScheduledOn(await day(date), target.targetType, target.targetId, date)
      ) {
        duplicate(date);
        return;
      }
      const saved = await create.mutateAsync({ ...target, date });
      haptics.tick();
      toast('Scheduled · ' + dayName(date), () =>
        run('Could not undo scheduling', async () => {
          if (!(await day(date)).some((row) => row.id === saved.id)) return;
          await remove.mutateAsync(saved.id);
        }),
      );
    }).finally(() => pending.delete(key));
  }

  function moveTo(item: PlanItem, date: string) {
    if (item.date === date || item.missing) return;
    return run('Could not move that assignment', async () => {
      const source = await day(item.date);
      const current = source.find((row) => row.id === item.id);
      if (!current || current.missing) throw new Error('Assignment changed');
      if (
        isScheduledOn(await day(date), item.targetType, item.targetId, date)
      ) {
        duplicate(date);
        return;
      }
      await move.mutateAsync({ item: current, date });
      haptics.tick();
      toast('Moved · ' + dayName(date), () =>
        run('Could not undo move', async () => {
          const moved = (await day(date)).find((row) => row.id === item.id);
          if (!moved) throw new Error('Assignment changed');
          const original = await day(item.date);
          if (
            isScheduledOn(original, item.targetType, item.targetId, item.date)
          ) {
            duplicate(item.date);
            return;
          }
          await move.mutateAsync({ item: moved, date: item.date });
          await restoreOrder(
            item.date,
            source.map((row) => row.id),
          );
        }),
      );
    });
  }

  function moveToday(assignmentId: string, from: string, to: string) {
    if (from === to) return;
    return run('Could not move that assignment', async () => {
      let saved: PlanItem;
      try {
        saved = await apiClient.patch<PlanItem>('/plan/today/' + assignmentId, {
          date: to,
        });
      } finally {
        if (inScope())
          await Promise.all([
            client.invalidateQueries({ queryKey: ['plan', 'list', owner] }),
            client.invalidateQueries({
              queryKey: ['practice', 'today', owner],
            }),
            client.invalidateQueries({
              queryKey: ['practice', 'foundations', owner],
            }),
          ]);
      }
      if (!inScope()) return;
      haptics.tick();
      toast('Moved · ' + dayName(to), () =>
        run('Could not undo move', async () => {
          const moved = (await day(to)).find((row) => row.id === saved.id);
          if (!moved) throw new Error('Assignment changed');
          await move.mutateAsync({ item: moved, date: from });
        }),
      );
    });
  }

  async function restoreOrder(date: string, expected: string[]) {
    const actual = (await day(date)).map((row) => row.id);
    if (
      actual.length === expected.length &&
      actual.every((id) => expected.includes(id)) &&
      actual.some((id, i) => id !== expected[i])
    ) {
      await reorder.mutateAsync({ date, itemIds: expected });
    }
  }

  function removeFromPlan(item: PlanItem) {
    return run('Could not remove that assignment', async () => {
      const before = await day(item.date);
      const current = before.find((row) => row.id === item.id);
      if (!current) throw new Error('Assignment changed');
      await remove.mutateAsync(item.id);
      toast(
        'Removed from Plan',
        current.missing
          ? undefined
          : () =>
              run('Could not restore that assignment', async () => {
                if (
                  isScheduledOn(
                    await day(item.date),
                    item.targetType,
                    item.targetId,
                    item.date,
                  )
                ) {
                  duplicate(item.date);
                  return;
                }
                const saved = await create.mutateAsync({
                  ...targetForItem(current),
                  date: item.date,
                });
                await restoreOrder(
                  item.date,
                  before.map((row) => (row.id === item.id ? saved.id : row.id)),
                );
              }),
      );
    });
  }

  function reorderWithin(item: PlanItem, slot: number, visibleIds: string[]) {
    return run('Could not reorder this day', async () => {
      const before = (await day(item.date)).map((row) => row.id);
      if (
        before.length !== visibleIds.length ||
        before.some((id, i) => id !== visibleIds[i])
      ) {
        throw new Error('Schedule changed');
      }
      const itemIds = moveId(before, item.id, slot);
      if (before.every((id, i) => id === itemIds[i])) return;
      await reorder.mutateAsync({ date: item.date, itemIds });
      haptics.tick();
      toast('Reordered', () =>
        run('Could not undo reorder', () => restoreOrder(item.date, before)),
      );
    });
  }

  function clearSchedule(input: ClearPlanInput) {
    return run('Could not clear the schedule', async () => {
      const { count } = await clear.mutateAsync(input);
      if (count > 0) haptics.tick();
      toast(
        count === 0
          ? 'Nothing to clear'
          : input.scope === 'day'
            ? 'Plan cleared · ' + dayName(input.date)
            : 'Future schedule cleared',
      );
    });
  }

  function copyDay(from: string, to: string) {
    return run('Could not copy the day', async () => {
      const { count } = await copy.mutateAsync({ from, to });
      if (count > 0) haptics.tick();
      toast(
        count
          ? 'Copied ' +
              count +
              (count === 1 ? ' item · ' : ' items · ') +
              dayName(to)
          : 'No new items to copy',
      );
    });
  }

  return {
    add,
    moveTo,
    moveToday,
    removeFromPlan,
    reorderWithin,
    clearSchedule,
    copyDay,
    clearing: clear.isPending,
  };
}
