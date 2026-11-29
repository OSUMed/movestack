'use client';
import { weeklyTargetLabel } from '@/lib/weeklyTarget';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePractice, type PracticeStatus } from '@/hooks/usePractice';
import type { Exercise } from '@/lib/types';

/** Seafoam/peach/neutral, per the brief - restrained, no extra icons. */
const STATUS_STYLE: Record<PracticeStatus, string> = {
  on_track: 'text-[#2a7a68] dark:text-[#8fd7c6]',
  needs_attention: 'text-[#c9674f] dark:text-[#f7a896]',
  no_target: 'text-muted-foreground',
  not_started: 'text-muted-foreground',
};
const STATUS_LABEL: Record<PracticeStatus, string> = {
  on_track: 'On track',
  needs_attention: 'Needs attention',
  no_target: 'No target',
  not_started: 'Not started',
};

export function PracticeControls({ exercise }: { exercise: Exercise }) {
  const p = usePractice();
  const stats = p.stats.data?.find((s) => s.exerciseId === exercise.id);
  const scheduled = p.today.data?.some((i) => i.exerciseId === exercise.id);

  return (
    <div className="space-y-2 p-3 text-xs">
      <p className="text-muted-foreground">
        {exercise.collectionExercises
          ?.map((c) => c.collection.name)
          .join(' · ') || 'No collection'}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground">
          Priority {exercise.priority}
        </span>
        {stats && stats.targetPerWeek > 0 && (
          <Badge variant="outline" className="font-normal">
            {weeklyTargetLabel(stats.targetPerWeek)}
          </Badge>
        )}
        {stats?.dueToday && (
          <Badge
            variant="outline"
            className="border-primary/40 font-normal text-[#2a7a68] dark:text-[#8fd7c6]"
          >
            Due today
          </Badge>
        )}
        {scheduled && <Badge variant="secondary">Today</Badge>}
      </div>
      {stats && (
        <p className={STATUS_STYLE[stats.status14]}>
          {stats.expected14 !== null
            ? `${stats.days14}/${stats.expected14} in 14 days`
            : '14 days: —'}
          {' · '}
          {stats.expected28 !== null
            ? `${stats.days28}/${stats.expected28} in 28 days`
            : '28 days: —'}
          {' · '}
          {STATUS_LABEL[stats.status14]}
        </p>
      )}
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
