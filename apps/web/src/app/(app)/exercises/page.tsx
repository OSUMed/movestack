'use client';

import { Plus, Search, LayoutGrid, List } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExerciseCard } from '@/components/exercises/ExerciseCard';
import { ExerciseFormDialog } from '@/components/exercises/ExerciseFormDialog';
import { useExercises } from '@/hooks/useExercises';

const FILTERS = ['all', 'beginner', 'intermediate', 'advanced'] as const;

export default function ExercisesPage() {
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const { data, isLoading, isError } = useExercises(search || undefined);

  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (ex) => filter === 'all' || ex.metadata.difficulty === filter,
      ),
    [data, filter],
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
              <Link
                className="flex items-center justify-between gap-3 p-4 hover:bg-accent"
                href={`/exercises/detail?id=${exercise.id}`}
              >
                <span className="font-medium">{exercise.name}</span>
                <span className="text-sm capitalize text-muted-foreground">
                  {exercise.metadata.difficulty}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((exercise) => (
            <ExerciseCard key={exercise.id} exercise={exercise} />
          ))}
        </div>
      )}
    </div>
  );
}
