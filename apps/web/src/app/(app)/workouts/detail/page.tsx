'use client';

import { ArrowLeft, ArrowDown, ArrowUp, Pencil, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ExercisePicker } from '@/components/exercises/ExercisePicker';
import { WorkoutFormDialog } from '@/components/workouts/WorkoutFormDialog';
import {
  useAddWorkoutExercise,
  useDeleteWorkout,
  useRemoveWorkoutExercise,
  useUpdateWorkoutExercise,
  useWorkout,
} from '@/hooks/useWorkouts';
import type { WorkoutExercise } from '@/lib/types';

function prescriptionSummary(we: WorkoutExercise): string {
  const parts: string[] = [];
  if (we.sets) parts.push(`${we.sets} sets`);
  if (we.reps) parts.push(`${we.reps} reps`);
  if (we.durationSeconds) parts.push(`${we.durationSeconds}s`);
  if (we.restSeconds) parts.push(`${we.restSeconds}s rest`);
  return parts.join(' · ') || 'No prescription set';
}

function WorkoutDetailContent() {
  const id = useSearchParams().get('id') ?? undefined;
  const router = useRouter();
  const { data: workout, isLoading, isError } = useWorkout(id);
  const addExercise = useAddWorkoutExercise(id ?? '');
  const updateExercise = useUpdateWorkoutExercise(id ?? '');
  const removeExercise = useRemoveWorkoutExercise(id ?? '');
  const deleteWorkout = useDeleteWorkout();

  const [sets, setSets] = useState('');
  const [reps, setReps] = useState('');
  const [duration, setDuration] = useState('');
  const [rest, setRest] = useState('');

  if (isLoading) return <Skeleton className="h-40 w-full max-w-xl" />;
  if (isError || !workout)
    return <p className="text-destructive">Workout not found.</p>;

  const items = [...(workout.exercises ?? [])].sort(
    (a, b) => a.position - b.position,
  );

  async function handleDelete() {
    if (
      !workout ||
      !confirm(`Delete "${workout.name}"? This cannot be undone.`)
    )
      return;
    await deleteWorkout.mutateAsync(workout.id);
    toast.success('Workout deleted');
    router.push('/workouts');
  }

  function handleAdd(exerciseId: string) {
    addExercise.mutate(
      {
        exerciseId,
        position: items.length
          ? Math.max(...items.map((item) => item.position)) + 1
          : 0,
        sets: sets ? Number(sets) : undefined,
        reps: reps ? Number(reps) : undefined,
        durationSeconds: duration ? Number(duration) : undefined,
        restSeconds: rest ? Number(rest) : undefined,
      },
      {
        onSuccess: () => {
          setSets('');
          setReps('');
          setDuration('');
          setRest('');
        },
        onError: () => toast.error('Could not add that exercise.'),
      },
    );
  }

  function move(index: number, direction: -1 | 1) {
    const other = items[index + direction];
    const current = items[index];
    if (!other) return;
    updateExercise.mutate({
      workoutExerciseId: current.id,
      position: other.position,
    });
    updateExercise.mutate({
      workoutExerciseId: other.id,
      position: current.position,
    });
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link
          href="/workouts"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Workouts
        </Link>
        <div className="flex gap-2">
          <WorkoutFormDialog
            workout={workout}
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

      <h1 className="font-heading text-2xl font-semibold">{workout.name}</h1>
      {workout.description && (
        <p className="text-sm text-muted-foreground">{workout.description}</p>
      )}

      <div className="flex flex-col gap-2 rounded-md border p-3">
        <ExercisePicker
          excludeIds={[]}
          adding={addExercise.isPending}
          onAdd={handleAdd}
        />
        <div className="grid grid-cols-4 gap-2">
          <div className="flex flex-col gap-1">
            <Label className="text-xs">Sets</Label>
            <Input
              type="number"
              min={1}
              value={sets}
              onChange={(e) => setSets(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs">Reps</Label>
            <Input
              type="number"
              min={1}
              value={reps}
              onChange={(e) => setReps(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs">Duration (s)</Label>
            <Input
              type="number"
              min={1}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-xs">Rest (s)</Label>
            <Input
              type="number"
              min={0}
              value={rest}
              onChange={(e) => setRest(e.target.value)}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Pick an exercise, optionally set sets/reps/duration/rest, then press
          Add.
        </p>
      </div>

      <ul className="flex flex-col gap-2">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="flex items-center gap-2 rounded-md border p-3"
          >
            <div className="flex flex-col">
              <Button
                variant="ghost"
                size="icon"
                className="size-6"
                aria-label="Move exercise up"
                disabled={index === 0 || updateExercise.isPending}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="size-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-6"
                aria-label="Move exercise down"
                disabled={
                  index === items.length - 1 || updateExercise.isPending
                }
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="size-3" />
              </Button>
            </div>
            <div className="flex-1">
              <Link
                href={`/exercises/detail?id=${item.exerciseId}`}
                className="font-medium hover:underline"
              >
                {item.exercise.name}
              </Link>
              <p className="text-xs text-muted-foreground">
                {prescriptionSummary(item)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remove exercise from workout"
              onClick={() =>
                removeExercise.mutate(item.id, {
                  onError: () => toast.error('Could not remove that exercise.'),
                })
              }
            >
              <X className="size-4" />
            </Button>
          </li>
        ))}
        {items.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No exercises in this workout yet.
          </p>
        )}
      </ul>
    </div>
  );
}

export default function WorkoutDetailPage() {
  return (
    <Suspense>
      <WorkoutDetailContent />
    </Suspense>
  );
}
