'use client';

import { Dumbbell } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { PlanTypeBadge } from './PlanCard';
import { useCollection } from '@/hooks/useCollections';
import { useExercise } from '@/hooks/useExercises';
import { useWorkout } from '@/hooks/useWorkouts';
import type { Selected } from './PlanWorkspace';

export function PlanDetailLane({ selected }: { selected: Selected | null }) {
  return (
    <div className="flex min-h-0 flex-col rounded-xl border bg-card p-4">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!selected ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Select an exercise, collection, or workout to see its details here.
          </p>
        ) : selected.type === 'exercise' ? (
          <ExerciseDetail id={selected.id} />
        ) : selected.type === 'collection' ? (
          <CollectionDetail id={selected.id} />
        ) : (
          <WorkoutDetail id={selected.id} />
        )}
      </div>
    </div>
  );
}

function ExerciseDetail({ id }: { id: string }) {
  const { data: exercise, isLoading, isError } = useExercise(id);
  if (isLoading) return <DetailSkeleton />;
  if (isError || !exercise)
    return <p className="text-destructive">Not found.</p>;

  const badges = [
    exercise.metadata.difficulty,
    ...(exercise.metadata.movement_pattern
      ? [exercise.metadata.movement_pattern]
      : []),
    ...(exercise.metadata.muscle_groups ?? []),
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-3">
      <PlanTypeBadge type="exercise" className="self-start" />
      <h2 className="font-heading text-lg font-semibold">{exercise.name}</h2>
      {badges.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {badges.map((b) => (
            <Badge key={b} variant="secondary" className="capitalize">
              {b}
            </Badge>
          ))}
        </div>
      )}
      {exercise.description && (
        <div>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground uppercase">
            Description
          </h3>
          <p className="text-sm">{exercise.description}</p>
        </div>
      )}
      {exercise.notes && (
        <div>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground uppercase">
            Coaching notes
          </h3>
          <p className="text-sm whitespace-pre-line">{exercise.notes}</p>
        </div>
      )}
      {exercise.metadata.sourceUrl && (
        <a
          href={exercise.metadata.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Learn from source
        </a>
      )}
    </div>
  );
}

function CollectionDetail({ id }: { id: string }) {
  const { data: collection, isLoading, isError } = useCollection(id);
  if (isLoading) return <DetailSkeleton />;
  if (isError || !collection)
    return <p className="text-destructive">Not found.</p>;

  return (
    <div className="flex flex-col gap-3">
      <PlanTypeBadge type="collection" className="self-start" />
      <h2 className="font-heading text-lg font-semibold">{collection.name}</h2>
      {collection.description && (
        <p className="text-sm text-muted-foreground">
          {collection.description}
        </p>
      )}
      <div>
        <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">
          Exercises ({collection.exercises?.length ?? 0})
        </h3>
        <ul className="flex flex-col gap-1">
          {collection.exercises?.map(({ exercise }) => (
            <li
              key={exercise.id}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
            >
              <Dumbbell className="size-3.5 text-muted-foreground" />
              {exercise.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function WorkoutDetail({ id }: { id: string }) {
  const { data: workout, isLoading, isError } = useWorkout(id);
  if (isLoading) return <DetailSkeleton />;
  if (isError || !workout)
    return <p className="text-destructive">Not found.</p>;

  return (
    <div className="flex flex-col gap-3">
      <PlanTypeBadge type="workout" className="self-start" />
      <h2 className="font-heading text-lg font-semibold">{workout.name}</h2>
      {workout.description && (
        <p className="text-sm text-muted-foreground">{workout.description}</p>
      )}
      <div>
        <h3 className="mb-1.5 text-xs font-medium text-muted-foreground uppercase">
          Exercises ({workout.exercises?.length ?? 0})
        </h3>
        <ul className="flex flex-col gap-1">
          {workout.exercises?.map(({ exercise, sets, reps }) => (
            <li
              key={exercise.id}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
            >
              <Dumbbell className="size-3.5 text-muted-foreground" />
              <span className="flex-1">{exercise.name}</span>
              {(sets || reps) && (
                <span className="text-xs text-muted-foreground">
                  {sets ?? '–'}×{reps ?? '–'}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}
