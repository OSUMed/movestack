'use client';

import { useState, type ReactNode } from 'react';
import { Moon, RotateCcw, Sunrise } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useDay } from '@/hooks/useDay';
import {
  celebrateCompletion,
  celebrateMilestone,
  originFromEvent,
} from '@/lib/celebrate';
import {
  dayCopy,
  dayLabel,
  eveningSummary,
  greetingFor,
  weeklyGoal,
  type WeekExercise,
} from '@/lib/day';
import { WeeklyJourney } from './WeeklyJourney';

/**
 * The top of Today, as on mobile: the date, a greeting or the day's state,
 * Start day / End day (buttons instead of the phone's sliders), and the
 * week's targets - shown as the Weekly Journey once the day is complete.
 * The server owns which day it is (GET /day).
 */
export function DayPanel({
  week,
  count,
  firstUpName,
  actions,
}: {
  week: readonly WeekExercise[];
  count: number;
  firstUpName: string | undefined;
  actions?: ReactNode;
}) {
  const { day, start, end, reopen } = useDay();
  // The journey plays only right after ending the day here; coming back to
  // a completed day shows it settled.
  const [justEnded, setJustEnded] = useState(false);
  const state = day.data;
  // Until the day loads (or if it can't), keep a plain header so the page's
  // own actions stay reachable.
  if (!state?.behavioralDate)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-semibold">Today</h1>
        <div className="flex gap-2">{actions}</div>
      </div>
    );

  const summary = eveningSummary(week);
  const goal = weeklyGoal(week);
  const { title, subtitle } = dayCopy({
    status: state.status,
    count,
    firstUpName,
    greeting: greetingFor(new Date().getHours()),
    summary,
  });
  const failed = () =>
    toast.error('Could not update your day. Refreshed; try again.');

  return (
    <section
      data-tour="tour-today"
      className="rounded-2xl border bg-card p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-medium tracking-[0.2em] text-muted-foreground">
            {dayLabel(state.behavioralDate)}
          </p>
          <h1 className="font-heading text-4xl leading-tight sm:text-5xl">
            {title}
          </h1>
          {subtitle && state.status !== 'completed' && (
            <p className="text-base text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
        {state.status === 'not_started' && (
          <Button
            size="lg"
            disabled={start.isPending}
            onClick={(e) => {
              const origin = originFromEvent(e);
              start.mutate(undefined, {
                onSuccess: () => celebrateCompletion(origin),
                onError: failed,
              });
            }}
          >
            <Sunrise className="size-4" />
            Start day
          </Button>
        )}
        {state.status === 'active' && (
          <Button
            variant="outline"
            size="lg"
            disabled={end.isPending}
            onClick={() =>
              end.mutate(state.behavioralDate, {
                onSuccess: () => {
                  setJustEnded(true);
                  celebrateMilestone();
                },
                onError: failed,
              })
            }
          >
            <Moon className="size-4" />
            End day
          </Button>
        )}
        {state.status === 'completed' && (
          <Button
            variant="ghost"
            disabled={reopen.isPending}
            onClick={() =>
              reopen.mutate(state.behavioralDate, {
                onSuccess: () => setJustEnded(false),
                onError: failed,
              })
            }
          >
            <RotateCcw className="size-4" />
            Reopen today
          </Button>
        )}

        {goal && state.status !== 'completed' && (
          <div
            className="min-w-56 flex-1 space-y-1.5"
            aria-label={`Weekly targets: ${goal.after} of ${goal.total} completed.`}
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">
                {goal.after} of {goal.total} weekly targets
              </span>
              {goal.after > goal.before && (
                <span className="text-primary">
                  +{goal.after - goal.before} today
                </span>
              )}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500"
                style={{
                  width: `${Math.round((goal.after / goal.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {state.status === 'completed' && (
        <div className="mt-6 border-t pt-6">
          <WeeklyJourney
            total={goal?.total ?? 0}
            progress={goal?.after ?? 0}
            previous={goal?.before ?? 0}
            insight={summary.insight}
            milestone={summary.milestone}
            animate={justEnded}
          />
        </div>
      )}
    </section>
  );
}
