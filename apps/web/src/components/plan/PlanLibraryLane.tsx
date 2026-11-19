'use client';

import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft,
  Dumbbell,
  Folder,
  ListChecks,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  PLAN_TYPE_LABEL,
  PlanCard,
  PlanCategoryButton,
  PlanEmptyState,
} from './PlanCard';
import { PlanDayMenu } from './PlanDayMenu';
import { useCollection, useCollections } from '@/hooks/useCollections';
import { useExercises } from '@/hooks/useExercises';
import { useSuggestedExercises } from '@/hooks/useSuggestedExercises';
import { useWorkout, useWorkouts } from '@/hooks/useWorkouts';
import type { PlanTargetType } from '@/lib/types';
import type { LeftView, Selected } from './PlanWorkspace';

function viewKey(view: LeftView) {
  if (view.kind === 'collection' || view.kind === 'workout')
    return `${view.kind}:${view.id}`;
  if (view.kind === 'search') return 'search';
  return view.kind;
}

function backTarget(view: LeftView): LeftView | null {
  if (view.kind === 'root') return null;
  if (view.kind === 'search') return view.previous;
  if (view.kind === 'collection') return { kind: 'collections' };
  if (view.kind === 'workout') return { kind: 'workouts' };
  return { kind: 'root' };
}

function DraggableRow({
  type,
  id,
  name,
  sublabel,
  days,
  selected,
  onSelect,
  onSchedule,
}: {
  type: PlanTargetType;
  id: string;
  name: string;
  sublabel?: string;
  days: string[];
  selected: boolean;
  onSelect: () => void;
  onSchedule: (date: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `library:${type}:${id}`,
      data: { source: 'library', type, targetId: id, name, sublabel },
    });
  return (
    <PlanCard
      type={type}
      name={name}
      sublabel={sublabel}
      selected={selected}
      dragHandleRef={setNodeRef}
      dragAttributes={attributes}
      dragListeners={listeners}
      isDragging={isDragging}
      style={
        transform ? { transform: CSS.Translate.toString(transform) } : undefined
      }
      onClick={onSelect}
      extraAction={
        <PlanDayMenu
          label={`Schedule ${name}`}
          days={days}
          onPick={onSchedule}
        />
      }
    />
  );
}

export function PlanLibraryLane({
  view,
  onViewChange,
  selected,
  onSelect,
  days,
  onSchedule,
}: {
  view: LeftView;
  onViewChange: (view: LeftView) => void;
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  days: string[];
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const positions = useRef<Record<string, number>>({});

  function navigate(next: LeftView) {
    if (scrollRef.current)
      positions.current[viewKey(view)] = scrollRef.current.scrollTop;
    onViewChange(next);
  }

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = positions.current[viewKey(view)] ?? 0;
    }
  }, [view]);

  const searchQuery = view.kind === 'search' ? view.query : '';

  function handleSearchChange(value: string) {
    if (value) {
      navigate({
        kind: 'search',
        query: value,
        previous: view.kind === 'search' ? view.previous : view,
      });
    } else if (view.kind === 'search') {
      navigate(view.previous);
    }
  }

  const back = backTarget(view);

  return (
    <div className="flex min-h-0 flex-col rounded-xl border bg-card">
      <div className="flex items-center gap-2 border-b p-3">
        {back && (
          <button
            type="button"
            onClick={() => navigate(back)}
            aria-label="Back"
            className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent"
          >
            <ArrowLeft className="size-4" />
          </button>
        )}
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search exercises, collections, workouts..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="h-8 pl-8 text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => handleSearchChange('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto p-2">
        {view.kind === 'root' && (
          <div className="flex flex-col gap-2">
            <PlanCategoryButton
              icon={Dumbbell}
              label="Suggested Exercises"
              description="Due, or behind your target"
              onClick={() => navigate({ kind: 'suggested' })}
            />
            <PlanCategoryButton
              icon={Folder}
              label="Collections"
              description="Browse your collections"
              onClick={() => navigate({ kind: 'collections' })}
            />
            <PlanCategoryButton
              icon={ListChecks}
              label="Workouts"
              description="Browse your workout templates"
              onClick={() => navigate({ kind: 'workouts' })}
            />
          </div>
        )}

        {view.kind === 'suggested' && (
          <SuggestedView
            days={days}
            selected={selected}
            onSelect={onSelect}
            onSchedule={onSchedule}
          />
        )}
        {view.kind === 'collections' && (
          <CollectionsListView
            days={days}
            selected={selected}
            onSelect={onSelect}
            onSchedule={onSchedule}
            onOpen={(id) => navigate({ kind: 'collection', id })}
          />
        )}
        {view.kind === 'collection' && (
          <CollectionDetailView
            id={view.id}
            days={days}
            selected={selected}
            onSelect={onSelect}
            onSchedule={onSchedule}
          />
        )}
        {view.kind === 'workouts' && (
          <WorkoutsListView
            days={days}
            selected={selected}
            onSelect={onSelect}
            onSchedule={onSchedule}
            onOpen={(id) => navigate({ kind: 'workout', id })}
          />
        )}
        {view.kind === 'workout' && (
          <WorkoutDetailView
            id={view.id}
            days={days}
            selected={selected}
            onSelect={onSelect}
            onSchedule={onSchedule}
          />
        )}
        {view.kind === 'search' && (
          <SearchView
            query={view.query}
            days={days}
            selected={selected}
            onSelect={onSelect}
            onSchedule={onSchedule}
          />
        )}
      </div>
    </div>
  );
}

