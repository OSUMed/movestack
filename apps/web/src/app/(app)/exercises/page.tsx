'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronRight,
  ListChecks,
  ListPlus,
  ListX,
  Plus,
  Search,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Suspense,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { CollectionFilters } from '@/components/exercises/CollectionFilters';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { QuickAddExercise } from '@/components/exercises/QuickAddExercise';
import { StarterGuideCard } from '@/components/onboarding/StarterGuideCard';
import { ExerciseAdherenceBar } from '@/components/practice/MoveStackProgress';
import { celebrateCompletion, originFromEvent } from '@/lib/celebrate';
import { useExercises } from '@/hooks/useExercises';
import { useCollections } from '@/hooks/useCollections';
import {
  FOUNDATIONS_FILTER,
  inFoundations,
  isFoundation,
} from '@/lib/foundations';
import { useOnboardingStatus, useStarterGuide } from '@/hooks/useOnboarding';
import { usePractice, type PracticeStatus } from '@/hooks/usePractice';
import {
  STATUS_FILTERS,
  STATUS_FILTER_LABELS,
  SORTS,
  UNCATEGORIZED,
  adherence14 as adherenceOf,
  collectionsIn,
  filterExercises,
  groupByCollection,
  secondaryLine,
  sortExercises as sortBy,
  statsLookup,
  type SortKey,
  type StatusFilter,
} from '@/lib/exerciseLibrary';
import type { Exercise } from '@/lib/types';
import { ignoreShortcut } from '@/lib/keyboard-shortcuts';
import { cn } from '@/lib/utils';
import { useFocusStore } from '@/stores/focusStore';

