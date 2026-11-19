'use client';

import { Dumbbell, LayoutGrid, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { WorkoutFormDialog } from '@/components/workouts/WorkoutFormDialog';
import { useWorkouts } from '@/hooks/useWorkouts';

export default function WorkoutsPage() {
  const { data, isLoading, isError } = useWorkouts();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Workouts</h1>
          <p className="text-sm text-muted-foreground">
            Reusable templates built from your exercises
          </p>
        </div>
        <WorkoutFormDialog
          trigger={
            <Button>
              <Plus /> New Workout
            </Button>
          }
        />
      </div>

      {isError && <p className="text-destructive">Failed to load workouts.</p>}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : data && data.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          No workouts yet - build your first template.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.map((workout) => (
            <Link key={workout.id} href={`/workouts/detail?id=${workout.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <LayoutGrid className="size-4 text-primary" />
                    {workout.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {workout.description && (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {workout.description}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Dumbbell className="size-3.5" />
                    {workout._count?.exercises ?? 0} exercise
                    {workout._count?.exercises === 1 ? '' : 's'}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
