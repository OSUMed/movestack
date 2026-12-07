'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useExercises } from '@/hooks/useExercises';
import {
  dateLabel,
  localToday,
  mondayOf,
  shiftDate,
  type HistoryLog,
} from '@/lib/practiceHistory';
import { cn } from '@/lib/utils';
import { apiClient } from '@/services/apiClient';
import { useAuthStore } from '@/stores/authStore';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Three weeks of practice at a glance, as in the mobile app's Analytics
 * Calendar: a dot on each practiced day, and the chosen day's exercises
 * beside it. Shares Past practice's cached weeks. */
export function PracticeCalendar() {
  const today = localToday();
  const currentStart = shiftDate(mondayOf(today), -14);
  const [start, setStart] = useState(currentStart);
  const [selected, setSelected] = useState(today);
  const user = useAuthStore((s) => s.session?.user.id);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const library = useExercises(undefined, 'all');
  const queries = useQueries({
    queries: Array.from({ length: 3 }, (_, i) => {
      const week = shiftDate(start, i * 7);
      return {
        queryKey: ['practice', 'week', user, week, timezone],
        enabled: !!user,
        queryFn: () =>
          apiClient.get<HistoryLog[]>(
            `/practice/week?date=${week}&timezone=${encodeURIComponent(timezone)}`,
          ),
      };
    }),
  });
  const logs = queries.flatMap((query) => query.data ?? []);
  const name = (id: string) =>
    library.data?.find((e) => e.id === id)?.name ?? 'Exercise';

  function move(delta: -1 | 1) {
    const next = shiftDate(start, delta * 21);
    setStart(next);
    const offset = Math.round(
      (Date.parse(`${selected}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) /
        86_400_000,
    );
    const moved = shiftDate(next, Math.max(0, Math.min(20, offset)));
    setSelected(moved > today ? today : moved);
  }

  // One row per exercise practiced on the selected day, with its count.
  const dayLogs = logs.filter((l) => l.date === selected);
  const counts = new Map<string, number>();
  for (const l of dayLogs)
    counts.set(l.exerciseId, (counts.get(l.exerciseId) ?? 0) + 1);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous three weeks"
              onClick={() => move(-1)}
            >
              <ChevronLeft />
            </Button>
            <p className="text-sm font-medium">
              {dateLabel(start, { month: 'short', day: 'numeric' })} –{' '}
              {dateLabel(shiftDate(start, 20))}
            </p>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next three weeks"
              disabled={start >= currentStart}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setStart(currentStart);
              setSelected(today);
            }}
          >
            Back to today
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAYS.map((d) => (
            <p key={d} className="pb-1 text-xs text-muted-foreground">
              {d}
            </p>
          ))}
          {Array.from({ length: 21 }, (_, i) => {
            const date = shiftDate(start, i);
            const practiced = logs.some((l) => l.date === date);
            const future = date > today;
            return (
              <button
                key={date}
                type="button"
                disabled={future}
                aria-pressed={selected === date}
                aria-label={`${dateLabel(date)}${practiced ? ', practiced' : ''}`}
                onClick={() => setSelected(date)}
                className={cn(
                  'flex aspect-square max-h-16 flex-col items-center justify-center rounded-lg border text-sm transition-colors',
                  selected === date
                    ? 'border-primary bg-primary/15 font-semibold'
                    : 'border-transparent hover:bg-muted',
                  date === today && selected !== date && 'border-border',
                  future && 'text-muted-foreground/50',
                )}
              >
                {Number(date.slice(8))}
                <span
                  aria-hidden
                  className={cn(
                    'mt-1 size-1.5 rounded-full',
                    practiced ? 'bg-primary' : 'bg-transparent',
                  )}
                />
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <h2 className="font-heading text-lg font-semibold">
          {dateLabel(selected, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </h2>
        {queries.some((q) => q.isPending) ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Loading practice…
          </p>
        ) : queries.some((q) => q.isError) ? (
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => queries.forEach((q) => void q.refetch())}
          >
            Retry calendar
          </Button>
        ) : counts.size === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No recorded practice.
          </p>
        ) : (
          <ul className="mt-3 divide-y">
            {[...counts].map(([id, n]) => (
              <li
                key={id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <Link
                  href={`/exercises/detail?id=${id}`}
                  className="hover:underline"
                >
                  {name(id)}
                </Link>
                {n > 1 && (
                  <span className="text-xs text-muted-foreground">×{n}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/history"
          className="mt-4 inline-block text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Forgot one? Record it in Past practice
        </Link>
      </section>
    </div>
  );
}
