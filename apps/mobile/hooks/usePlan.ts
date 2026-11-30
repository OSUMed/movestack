import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { PlanItem, PlanTargetType } from '@/lib/types';
import { uuidv4 } from '@/lib/uuid';

const listKey = (owner: string | undefined) => ['plan', 'list', owner] as const;

export function planWindow(
  owner: string | undefined,
  start: string,
  end: string,
) {
  return {
    queryKey: [...listKey(owner), start, end] as const,
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiClient.get<PlanItem[]>('/plan?start=' + start + '&end=' + end, {
        signal,
      }),
  };
}

export function usePlan(start: string, end: string, enabled = true) {
  const owner = useAuthStore((s) => s.session?.user.id);
  return useQuery({
    ...planWindow(owner, start, end),
    enabled: !!owner && enabled,
  });
}

/** Update only the signed-in owner's windows, and keep each window bounded
 * by the dates it queried, even when an assignment moves across ranges. */
function usePlanCache() {
  const client = useQueryClient();
  const owner = useAuthStore((s) => s.session?.user.id);
  const filter = { queryKey: listKey(owner) };
  return {
    client,
    owner,
    async snapshot() {
      await client.cancelQueries(filter);
      return client.getQueriesData<PlanItem[]>(filter);
    },
    patch(
      update: (items: PlanItem[], start: string, end: string) => PlanItem[],
    ) {
      for (const [key, items] of client.getQueriesData<PlanItem[]>(filter)) {
        if (items)
          client.setQueryData(
            key,
            update(items, String(key[3]), String(key[4])),
          );
      }
    },
    // A successful change can also change Foundation coverage's "planned"
    // flags and which workouts it suggests (see useFoundationsOverview).
    settle: (_data?: unknown, error?: unknown) =>
      Promise.all([
        client.invalidateQueries(filter),
        client.invalidateQueries({ queryKey: ['practice', 'today', owner] }),
        error
          ? undefined
          : client.invalidateQueries({
              queryKey: ['practice', 'foundations', owner],
            }),
      ]),
  };
}

type Snapshot = [readonly unknown[], PlanItem[] | undefined][];
function rollback(client: QueryClient, entries: Snapshot | undefined) {
  for (const [key, data] of entries ?? []) client.setQueryData(key, data);
}

export interface CreatePlanItemInput {
  date: string;
  targetType: PlanTargetType;
  targetId: string;
  label: string;
  preview?: Pick<PlanItem, 'exercise' | 'collection' | 'workout'>;
}

export function useCreatePlanItem() {
  const cache = usePlanCache();
  return useMutation({
    mutationFn: (input: CreatePlanItemInput) =>
      apiClient.post<PlanItem>('/plan', {
        date: input.date,
        targetType: input.targetType,
        targetId: input.targetId,
      }),
    onMutate: async (input) => {
      const entries = await cache.snapshot();
      const preview = { id: input.targetId, name: input.label };
      const fallback = { [input.targetType]: preview };
      const tempItem: PlanItem = {
        id: 'temp-' + uuidv4(),
        ownerId: cache.owner ?? '',
        date: input.date,
        targetType: input.targetType,
        targetId: input.targetId,
        position: Number.MAX_SAFE_INTEGER,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...fallback,
        ...input.preview,
      };
      cache.patch((items, start, end) =>
        input.date < start ||
        input.date > end ||
        items.some(
          (item) =>
            item.date === input.date &&
            item.targetType === input.targetType &&
            item.targetId === input.targetId,
        )
          ? items
          : [...items, tempItem],
      );
      return { entries, tempItem };
    },
    onSuccess: (saved, input, context) =>
      cache.patch((items) =>
        items.map((item) =>
          item.id === context?.tempItem.id
            ? { ...item, ...saved, date: input.date }
            : item,
        ),
      ),
    onError: (_err, _input, context) =>
      rollback(cache.client, context?.entries),
    onSettled: cache.settle,
  });
}

export function useMovePlanItem() {
  const cache = usePlanCache();
  return useMutation({
    mutationFn: ({ item, date }: { item: PlanItem; date: string }) =>
      apiClient.patch<PlanItem>('/plan/' + item.id, { date }),
    onMutate: async ({ item, date }) => {
      const entries = await cache.snapshot();
      cache.patch((items, start, end) => {
        const rest = items.filter((row) => row.id !== item.id);
        return date >= start && date <= end
          ? [...rest, { ...item, date, position: Number.MAX_SAFE_INTEGER }]
          : rest;
      });
      return entries;
    },
    onSuccess: (saved, { item, date }) =>
      cache.patch((items) =>
        items.map((row) =>
          row.id === item.id ? { ...row, ...saved, date } : row,
        ),
      ),
    onError: (_err, _input, entries) => rollback(cache.client, entries),
    onSettled: cache.settle,
  });
}

export function useReorderPlanDay() {
  const cache = usePlanCache();
  return useMutation({
    mutationFn: ({ date, itemIds }: { date: string; itemIds: string[] }) =>
      apiClient.patch('/plan/reorder', { date, itemIds }),
    onMutate: async ({ date, itemIds }) => {
      const entries = await cache.snapshot();
      const positions = new Map(itemIds.map((id, position) => [id, position]));
      cache.patch((items) =>
        items.map((item) => {
          const position = positions.get(item.id);
          return item.date === date && position !== undefined
            ? { ...item, position }
            : item;
        }),
      );
      return entries;
    },
    onError: (_err, _input, entries) => rollback(cache.client, entries),
    onSettled: cache.settle,
  });
}

export function useRemovePlanItem() {
  const cache = usePlanCache();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete('/plan/' + id),
    onMutate: async (id) => {
      const entries = await cache.snapshot();
      cache.patch((items) => items.filter((item) => item.id !== id));
      return entries;
    },
    onError: (_err, _input, entries) => rollback(cache.client, entries),
    onSettled: cache.settle,
  });
}

export type ClearPlanInput =
  { scope: 'day'; date: string } | { scope: 'future'; timezone: string };

export function useClearPlan() {
  const cache = usePlanCache();
  return useMutation({
    mutationFn: (input: ClearPlanInput) =>
      apiClient.post<{ count: number; date: string }>('/plan/clear', input),
    onSuccess: async ({ date }, input) => {
      await cache.client.cancelQueries({ queryKey: listKey(cache.owner) });
      cache.patch((items) =>
        items.filter((item) =>
          input.scope === 'day' ? item.date !== date : item.date < date,
        ),
      );
    },
    onSettled: cache.settle,
  });
}

export function useCopyPlanDay() {
  const cache = usePlanCache();
  return useMutation({
    mutationFn: (input: { from: string; to: string }) =>
      apiClient.post<{ count: number }>('/plan/copy-day', input),
    onSettled: cache.settle,
  });
}
