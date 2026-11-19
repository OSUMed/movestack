import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/apiClient';
import type { Exercise, Collection } from '@/lib/types';
import type { ExerciseInput } from './useExercises';

/** Resume attachment failures against the saved exercise instead of creating a duplicate. */
export function useQuickAddExercise() {
  const client = useQueryClient();
  const progress = useRef<{
    exercise?: Exercise;
    collections: Set<string>;
    video: boolean;
  }>({ collections: new Set(), video: false });
  const [savedId, setSavedId] = useState<string | null>(null);
  const invalidate = () =>
    Promise.all(
      ['exercises', 'collections', 'practice', 'analytics'].map((key) =>
        client.invalidateQueries({ queryKey: [key] }),
      ),
    );
  const mutation = useMutation({
    mutationFn: async ({
      input,
      collectionIds,
      videoUrl,
    }: {
      input: ExerciseInput;
      collectionIds: string[];
      videoUrl: string;
    }) => {
      const saved = progress.current;
      if (!saved.exercise) {
        saved.exercise = await apiClient.post<Exercise>('/exercises', input);
        setSavedId(saved.exercise.id);
      }
      for (const id of collectionIds) {
        if (saved.collections.has(id)) continue;
        const collection = await apiClient.get<Collection>(
          `/collections/${id}`,
        );
        if (
          !collection.exercises?.some(
            (e) => e.exerciseId === saved.exercise!.id,
          )
        ) {
          const position =
            Math.max(
              -1,
              ...(collection.exercises ?? []).map((e) => e.position),
            ) + 1;
          await apiClient.post(`/collections/${id}/exercises`, {
            exerciseId: saved.exercise.id,
            position,
          });
        }
        saved.collections.add(id);
      }
      if (videoUrl && !saved.video) {
        // Read first so retrying an ambiguous response does not attach twice.
        const current = await apiClient.get<Exercise>(
          `/exercises/${saved.exercise.id}`,
        );
        if (!current.media?.some((m) => m.url === videoUrl)) {
          const host = new URL(videoUrl).hostname.replace(/^www\./, '');
          const provider = [
            'youtube.com',
            'm.youtube.com',
            'youtu.be',
          ].includes(host)
            ? 'youtube'
            : ['vimeo.com', 'player.vimeo.com'].includes(host)
              ? 'vimeo'
              : host === 'instagram.com'
                ? 'instagram'
                : 'external';
          await apiClient.post(`/exercises/${saved.exercise.id}/media`, {
            provider,
            url: videoUrl,
          });
        }
        saved.video = true;
      }
      return saved.exercise;
    },
    onSuccess: async () => {
      progress.current = { collections: new Set(), video: false };
      setSavedId(null);
      await invalidate();
    },
    onError: invalidate,
  });
  return { ...mutation, savedId };
}
