'use client';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  FREQUENCY_LABELS,
  usePractice,
  type PracticeStatus,
} from '@/hooks/usePractice';
import type { Exercise } from '@/lib/types';

/** Green/amber/neutral, per the brief - restrained, no extra icons. */
const STATUS_STYLE: Record<PracticeStatus, string> = {
  on_track: 'text-emerald-700 dark:text-emerald-400',
  needs_attention: 'text-amber-700 dark:text-amber-400',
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
        {stats && (
          <Badge variant="outline" className="font-normal">
            {FREQUENCY_LABELS[stats.frequency]}
          </Badge>
        )}
        {stats?.dueToday && (
          <Badge
            variant="outline"
            className="border-emerald-600/40 font-normal text-emerald-700 dark:text-emerald-400"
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
