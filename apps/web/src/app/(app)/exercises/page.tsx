'use client';

import { Plus, Search, LayoutGrid, List } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExerciseCard } from '@/components/exercises/ExerciseCard';
import { ExerciseFormDialog } from '@/components/exercises/ExerciseFormDialog';
import { useExercises } from '@/hooks/useExercises';

import { usePractice } from '@/hooks/usePractice';
import { PracticeControls } from '@/components/practice/PracticeControls';
import { toast } from 'sonner';

const FILTERS = ['all', 'beginner', 'intermediate', 'advanced'] as const;
const STATUS_FILTERS = ['all', 'due', 'attention14', 'attention28'] as const;
const STATUS_FILTER_LABELS: Record<(typeof STATUS_FILTERS)[number], string> = {
  all: 'All exercises',
  due: 'Due today',
  attention14: 'Needs attention - 14 days',
  attention28: 'Needs attention - 28 days',
};

export default function ExercisesPage() {
  const practice = usePractice();
  const [selected, setSelected] = useState<string[]>([]);
  const anchor = useRef<string | null>(null);
  const [sort, setSort] = useState('priority');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [statusFilter, setStatusFilter] =
    useState<(typeof STATUS_FILTERS)[number]>('all');
  const { data, isLoading, isError } = useExercises(search || undefined);

  const filtered = useMemo(
    () =>
      (data ?? [])
        .filter((ex) => filter === 'all' || ex.metadata.difficulty === filter)
        .filter((ex) => {
          if (statusFilter === 'all') return true;
          const s = practice.stats.data?.find((s) => s.exerciseId === ex.id);
          if (!s) return false;
          if (statusFilter === 'due') return s.dueToday;
          if (statusFilter === 'attention14')
            return s.status14 === 'needs_attention';
          return s.status28 === 'needs_attention';
        })
        .sort((a, b) => {
          const sa = practice.stats.data?.find((s) => s.exerciseId === a.id),
            sb = practice.stats.data?.find((s) => s.exerciseId === b.id);
          if (sort === 'name') return a.name.localeCompare(b.name);
          if (sort === 'recent' || sort === 'least') {
            const delta =
              Date.parse(sa?.latest ?? '1970-01-01') -
              Date.parse(sb?.latest ?? '1970-01-01');
            return sort === 'recent' ? -delta : delta;
          }
          if (sort === 'behind14') {
            // How far under the 14-day target each exercise is - a plain
            // deficit, not a weighted score. Exercises with no target (null
            // expected14) sort last; they're never "behind".
            const deficit = (s?: typeof sa) =>
              s?.expected14 == null ? -Infinity : s.expected14 - s.days14;
            const delta = deficit(sb) - deficit(sa);
            if (delta !== 0) return delta;
          }
          if (sort === 'target') {
            const belowA =
                a.targetPerWeek > 0 && (sa?.weekCount ?? 0) < a.targetPerWeek,
              belowB =
                b.targetPerWeek > 0 && (sb?.weekCount ?? 0) < b.targetPerWeek;
            if (belowA !== belowB) return Number(belowB) - Number(belowA);
          }
          return b.priority - a.priority || a.name.localeCompare(b.name);
        }),
    [data, filter, statusFilter, sort, practice.stats.data],
  );

  function select(id: string, shift: boolean) {
    const start = filtered.findIndex((e) => e.id === anchor.current),
      end = filtered.findIndex((e) => e.id === id);
    const ids =
      shift && start >= 0
        ? filtered
            .slice(Math.min(start, end), Math.max(start, end) + 1)
            .map((e) => e.id)
        : [id];
    setSelected((prev) =>
      shift
        ? [...new Set([...prev, ...ids])]
        : prev.includes(id)
          ? prev.filter((x) => x !== id)
          : [...prev, id],
    );
    anchor.current = id;
  }
  const checkbox = (id: string, name: string) => (
    <label className="flex items-center gap-2 p-3 text-xs">
      <input
        type="checkbox"
        aria-label={`Select ${name}`}
        checked={selected.includes(id)}
        onChange={() => {}}
        onClick={(e) => select(id, e.shiftKey)}
      />{' '}
      Select
    </label>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Exercises</h1>
          <p className="text-sm text-muted-foreground">
            Your personal exercise library
          </p>
        </div>
        <ExerciseFormDialog
          trigger={
            <Button>
              <Plus /> Add Exercise
            </Button>
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search exercises..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Tabs
          value={filter}
          onValueChange={(v) => setFilter(v as typeof filter)}
        >
          <TabsList>
            {FILTERS.map((f) => (
              <TabsTrigger key={f} value={f} className="capitalize">
                {f}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex gap-1" aria-label="Exercise view">
          <Button
            variant={view === 'grid' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
          >
            <LayoutGrid />
          </Button>
          <Button
            variant={view === 'list' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <List />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label>
          Status{' '}
          <select
            className="rounded border bg-background p-2"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as typeof statusFilter)
            }
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f} value={f}>
                {STATUS_FILTER_LABELS[f]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort{' '}
          <select
            className="rounded border bg-background p-2"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="priority">Priority</option>
            <option value="behind14">Most behind target (14 days)</option>
            <option value="target">Below weekly target</option>
            <option value="recent">Most recently practiced</option>
            <option value="least">Least recently practiced</option>
            <option value="name">Name</option>
          </select>
        </label>
        <Button
          variant="outline"
          onClick={() => setSelected(filtered.map((e) => e.id))}
        >
          Select all filtered
        </Button>
      </div>
      {sort === 'target' && (
        <p className="text-sm text-muted-foreground">
          Below this week&apos;s target first, then priority. Weeks start
          Monday; target 0 is excluded.
        </p>
      )}
      {(practice.stats.isError || practice.today.isError) && (
        <p role="alert">Practice data could not be loaded. Refresh to retry.</p>
      )}
      {selected.length > 0 && (
        <div className="fixed inset-x-3 bottom-20 z-20 md:left-60 md:bottom-4 flex flex-wrap items-center gap-2 rounded border bg-background p-3">
          <span>{selected.length} selected</span>
          <Button
            disabled={practice.add.isPending}
            onClick={async () => {
              try {
                await practice.add.mutateAsync(selected);
                toast.success('Added to Today');
                setSelected([]);
              } catch {
                toast.error('Could not schedule exercises');
              }
            }}
          >
            Add to Today
          </Button>
          <Button
            disabled={practice.complete.isPending}
            onClick={async () => {
              try {
                await practice.complete.mutateAsync({
                  exerciseIds: selected,
                  requestId: crypto.randomUUID(),
                });
                toast.success('Practice recorded');
                setSelected([]);
              } catch {
                toast.error('Could not record practice');
              }
            }}
          >
            Just Did It
          </Button>
          <Button variant="ghost" onClick={() => setSelected([])}>
            Clear
          </Button>
        </div>
      )}
      {isError && <p className="text-destructive">Failed to load exercises.</p>}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/5] rounded-lg" />
          ))}
        </div>
      ) : isError ? null : filtered.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          {search || filter !== 'all'
            ? 'No exercises match.'
            : 'No exercises yet - add your first one.'}
        </p>
      ) : view === 'list' ? (
        <ul className="divide-y rounded-md border">
          {filtered.map((exercise) => (
            <li key={exercise.id}>
              {checkbox(exercise.id, exercise.name)}
              <Link
                className="flex items-center justify-between gap-3 p-4 hover:bg-accent"
                href={`/exercises/detail?id=${exercise.id}`}
              >
                <span className="font-medium">{exercise.name}</span>
                <span className="text-sm capitalize text-muted-foreground">
                  {exercise.metadata.difficulty}
                </span>
              </Link>
              <PracticeControls exercise={exercise} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((exercise) => (
            <div key={exercise.id} className="rounded-lg border">
              {checkbox(exercise.id, exercise.name)}
              <ExerciseCard exercise={exercise} />
              <PracticeControls exercise={exercise} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
