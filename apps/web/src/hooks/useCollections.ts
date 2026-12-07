import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';
import type { Collection, CollectionProgress, Visibility } from '@/lib/types';
import { useDay } from './useDay';

export interface CollectionInput {
  name: string;
  description?: string | null;
  visibility?: Visibility;
  /** 0-7; counts toward weekly goals. 0 = no goal. */
  weeklyTarget?: number;
  /** 0-5; influences suggestions. 0 = never suggested. */
  priority?: number;
  /** Pauses this collection's goal and suggestions (never its exercises). */
  sleeping?: boolean;
}

export function useCollections() {
  const session = useAuthStore((s) => s.session);
  return useQuery<Collection[]>({
    queryKey: ['collections', 'list', session?.user.id],
    queryFn: () => apiClient.get<Collection[]>('/collections'),
    enabled: !!session,
  });
}

export function useCollection(id: string | undefined) {
  const session = useAuthStore((s) => s.session);
  return useQuery<Collection>({
    queryKey: ['collections', 'detail', session?.user.id, id],
    queryFn: () => apiClient.get<Collection>(`/collections/${id}`),
    enabled: !!session && !!id,
  });
}

function useInvalidateCollections() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['collections'] });
}

export function useCreateCollection() {
  const invalidate = useInvalidateCollections();
  return useMutation({
    mutationFn: (input: CollectionInput) =>
      apiClient.post<Collection>('/collections', input),
    onSuccess: invalidate,
  });
}

export function useUpdateCollection(id: string) {
  const invalidate = useInvalidateCollections();
  return useMutation({
    mutationFn: (input: Partial<CollectionInput>) =>
      apiClient.patch<Collection>(`/collections/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteCollection() {
  const invalidate = useInvalidateCollections();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/collections/${id}`),
    onSuccess: invalidate,
  });
}

export function useAddCollectionExercise(collectionId: string) {
  const invalidate = useInvalidateCollections();
  return useMutation({
    mutationFn: (input: { exerciseId: string; position?: number }) =>
      apiClient.post(`/collections/${collectionId}/exercises`, input),
    onSuccess: invalidate,
  });
}

export function useRemoveCollectionExercise(collectionId: string) {
  const invalidate = useInvalidateCollections();
  return useMutation({
    mutationFn: (exerciseId: string) =>
      apiClient.delete(`/collections/${collectionId}/exercises/${exerciseId}`),
    onSuccess: invalidate,
  });
}

/** This week's practice days per collection, for collection weekly goals.
 * Under the 'practice' key so logging or undoing refreshes it. */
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
    queryFn: () =>
      apiClient.get<CollectionProgress[]>(
        `/practice/collection-progress?date=${date}&timezone=${encodeURIComponent(timezone)}`,
      ),
    enabled: !!session && !!date,
  });
}
