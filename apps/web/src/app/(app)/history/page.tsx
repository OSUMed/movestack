'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useCollections } from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { usePracticeHistory } from '@/hooks/usePracticeHistory';
import {
  dateLabel,
  localToday,
  mondayOf,
  shiftDate,
  weekDates,
  weekLabel,
} from '@/lib/practiceHistory';
import { cn } from '@/lib/utils';

/**
 * Log past exercises (mobile's Past practice): a week of squares per exercise. Click an empty
 * square to record practice on that day; a filled square offers to log
 * another or remove one record. Future days are disabled.
 */
export default function PastPracticePage() {
  const today = localToday();
  const [week, setWeek] = useState(() => mondayOf(today));
  const [search, setSearch] = useState('');
  const [collectionId, setCollectionId] = useState<string | null>(null);
  const exercises = useExercises();
  const collections = useCollections();
  const history = usePracticeHistory(week);
  const days = weekDates(week);

  const memberIds = useMemo(() => {
    const c = collections.data?.find((x) => x.id === collectionId);
    return c ? new Set((c.exercises ?? []).map((m) => m.exerciseId)) : null;
  }, [collections.data, collectionId]);

  const rows = (exercises.data ?? [])
    .filter((e) => e.name.toLowerCase().includes(search.trim().toLowerCase()))
    .filter((e) => !memberIds || memberIds.has(e.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const chips = (collections.data ?? []).filter(
    (c) => !c.sleeping && (c.exercises?.length ?? 0) > 0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl">Log past exercises</h1>
        <p className="text-sm text-muted-foreground">
          Add exercises you did on earlier days.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          aria-label="Find an exercise"
          placeholder="Find an exercise"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous week"
            onClick={() => setWeek(shiftDate(week, -7))}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-40 text-center text-sm font-medium">
            {weekLabel(week)}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next week"
            disabled={shiftDate(week, 7) > today}
            onClick={() => setWeek(shiftDate(week, 7))}
          >
            <ChevronRight className="size-4" />
          </Button>
          {week !== mondayOf(today) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setWeek(mondayOf(today))}
            >
              This week
            </Button>
          )}
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[{ id: null, name: 'All' }, ...chips].map((c) => (
            <Button
              key={c.id ?? 'all'}
              size="sm"
              variant={collectionId === c.id ? 'default' : 'outline'}
              className="rounded-full"
              onClick={() => setCollectionId(c.id)}
            >
              {c.name}
            </Button>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b">
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                Exercise
              </th>
              {days.map((d) => (
                <th
                  key={d}
                  className={cn(
                    'w-16 px-1 py-3 text-center font-medium',
                    d === today ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  <div className="text-xs">
                    {dateLabel(d, { weekday: 'short' })}
                  </div>
                  <div className="text-base">{Number(d.slice(8))}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((exercise) => (
              <tr key={exercise.id} className="border-b last:border-0">
                <td className="px-4 py-2 font-medium">{exercise.name}</td>
                {days.map((date) => {
                  const logs = history.logs.filter(
                    (l) => l.exerciseId === exercise.id && l.date === date,
                  );
                  const label = `${exercise.name}, ${dateLabel(date, { weekday: 'long', month: 'long', day: 'numeric' })}`;
                  if (date > today)
                    return (
                      <td key={date} className="px-1 py-2 text-center">
                        <span
                          aria-label={`${label}, future date`}
                          className="mx-auto block size-10 rounded-lg border border-dashed opacity-40"
                        />
                      </td>
                    );
                  if (logs.length === 0)
                    return (
                      <td key={date} className="px-1 py-2 text-center">
                        <button
                          type="button"
                          aria-label={`${label}, 0 practices. Record practice`}
                          onClick={() => void history.add(exercise.id, date)}
                          className="mx-auto flex size-10 items-center justify-center rounded-lg border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          <Plus className="size-4" />
                        </button>
                      </td>
                    );
                  return (
                    <td key={date} className="px-1 py-2 text-center">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <button
                              type="button"
                              aria-label={`${label}, ${logs.length} ${logs.length === 1 ? 'practice' : 'practices'}`}
                              className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground"
                            />
                          }
                        >
                          {logs.length > 1 ? (
                            <span className="font-semibold">{logs.length}</span>
                          ) : (
                            <Check className="size-4" />
                          )}
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem
                            onClick={() => void history.add(exercise.id, date)}
                          >
                            Log another
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              void history.remove(logs[logs.length - 1])
                            }
                          >
                            Remove one record
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  );
                })}
              </tr>
            ))}
            {rows.length === 0 && !exercises.isLoading && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-muted-foreground"
                >
                  No exercises match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
