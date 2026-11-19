'use client';

import { ArrowLeft, ExternalLink, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { toast } from 'sonner';
import { getYoutubeId } from '@/lib/youtube';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ExerciseFormDialog } from '@/components/exercises/ExerciseFormDialog';
import { useDeleteExercise, useExercise } from '@/hooks/useExercises';

function ExerciseDetailContent() {
  const id = useSearchParams().get('id') ?? undefined;
  const router = useRouter();
  const { data: exercise, isLoading, isError } = useExercise(id);
  const deleteExercise = useDeleteExercise();

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="aspect-video w-full max-w-xl rounded-lg" />
      </div>
    );
  }
  if (isError || !exercise) {
    return <p className="text-destructive">Exercise not found.</p>;
  }

  const { metadata } = exercise;
  const badges = [
    metadata.difficulty,
    ...(metadata.movement_pattern ? [metadata.movement_pattern] : []),
    ...(metadata.muscle_groups ?? []),
  ].filter(Boolean) as string[];

  async function handleDelete() {
    if (
      !exercise ||
      !confirm(`Delete "${exercise.name}"? This cannot be undone.`)
    )
      return;
    await deleteExercise.mutateAsync(exercise.id);
    toast.success('Exercise deleted');
    router.push('/exercises');
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link
          href="/exercises"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Exercises
        </Link>
        <div className="flex gap-2">
          <ExerciseFormDialog
            exercise={exercise}
            trigger={
              <Button variant="outline" size="sm">
                <Pencil /> Edit
              </Button>
            }
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleDelete()}
          >
            <Trash2 /> Delete
          </Button>
        </div>
      </div>

      <h1 className="font-heading text-2xl font-semibold">{exercise.name}</h1>
      <div className="flex flex-wrap gap-1.5">
        {badges.map((b) => (
          <Badge key={b} variant="secondary" className="capitalize">
            {b}
          </Badge>
        ))}
      </div>

      {exercise.media && exercise.media.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-medium">Media</h2>
          <ul className="flex flex-col gap-2">
            {exercise.media.map((m) => {
              const videoId = getYoutubeId(m.url);
              return (
                <li key={m.id} className="flex flex-col gap-2">
                  {videoId && (
                    <iframe
                      src={`https://www.youtube.com/embed/${videoId}?playsinline=1`}
                      title={m.title ?? `${exercise.name} video`}
                      className="aspect-video min-h-[200px] w-full rounded-md border"
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                    />
                  )}
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-md border p-3 text-sm hover:bg-accent"
                  >
                    <ExternalLink className="size-4 text-muted-foreground" />
                    <span className="truncate">{m.title ?? m.url}</span>
                    <Badge variant="outline" className="ml-auto capitalize">
                      {m.provider}
                    </Badge>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {exercise.description && (
        <div>
          <h2 className="mb-1 font-medium">Description</h2>
          <p className="text-sm text-muted-foreground">
            {exercise.description}
          </p>
        </div>
      )}

      {exercise.notes && (
        <div>
          <h2 className="mb-1 font-medium">Coaching notes</h2>
          <p className="text-sm whitespace-pre-line text-muted-foreground">
            {exercise.notes}
          </p>
        </div>
      )}
    </div>
  );
}

export default function ExerciseDetailPage() {
  return (
    <Suspense>
      <ExerciseDetailContent />
    </Suspense>
  );
}