const STATUS_DOT: Record<PracticeStatus, string> = {
  on_track: 'bg-primary',
  needs_attention: 'bg-warm-accent',
  no_target: 'bg-muted-foreground/40',
  not_started: 'bg-muted-foreground/40',
};
function StarterGuideBanner() {
  const { data: onboarding } = useOnboardingStatus();
  const { data: guide } = useStarterGuide();
  const [open, setOpen] = useState(false);

  if (!onboarding?.starterLibrarySeeded || !guide) return null;

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-md border border-achievement/30 bg-achievement/10"
    >
      <CollapsibleTrigger
        render={<button type="button" />}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium hover:bg-achievement/15"
      >
        <ChevronRight
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-90',
          )}
        />
        Starter Guide
        <span className="font-normal text-muted-foreground">
          Learn a movement. Try it. Make it your own.
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-achievement/30 p-3 pt-3">
        <StarterGuideCard guide={guide} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function ExercisesPageContent() {
  const practice = usePractice();
  const [quickAdd, setQuickAdd] = useState(false);
  const [quickAddMounted, setQuickAddMounted] = useState(false);
  const [newId, setNewId] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const basketIds = useFocusStore((s) => s.basketIds);
  const addToBasket = useFocusStore((s) => s.addToBasket);
  const removeFromBasket = useFocusStore((s) => s.removeFromBasket);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const anchor = useRef<string | null>(null);
  const [sort, setSort] = useState<SortKey>('priority');
  const [search, setSearch] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null,
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const { data, isLoading, isError } = useExercises(search || undefined);

  // Deep links from the Starter Guide / product tour: `?collection=<id>`
  // pre-selects a filter, `?select=1` opens Select mode so the user picks
  // exercises themselves (for Add to Today / Add to Focus Basket) rather
  // than anything being scheduled automatically. Applied once on mount.
  const searchParams = useSearchParams();
  const appliedDeepLink = useRef(false);
  useEffect(() => {
    if (appliedDeepLink.current) return;
    appliedDeepLink.current = true;
    const collection = searchParams.get('collection');
    if (collection) setSelectedCollection(collection);
    if (searchParams.get('select') === '1') setSelectMode(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // As on mobile, a "Foundations" pill leads the collection filters once the
  // pack is installed; it reuses the single collection filter slot.
  const allCollections = useCollections();
  const foundationIds = useMemo(
    () =>
      new Set(
        (allCollections.data ?? []).filter(isFoundation).map((c) => c.id),
      ),
    [allCollections.data],
  );
  const collections = useMemo(
    () => [
      ...(foundationIds.size > 0
        ? [{ id: FOUNDATIONS_FILTER, name: 'Foundations' }]
        : []),
      ...collectionsIn(data),
    ],
    [data, foundationIds],
  );
  const foundationsOn =
    selectedCollection === FOUNDATIONS_FILTER && foundationIds.size > 0;

  // null until the user manually expands/collapses a group - until then the
  // first group (alphabetically) is expanded by default.
  const [expanded, setExpanded] = useState<Set<string> | null>(null);

  const stat = useMemo(
    () => statsLookup(practice.stats.data),
    [practice.stats.data],
  );
  const sortExercises = useMemo(
    () => (list: Exercise[]) => sortBy(list, sort, stat),
    [sort, stat],
  );

  // Search and difficulty/status filters only - not sorted yet, and not yet
  // split into collection groups. The server already applies `search`.
  const filteredBase = useMemo(
    () =>
      filterExercises(
        foundationsOn ? inFoundations(data ?? [], foundationIds) : (data ?? []),
        {
          collectionId:
            selectedCollection === FOUNDATIONS_FILTER
              ? null
              : selectedCollection,
          status: statusFilter,
        },
        stat,
      ),
    [
      data,
      selectedCollection,
      statusFilter,
      stat,
      foundationsOn,
      foundationIds,
    ],
  );

  const groups = useMemo(
    () => groupByCollection(filteredBase, sortExercises),
    [filteredBase, sortExercises],
  );

  // The user's own expand/collapse choices, independent of search. Falls
  // back to "first group only" until they touch a group themselves.
  const baseExpanded = useMemo(
    () => expanded ?? new Set(groups.length > 0 ? [groups[0].key] : []),
    [expanded, groups],
  );
  // While searching, every remaining group already matches (the server did
  // the filtering), so reveal them all without touching `expanded` - it's
  // restored automatically once the search is cleared.
  const effectiveExpanded = useMemo(
    () => (search ? new Set(groups.map((g) => g.key)) : baseExpanded),
    [search, groups, baseExpanded],
  );

  function toggleGroup(key: string) {
    const next = new Set(baseExpanded);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpanded(next);
  }

  // Flattened, visible (expanded groups only) order - what shift-click range
  // selection actually operates on.
  const visibleOrder = useMemo(
    () =>
      groups
        .filter((g) => effectiveExpanded.has(g.key))
        .flatMap((g) => g.exercises.map((e) => e.id)),
    [groups, effectiveExpanded],
  );
  // All currently filtered exercises, regardless of collapse state - what
  // "Select all filtered" selects.
  const allFilteredIds = useMemo(
    () => filteredBase.map((e) => e.id),
    [filteredBase],
  );

  // Shift merges the anchor-to-here range into the existing selection;
  // otherwise this toggles just the one id. That's the whole rule both for
  // the explicit checkboxes in Select mode and for Cmd/Ctrl(+Shift)+click
  // on the exercise link while just browsing - entering Select mode on
  // first use is the only thing that differs between those two triggers.
  function toggleSelect(id: string, shift: boolean) {
    if (!selectMode) setSelectMode(true);
    const start = visibleOrder.indexOf(anchor.current ?? ''),
      end = visibleOrder.indexOf(id);
    const ids =
      shift && start >= 0 && end >= 0
        ? visibleOrder.slice(Math.min(start, end), Math.max(start, end) + 1)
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

  async function addSelectedToToday() {
    if (!selected.length || practice.add.isPending) return;
    try {
      await practice.add.mutateAsync(selected);
      toast.success('Added to Today');
      setSelected([]);
    } catch {
      toast.error('Could not schedule exercises');
    }
  }
  function addSelectedToFocus() {
    if (!selected.length) return;
    selected.forEach(addToBasket);
    toast.success('Added to Focus Basket');
    setSelected([]);
  }
  async function logSelectedPractice(origin?: { x: number; y: number }) {
    if (!selected.length || practice.complete.isPending) return;
    try {
      await practice.complete.mutateAsync({
        exerciseIds: selected,
        requestId: crypto.randomUUID(),
      });
      celebrateCompletion(origin);
      toast.success('Practice recorded');
      setSelected([]);
    } catch {
      toast.error('Could not record practice');
    }
  }
  const onSelectionKey = useEffectEvent((e: KeyboardEvent) => {
    if (ignoreShortcut(e) || !selectMode) return;
    const key = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && key === 'a') {
      e.preventDefault();
      setSelected(allFilteredIds);
    } else if (key === 'escape' && selected.length) {
      setSelected([]);
      setSelectMode(false);
    } else if (selected.length && !e.altKey && !e.shiftKey) {
      if ((e.metaKey || e.ctrlKey) && key === 'enter') {
        e.preventDefault();
        void logSelectedPractice();
      } else if (!e.metaKey && !e.ctrlKey && key === 't') {
        e.preventDefault();
        void addSelectedToToday();
      } else if (!e.metaKey && !e.ctrlKey && key === 'f') {
        e.preventDefault();
        addSelectedToFocus();
      }
    }
  });
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => onSelectionKey(e);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  async function justDidIt(id: string, origin?: { x: number; y: number }) {
    try {
      const logs = await practice.complete.mutateAsync({
        exerciseIds: [id],
        requestId: crypto.randomUUID(),
      });
      celebrateCompletion(origin);
      toast.success('Practice recorded', {
        action: logs[0]
          ? {
              label: 'Undo',
              onClick: () =>
                practice.undo.mutate(logs[0].id, {
                  onError: () => toast.error('Could not undo'),
                }),
            }
          : undefined,
      });
    } catch {
      toast.error('Could not record practice.');
    }
  }

  function ExerciseRow({
    exercise,
    tourTarget,
  }: {
    exercise: Exercise;
    tourTarget?: boolean;
  }) {
    const stats = practice.stats.data?.find(
      (s) => s.exerciseId === exercise.id,
    );
    const inFocusBasket = basketIds.includes(exercise.id);
    const adherence14 = adherenceOf(stats);
    const content = (
      <>
        {selectMode && (
          <input
            type="checkbox"
            aria-label={`Select ${exercise.name}`}
            checked={selected.includes(exercise.id)}
            onChange={() => {}}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleSelect(exercise.id, e.shiftKey);
            }}
            className="size-4 shrink-0"
          />
        )}
        {stats?.status14 && (
          <span
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              STATUS_DOT[stats.status14],
            )}
            aria-hidden
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{exercise.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {secondaryLine(stats)}
          </p>
          {adherence14 !== null && (
            <ExerciseAdherenceBar
              value={adherence14}
              label="14-day adherence"
              className="mt-1.5 max-w-xs"
            />
          )}
        </div>
      </>
    );
    const rowClass =
      'group flex min-h-[60px] items-center gap-3 border-b px-3 py-2.5 last:border-b-0 transition-colors hover:bg-accent/50';

    return (
      <div
        data-tour={tourTarget ? 'tour-focus' : undefined}
        className="flex items-center"
      >
        {selectMode ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.995 }}
            onClick={() => toggleSelect(exercise.id, false)}
            className={cn(rowClass, 'min-w-0 flex-1 text-left')}
          >
            {content}
          </motion.button>
        ) : (
          <motion.div whileTap={{ scale: 0.995 }} className="min-w-0 flex-1">
            <Link
              href={`/exercises/detail?id=${exercise.id}`}
              onClick={(e) => {
                // Modifier-key selection without leaving the page: Cmd/Ctrl
                // toggles this row, Shift extends the range from the
                // anchor, and Cmd/Ctrl+Shift does both (merges the range in
                // rather than replacing). A plain click still navigates.
                if (e.metaKey || e.ctrlKey || e.shiftKey) {
                  e.preventDefault();
                  toggleSelect(exercise.id, e.shiftKey);
                }
              }}
              className={cn(rowClass, 'flex-1')}
            >
              {content}
            </Link>
          </motion.div>
        )}
        {!selectMode && (
          // Always visible by default (touch devices, including tablets at
          // md+ width with no hover capability). Only devices that actually
          // support hover get the hover-reveal treatment, via a real
          // hover-capability media query rather than a viewport breakpoint -
          // a touch tablet at desktop width must never lose these to a
          // hover it can't perform.
          <div className="mr-2 flex items-center gap-1 opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100">
            <motion.div whileTap={{ scale: 0.92 }}>
              <Button
                size="sm"
                variant="ghost"
                className="size-11 p-0"
                aria-label={
                  inFocusBasket
                    ? `Remove ${exercise.name} from Focus Basket`
                    : `Add ${exercise.name} to Focus Basket`
                }
                onClick={() =>
                  inFocusBasket
                    ? removeFromBasket(exercise.id)
                    : addToBasket(exercise.id)
                }
              >
                {inFocusBasket ? (
                  <ListX className="size-4" />
                ) : (
                  <ListPlus className="size-4" />
                )}
              </Button>
            </motion.div>
            <motion.div whileTap={{ scale: 0.92 }}>
              <Button
                size="sm"
                variant="ghost"
                className="min-h-11 px-3"
                disabled={practice.complete.isPending}
                onClick={(e) => void justDidIt(exercise.id, originFromEvent(e))}
              >
                Just Did It
              </Button>
            </motion.div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Pinned to the top of the scrollable page so filters stay visible
       * while scrolling a long exercise list. Extends edge-to-edge via
       * negative margins that cancel AppShell's main padding, then
       * reapplies that padding internally. */}
      <div className="sticky top-0 z-10 -mx-4 flex flex-col gap-4 border-b bg-background px-4 pt-4 pb-4 md:-mx-6 md:px-6 md:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-semibold">Exercises</h1>
            <p className="text-sm text-muted-foreground">
              Your personal exercise library
            </p>
          </div>
          <Button
            aria-expanded={quickAdd}
            aria-controls="quick-add"
            onClick={() => {
              setQuickAddMounted(true);
              setQuickAdd((v) => !v);
            }}
          >
            <Plus /> {quickAdd ? 'Close Quick Add' : 'Add Exercise'}
          </Button>
        </div>

        <div
          data-tour="tour-exercises"
          className="flex flex-wrap items-center gap-3"
        >
          <div className="relative max-w-xs flex-1">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search exercises..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
          <Button
            variant={selectMode ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => {
              setSelectMode((v) => !v);
              setSelected([]);
            }}
          >
            <ListChecks /> {selectMode ? 'Done selecting' : 'Select'}
          </Button>
        </div>

        {collections.length > 0 && (
          <CollectionFilters
            collections={collections}
            selected={selectedCollection}
            onSelect={setSelectedCollection}
          />
        )}

        <div className="flex flex-wrap items-center gap-3">
          <label className="min-w-0 max-w-full text-sm">
            Status{' '}
            <select
              className="max-w-full rounded border bg-background p-2"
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
          <label className="min-w-0 max-w-full text-sm">
            Sort{' '}
            <select
              className="max-w-full rounded border bg-background p-2"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {selectMode && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelected(allFilteredIds)}
            >
              Select all filtered
            </Button>
          )}
        </div>
      </div>

      <StarterGuideBanner />

      <div>
        {quickAddMounted && (
          <QuickAddExercise
            active={quickAdd}
            onAdded={(exercise) => {
              setNewId(exercise.id);
              setSearch('');
              setSelectedCollection(null);
              setStatusFilter('all');
              setExpanded(
                new Set([
                  ...groups.map((g) => g.key),
                  ...(exercise.collectionExercises?.map(
                    (c) => c.collection.id,
                  ) ?? []),
                  UNCATEGORIZED,
                ]),
              );
            }}
          />
        )}
      </div>

      {(practice.stats.isError || practice.today.isError) && (
        <p role="alert">Practice data could not be loaded. Refresh to retry.</p>
      )}
      {isError && <p className="text-destructive">Failed to load exercises.</p>}

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[60px] rounded-md" />
          ))}
        </div>
      ) : isError ? null : filteredBase.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          {search || selectedCollection || statusFilter !== 'all'
            ? 'No exercises match.'
            : 'No exercises yet - add your first one.'}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {groups.map((group, groupIndex) => (
            <Collapsible
              key={group.key}
              open={effectiveExpanded.has(group.key)}
              onOpenChange={() => toggleGroup(group.key)}
              className="rounded-md border"
            >
              <CollapsibleTrigger
                render={<button type="button" />}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left font-medium hover:bg-accent/50"
              >
                <ChevronRight
                  className={cn(
                    'size-4 shrink-0 text-muted-foreground transition-transform',
                    effectiveExpanded.has(group.key) && 'rotate-90',
                  )}
                />
                {group.name}
                <span className="text-sm font-normal text-muted-foreground">
                  ({group.exercises.length})
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent className="border-t">
                {group.exercises.map((exercise, exerciseIndex) => (
                  <motion.div
                    key={
                      exercise.id === newId ? `${exercise.id}-new` : exercise.id
                    }
                    layout={!reduced}
                    initial={
                      exercise.id === newId
                        ? { opacity: 0, y: reduced ? 0 : 8 }
                        : false
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 400, damping: 32 }
                    }
                  >
                    <ExerciseRow
                      exercise={exercise}
                      tourTarget={groupIndex === 0 && exerciseIndex === 0}
                    />
                  </motion.div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      )}

      <AnimatePresence>
        {selectMode && selected.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="fixed inset-x-3 bottom-20 z-20 flex flex-wrap items-center gap-2 rounded-xl border bg-background p-3 shadow-lg md:bottom-4 md:left-60"
          >
            <span className="text-sm font-medium">
              {selected.length} selected
            </span>
            <Button
              size="sm"
              disabled={practice.add.isPending}
              onClick={() => void addSelectedToToday()}
            >
              Add to Today{' '}
              <kbd className="hidden rounded border px-1 text-[10px] md:inline">
                T
              </kbd>
            </Button>
            <Button size="sm" variant="outline" onClick={addSelectedToFocus}>
              Add to Focus Basket{' '}
              <kbd className="hidden rounded border px-1 text-[10px] md:inline">
                F
              </kbd>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={practice.complete.isPending}
              onClick={(e) => void logSelectedPractice(originFromEvent(e))}
            >
              Log Practice{' '}
              <kbd className="hidden rounded border px-1 text-[10px] md:inline">
                ⌘/Ctrl ↵
              </kbd>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
              <X /> Clear
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ExercisesPage() {
  return (
    <Suspense>
      <ExercisesPageContent />
    </Suspense>
  );
}
