'use client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { usePractice } from '@/hooks/usePractice';
import type { Exercise } from '@/lib/types';
export function PracticeControls({ exercise }: { exercise: Exercise }) {
  const p = usePractice();
  const stats = p.stats.data?.find((s) => s.exerciseId === exercise.id);
  const scheduled = p.today.data?.some((i) => i.exerciseId === exercise.id);
  const below =
    exercise.targetPerWeek > 0 &&
    (stats?.weekCount ?? 0) < exercise.targetPerWeek;
  return (
    <div className="space-y-2 p-3 text-xs">
      <p className="text-muted-foreground">
        {exercise.collectionExercises
          ?.map((c) => c.collection.name)
          .join(' · ') || 'No collection'}
      </p>
      <p
        className={
          below ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'
        }
      >
        Priority {exercise.priority} · Target {exercise.targetPerWeek}/week
        {below ? ' · Below target' : ''}
      </p>
      <p>
        {stats
          ? `${stats.count14} in 14 days · ${stats.count28} in 28 days · ${stats.weekCount} this week`
          : 'Practice counts unavailable'}
        {scheduled ? ' · Today' : ''}
      </p>
      <Button
        size="sm"
        variant="secondary"
        disabled={p.complete.isPending}
        onClick={async () => {
          try {
            const logs = await p.complete.mutateAsync({
              exerciseIds: [exercise.id],
              requestId: crypto.randomUUID(),
            });
            toast.success('Practice recorded', {
              action: logs[0]
                ? {
                    label: 'Undo',
                    onClick: () => {
                      p.undo.mutate(logs[0].id, {
                        onError: () => toast.error('Could not undo'),
                      });
                    },
                  }
                : undefined,
            });
          } catch {
            toast.error('Could not record practice.');
          }
        }}
      >
        Just Did It
      </Button>
    </div>
  );
}
