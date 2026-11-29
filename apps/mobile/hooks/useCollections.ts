import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import type { Collection, CollectionProgress } from '@/lib/types';
import { useDay } from './useDay';
import { useAuthStore } from '@/stores/authStore';

const AFFECTED = ['collections', 'exercises', 'practice', 'plan', 'analytics'];

function useInvalidate() {
  const client = useQueryClient();
  return () =>
    Promise.all(
      AFFECTED.map((key) => client.invalidateQueries({ queryKey: [key] })),
    );
}

/** Native counterpart to apps/web/src/hooks/useCollections.ts. */
export function useCollections() {
  const session = useAuthStore((s) => s.session);
  return useQuery<Collection[]>({
    queryKey: ['collections', 'list', session?.user.id],
    queryFn: ({ signal }) =>
      apiClient.get<Collection[]>('/collections', { signal }),
    enabled: !!session,
  });
}

export function useCollection(id: string | undefined) {
  const session = useAuthStore((s) => s.session);
  return useQuery<Collection>({
    queryKey: ['collections', 'detail', session?.user.id, id],
    queryFn: ({ signal }) =>
      apiClient.get<Collection>(`/collections/${id}`, { signal }),
    enabled: !!session && !!id,
  });
}

/** Each collection's goal settings and this week's distinct practice days -
 * the shared collection progress (weekly goals, collection details). Under
 * 'practice', so logging, undoing and collection edits all refresh it. */
export function useCollectionProgress() {
  const session = useAuthStore((s) => s.session);
  const { day } = useDay();
  const date = day.data?.behavioralDate;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return useQuery<CollectionProgress[]>({
    queryKey: [
      'practice',
      'collection-progress',
      session?.user.id,
      date,
      timezone,
    ],
    queryFn: ({ signal }) =>
      apiClient.get<CollectionProgress[]>(
        `/practice/collection-progress?date=${date}&timezone=${encodeURIComponent(timezone)}`,
        { signal },
      ),
    enabled: !!session && !!date,
  });
}

export interface CollectionInput {
  name: string;
  description?: string | null;
  sleeping?: boolean;
  weeklyTarget?: number;
  priority?: number;
}

export function useCreateCollection() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: CollectionInput) =>
      apiClient.post<Collection>('/collections', input),
    onSuccess: invalidate,
  });
}

export function useUpdateCollection(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Partial<CollectionInput>) =>
      apiClient.patch<Collection>(`/collections/${id}`, input),
    onSuccess: invalidate,
  });
}

/** Sets a collection's Weekly Target, Priority or Sleep at once, updating
 * every cached copy first so steppers feel immediate, then refreshing goals
 * (practice), collections, plan and analytics. */
export function useSetCollectionGoal() {
  const client = useQueryClient();
  const invalidate = useInvalidate();
  type Patch = { weeklyTarget?: number; priority?: number; sleeping?: boolean };
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Patch }) =>
      apiClient.patch<Collection>(`/collections/${id}`, patch),
    onMutate: async ({ id, patch }) => {
      await client.cancelQueries({ queryKey: ['collections'] });
      const snapshot = client.getQueriesData<Collection | Collection[]>({
        queryKey: ['collections'],
      });
      for (const [key, value] of snapshot) {
        if (Array.isArray(value))
          client.setQueryData(
            key,
            value.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          );
        else if (value?.id === id)
          client.setQueryData(key, { ...value, ...patch });
      }
      return { snapshot };
    },
    onError: (_e, _v, context) => {
      for (const [key, value] of context?.snapshot ?? [])
        client.setQueryData(key, value);
    },
    onSettled: invalidate,
  });
}

export function useDeleteCollection() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/collections/${id}`),
    onSuccess: invalidate,
  });
}

/** Adds exercises to a collection at the end, skipping any already in it
 * (read first, so a retry never doubles a membership). Returns the ids it
 * actually added, for an exact Undo. */
export async function addToCollection(
  collectionId: string,
  exerciseIds: string[],
): Promise<string[]> {
  const collection = await apiClient.get<Collection>(
    `/collections/${collectionId}`,
  );
  const members = new Set(
    (collection.exercises ?? []).map((e) => e.exerciseId),
  );
  let position =
    Math.max(-1, ...(collection.exercises ?? []).map((e) => e.position)) + 1;
  const added: string[] = [];
  for (const exerciseId of [...new Set(exerciseIds)]) {
    if (members.has(exerciseId)) continue;
    await apiClient.post(`/collections/${collectionId}/exercises`, {
      exerciseId,
      position: position++,
    });
    added.push(exerciseId);
  }
  return added;
}

export function removeFromCollection(collectionId: string, exerciseId: string) {
  return apiClient.delete(
    `/collections/${collectionId}/exercises/${exerciseId}`,
  );
}

/** Puts a removed membership back at its original position (Undo). */
export function restoreToCollection(
  collectionId: string,
  exerciseId: string,
  position: number,
) {
  return apiClient.post(`/collections/${collectionId}/exercises`, {
    exerciseId,
    position,
  });
}

export function useInvalidateCollections() {
  return useInvalidate();
}
