import type { Collection, Exercise } from './types';

/**
 * Quick Add's save sequence, shared by web and mobile: create the exercise,
 * then add it to each chosen collection, then attach the video. Progress is
 * remembered between attempts, so a retry after a partial failure resumes
 * against the saved exercise instead of creating a duplicate, and every
 * attachment is read-before-write so an ambiguous response can't double it.
 */

export interface QuickAddApi {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
}

export interface QuickAddProgress {
  exercise?: Exercise;
  collections: Set<string>;
  video: boolean;
}

export const freshProgress = (): QuickAddProgress => ({
  collections: new Set(),
  video: false,
});

/** Which video provider a URL belongs to. */
export function providerFor(videoUrl: string) {
  const host = new URL(videoUrl).hostname.replace(/^www\./, '');
  if (['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    return 'youtube';
  }
  if (['vimeo.com', 'player.vimeo.com'].includes(host)) return 'vimeo';
  if (host === 'instagram.com') return 'instagram';
  return 'external';
}

export async function runQuickAdd(
  api: QuickAddApi,
  progress: QuickAddProgress,
  {
    input,
    collectionIds,
    videoUrl,
  }: { input: unknown; collectionIds: string[]; videoUrl: string },
  onCreated?: (exercise: Exercise) => void,
): Promise<Exercise> {
  if (!progress.exercise) {
    progress.exercise = await api.post<Exercise>('/exercises', input);
    onCreated?.(progress.exercise);
  }
  const exercise = progress.exercise;
  for (const id of collectionIds) {
    if (progress.collections.has(id)) continue;
    const collection = await api.get<Collection>(`/collections/${id}`);
    if (!collection.exercises?.some((e) => e.exerciseId === exercise.id)) {
      const position =
        Math.max(-1, ...(collection.exercises ?? []).map((e) => e.position)) +
        1;
      await api.post(`/collections/${id}/exercises`, {
        exerciseId: exercise.id,
        position,
      });
    }
    progress.collections.add(id);
  }
  if (videoUrl && !progress.video) {
    const current = await api.get<Exercise>(`/exercises/${exercise.id}`);
    if (!current.media?.some((m) => m.url === videoUrl)) {
      await api.post(`/exercises/${exercise.id}/media`, {
        provider: providerFor(videoUrl),
        url: videoUrl,
      });
    }
    progress.video = true;
  }
  return exercise;
}