function SuggestedView({
  days,
  selected,
  onSelect,
  onSchedule,
}: {
  days: string[];
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
}) {
  const { suggestions, isLoading, isError } = useSuggestedExercises();
  if (isLoading) return <RowSkeletons />;
  if (isError)
    return <PlanEmptyState>Could not load suggestions.</PlanEmptyState>;
  if (suggestions.length === 0)
    return <PlanEmptyState>Nothing suggested right now.</PlanEmptyState>;
  return (
    <div className="flex flex-col gap-1.5">
      {suggestions.map(({ exercise, reasons }) => (
        <DraggableRow
          key={exercise.id}
          type="exercise"
          id={exercise.id}
          name={exercise.name}
          sublabel={reasons.join(' · ')}
          days={days}
          selected={
            selected?.type === 'exercise' && selected.id === exercise.id
          }
          onSelect={() => onSelect('exercise', exercise.id)}
          onSchedule={(date) =>
            onSchedule('exercise', exercise.id, exercise.name, date)
          }
        />
      ))}
    </div>
  );
}

function CollectionsListView({
  days,
  selected,
  onSelect,
  onSchedule,
  onOpen,
}: {
  days: string[];
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
  onOpen: (id: string) => void;
}) {
  const { data, isLoading, isError } = useCollections();
  if (isLoading) return <RowSkeletons />;
  if (isError)
    return <PlanEmptyState>Could not load collections.</PlanEmptyState>;
  if (!data || data.length === 0)
    return <PlanEmptyState>No collections yet.</PlanEmptyState>;
  return (
    <div className="flex flex-col gap-1.5">
      {data.map((c) => (
        <DraggableRow
          key={c.id}
          type="collection"
          id={c.id}
          name={c.name}
          days={days}
          selected={selected?.type === 'collection' && selected.id === c.id}
          onSelect={() => {
            onSelect('collection', c.id);
            onOpen(c.id);
          }}
          onSchedule={(date) => onSchedule('collection', c.id, c.name, date)}
        />
      ))}
    </div>
  );
}

function CollectionDetailView({
  id,
  days,
  selected,
  onSelect,
  onSchedule,
}: {
  id: string;
  days: string[];
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
}) {
  const { data, isLoading, isError } = useCollection(id);
  if (isLoading) return <RowSkeletons />;
  if (isError || !data)
    return <PlanEmptyState>Collection not found.</PlanEmptyState>;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="px-1 pb-1">
        <p className="text-sm font-semibold">{data.name}</p>
        {data.description && (
          <p className="text-xs text-muted-foreground">{data.description}</p>
        )}
      </div>
      {(!data.exercises || data.exercises.length === 0) && (
        <PlanEmptyState>No exercises in this collection yet.</PlanEmptyState>
      )}
      {data.exercises?.map(({ exercise }) => (
        <DraggableRow
          key={exercise.id}
          type="exercise"
          id={exercise.id}
          name={exercise.name}
          days={days}
          selected={
            selected?.type === 'exercise' && selected.id === exercise.id
          }
          onSelect={() => onSelect('exercise', exercise.id)}
          onSchedule={(date) =>
            onSchedule('exercise', exercise.id, exercise.name, date)
          }
        />
      ))}
    </div>
  );
}

