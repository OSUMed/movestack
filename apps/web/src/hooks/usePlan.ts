import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { PlanItem, PlanTargetType } from '@/lib/types';

const PLAN_LIST_KEY = ['plan', 'list'] as const;

export function usePlan(start: string, end: string) {
  const session = useAuthStore((s) => s.session);
  return useQuery<PlanItem[]>({
    queryKey: [...PLAN_LIST_KEY, session?.user.id, start, end],
    queryFn: () =>
      apiClient.get<PlanItem[]>(
        `/plan?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
      ),
    enabled: !!session,
  });
}

/** Snapshots every cached plan-list query (any 5-day window the user has
 * visited this session), so a drag commits instantly no matter which
 * window is currently showing, with a clean rollback on failure. */
function snapshot(queryClient: QueryClient) {
  return queryClient.getQueriesData<PlanItem[]>({ queryKey: PLAN_LIST_KEY });
}
function rollback(
  queryClient: QueryClient,
  entries: ReturnType<typeof snapshot>,
) {
  for (const [key, data] of entries) queryClient.setQueryData(key, data);
}
function patchAll(
  queryClient: QueryClient,
  updater: (items: PlanItem[]) => PlanItem[],
) {
  queryClient.setQueriesData<PlanItem[]>({ queryKey: PLAN_LIST_KEY }, (old) =>
    old ? updater(old) : old,
  );
}
function settle(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: PLAN_LIST_KEY });
}

export interface CreatePlanItemInput {
  date: string;
  targetType: PlanTargetType;
  targetId: string;
  /** Just enough to render the optimistic card immediately (name); the
   * full resolved object - description, nested exercises - arrives from
   * the server on refetch. */
  label: string;
}

export function useCreatePlanItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePlanItemInput) =>
      apiClient.post<PlanItem>('/plan', {
        date: input.date,
        targetType: input.targetType,
        targetId: input.targetId,
      }),
    onMutate: (input) => {
      const entries = snapshot(queryClient);
      const tempItem: PlanItem = {
        id: `temp-${crypto.randomUUID()}`,
        ownerId: '',
        date: input.date,
        targetType: input.targetType,
        targetId: input.targetId,
        position: Number.MAX_SAFE_INTEGER,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...(input.targetType === 'exercise' && {
          exercise: {
            id: input.targetId,
            name: input.label,
          } as PlanItem['exercise'],
        }),
        ...(input.targetType === 'collection' && {
          collection: {
            id: input.targetId,
            name: input.label,
          } as PlanItem['collection'],
        }),
        ...(input.targetType === 'workout' && {
          workout: {
            id: input.targetId,
            name: input.label,
          } as PlanItem['workout'],
        }),
      };
      patchAll(queryClient, (items) => {
        // A repeated drop of the same target on the same day is a no-op
        // server-side (idempotent create) - mirror that optimistically too.
        const exists = items.some(
          (i) =>
            i.date === input.date &&
            i.targetType === input.targetType &&
            i.targetId === input.targetId,
        );
        return exists ? items : [...items, tempItem];
      });
      return { entries };
    },
    onError: (_err, _input, context) => {
      if (context) rollback(queryClient, context.entries);
    },
    onSettled: () => void settle(queryClient),
  });
}

export function useMovePlanItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, date }: { id: string; date: string }) =>
      apiClient.patch<PlanItem>(`/plan/${id}`, { date }),
    onMutate: ({ id, date }) => {
      const entries = snapshot(queryClient);
      patchAll(queryClient, (items) =>
        items.map((item) =>
          item.id === id
            ? { ...item, date, position: Number.MAX_SAFE_INTEGER }
            : item,
        ),
      );
      return { entries };
    },
    onError: (_err, _input, context) => {
      if (context) rollback(queryClient, context.entries);
    },
    onSettled: () => void settle(queryClient),
  });
}

export function useReorderPlanDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, itemIds }: { date: string; itemIds: string[] }) =>
      apiClient.patch('/plan/reorder', { date, itemIds }),
    onMutate: ({ date, itemIds }) => {
      const entries = snapshot(queryClient);
      patchAll(queryClient, (items) =>
        items.map((item) => {
          if (item.date !== date) return item;
          const position = itemIds.indexOf(item.id);
          return position === -1 ? item : { ...item, position };
        }),
      );
      return { entries };
    },
    onError: (_err, _input, context) => {
      if (context) rollback(queryClient, context.entries);
    },
    onSettled: () => void settle(queryClient),
  });
}

export function useRemovePlanItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/plan/${id}`),
    onMutate: (id) => {
      const entries = snapshot(queryClient);
      patchAll(queryClient, (items) => items.filter((item) => item.id !== id));
      return { entries };
    },
    onError: (_err, _input, context) => {
      if (context) rollback(queryClient, context.entries);
    },
    onSettled: () => void settle(queryClient),
  });
}

/** Clears every scheduled item from today onward (server-side "today", in
 * the given timezone). Past days stay as history. */
export function useClearFutureSchedule() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (timezone: string) =>
      apiClient.post<{ count: number; date: string }>('/plan/clear', {
        scope: 'future',
        timezone,
      }),
    onSuccess: ({ date }) =>
      patchAll(queryClient, (items) => items.filter((i) => i.date < date)),
    onSettled: () => void settle(queryClient),
  });
}