function WorkoutsListView({
  days,
  selected,
  onSelect,
  onSchedule,
  onOpen,
}: {
  days: string[];
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
  onOpen: (id: string) => void;
}) {
  const { data, isLoading, isError } = useWorkouts();
  if (isLoading) return <RowSkeletons />;
  if (isError) return <PlanEmptyState>Could not load workouts.</PlanEmptyState>;
  if (!data || data.length === 0)
    return <PlanEmptyState>No workouts yet.</PlanEmptyState>;
  return (
    <div className="flex flex-col gap-1.5">
      {data.map((w) => (
        <DraggableRow
          key={w.id}
          type="workout"
          id={w.id}
          name={w.name}
          sublabel={
            w._count
              ? `${w._count.exercises} exercise${w._count.exercises === 1 ? '' : 's'}`
              : undefined
          }
          days={days}
          selected={selected?.type === 'workout' && selected.id === w.id}
          onSelect={() => {
            onSelect('workout', w.id);
            onOpen(w.id);
          }}
          onSchedule={(date) => onSchedule('workout', w.id, w.name, date)}
        />
      ))}
    </div>
  );
}

function WorkoutDetailView({
  id,
  days,
  selected,
  onSelect,
  onSchedule,
}: {
  id: string;
  days: string[];
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
}) {
  const { data, isLoading, isError } = useWorkout(id);
  if (isLoading) return <RowSkeletons />;
  if (isError || !data)
    return <PlanEmptyState>Workout not found.</PlanEmptyState>;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="px-1 pb-1">
        <p className="text-sm font-semibold">{data.name}</p>
        {data.description && (
          <p className="text-xs text-muted-foreground">{data.description}</p>
        )}
      </div>
      {(!data.exercises || data.exercises.length === 0) && (
        <PlanEmptyState>No exercises in this workout yet.</PlanEmptyState>
      )}
      {data.exercises?.map(({ exercise }) => (
        <DraggableRow
          key={exercise.id}
          type="exercise"
          id={exercise.id}
          name={exercise.name}
          days={days}
          selected={
            selected?.type === 'exercise' && selected.id === exercise.id
          }
          onSelect={() => onSelect('exercise', exercise.id)}
          onSchedule={(date) =>
            onSchedule('exercise', exercise.id, exercise.name, date)
          }
        />
      ))}
    </div>
  );
}

function SearchView({
  query,
  days,
  selected,
  onSelect,
  onSchedule,
}: {
  query: string;
  days: string[];
  selected: Selected | null;
  onSelect: (type: PlanTargetType, id: string) => void;
  onSchedule: (
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) => void;
}) {
  const exercises = useExercises(query || undefined);
  const collections = useCollections();
  const workouts = useWorkouts();

  const q = query.trim().toLowerCase();
  const matchedCollections = (collections.data ?? []).filter((c) =>
    c.name.toLowerCase().includes(q),
  );
  const matchedWorkouts = (workouts.data ?? []).filter((w) =>
    w.name.toLowerCase().includes(q),
  );

  const isLoading =
    exercises.isLoading || collections.isLoading || workouts.isLoading;
  if (isLoading) return <RowSkeletons />;

  const results = [
    ...(exercises.data ?? []).map((e) => ({
      type: 'exercise' as const,
      id: e.id,
      name: e.name,
    })),
    ...matchedCollections.map((c) => ({
      type: 'collection' as const,
      id: c.id,
      name: c.name,
    })),
    ...matchedWorkouts.map((w) => ({
      type: 'workout' as const,
      id: w.id,
      name: w.name,
    })),
  ];

  if (results.length === 0)
    return (
      <PlanEmptyState>No matches for &ldquo;{query}&rdquo;.</PlanEmptyState>
    );

  return (
    <div className="flex flex-col gap-1.5">
      {results.map((r) => (
        <DraggableRow
          key={`${r.type}:${r.id}`}
          type={r.type}
          id={r.id}
          name={r.name}
          sublabel={PLAN_TYPE_LABEL[r.type]}
          days={days}
          selected={selected?.type === r.type && selected.id === r.id}
          onSelect={() => onSelect(r.type, r.id)}
          onSchedule={(date) => onSchedule(r.type, r.id, r.name, date)}
        />
      ))}
    </div>
  );
}

function RowSkeletons() {
  return (
    <div className="flex flex-col gap-1.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-10 rounded-lg" />
      ))}
    </div>
  );
}
