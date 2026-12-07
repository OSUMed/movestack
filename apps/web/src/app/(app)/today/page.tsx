'use client';
import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  Reorder,
  motion,
  useDragControls,
  useReducedMotion,
} from 'motion/react';
import Link from 'next/link';
import { toast } from 'sonner';
import { GripVertical, ListPlus, ListX } from 'lucide-react';
import { ActionGroup } from '@/components/ui/action-group';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AnimatedNumber,
  TodayProgress,
} from '@/components/practice/MoveStackProgress';
import { DayPanel } from '@/components/day/DayPanel';
import { EmptyTodayIllustration } from '@/components/practice/EmptyToday';
import { FocusHeroIllustration } from '@/components/focus/FocusHeroIllustration';
import {
  celebrateCompletion,
  celebrateMilestone,
  originFromEvent,
} from '@/lib/celebrate';
import { useCollectionProgress } from '@/hooks/useCollections';
import { useDay } from '@/hooks/useDay';
import { useExercises } from '@/hooks/useExercises';
import { weekGoals } from '@/lib/day';
import { localDate, usePractice, type TodayItem } from '@/hooks/usePractice';
import { useSuggestedExercises } from '@/hooks/useSuggestedExercises';
import { useFoundationsOverview } from '@/hooks/useFoundations';
import { FoundationWorkouts } from '@/components/foundations/FoundationWorkouts';
import { workoutSuggestions } from '@/lib/foundations';
import { useFocusStore } from '@/stores/focusStore';

function TodayRow({
  item,
  p,
  completedCount,
  totalCount,
  onDragEnd,
  onMove,
  onReachFull,
}: {
  item: TodayItem;
  p: ReturnType<typeof usePractice>;
  completedCount: number;
  totalCount: number;
  onReachFull: () => void;
  onDragEnd: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const controls = useDragControls();
  const reducedMotion = useReducedMotion();
  const logs =
    p.stats.data?.find((s) => s.exerciseId === item.exerciseId)?.todayLogs ??
    [];
  const [actionLog, setActionLog] = useState<string | null>(null);
  const undoId =
    actionLog && logs.some((l) => l.id === actionLog) ? actionLog : logs[0]?.id;
  const busy = p.complete.isPending || p.undo.isPending || p.remove.isPending;
  const completed = logs.length > 0;
  const basketIds = useFocusStore((s) => s.basketIds);
  const addToBasket = useFocusStore((s) => s.addToBasket);
  const removeFromBasket = useFocusStore((s) => s.removeFromBasket);
  const inFocusBasket = basketIds.includes(item.exerciseId);

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      whileDrag={
        reducedMotion
          ? undefined
          : {
              scale: 1.03,
              boxShadow: '0 12px 28px rgba(0,0,0,0.18)',
              zIndex: 10,
            }
      }
      className={`relative flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 transition-colors duration-300 ${
        completed ? 'ring-1 ring-primary/30' : ''
      }`}
    >
      <button
        onPointerDown={(e) => controls.start(e)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            onMove(-1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            onMove(1);
          }
        }}
        className="touch-none cursor-grab rounded p-2 active:cursor-grabbing"
        aria-label={`Reorder ${item.exercise.name} (drag, or use arrow keys)`}
      >
        <GripVertical className="size-5" />
      </button>
      <div className="min-w-0 flex-1 break-words">
        <Link
          className="font-medium hover:underline"
          href={`/exercises/detail?id=${item.exerciseId}`}
        >
          {item.exercise.name}
        </Link>
        <p className="line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">
          {item.exercise.notes}
        </p>
        {inFocusBasket && (
          <p className="mt-1 text-xs font-medium text-primary">
            Selected to be in Focus
          </p>
        )}
        <AnimatePresence>
          {completed && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="flex items-center gap-1 text-sm text-primary"
            >
              <motion.span
                key={logs.length}
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground"
              >
                ✓
              </motion.span>
              Completed · {logs.length} today
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <ActionGroup className="w-full sm:w-auto">
        <motion.div whileTap={{ scale: 0.93 }} whileHover={{ scale: 1.03 }}>
          <Button
            disabled={busy || p.stats.isLoading || p.stats.isError}
            variant={completed ? 'outline' : 'default'}
            onClick={async (e) => {
              const origin = originFromEvent(e);
              // If this completion will also cross the page to 100%, let the
              // bigger milestone celebration own the moment instead of
              // double-firing confetti for the same action.
              const willReachFull =
                !completed && completedCount + 1 >= totalCount;
              try {
                const created = await p.complete.mutateAsync({
                  exerciseIds: [item.exerciseId],
                  requestId: crypto.randomUUID(),
                });
                setActionLog(created[0]?.id ?? null);
                if (willReachFull) onReachFull();
                else celebrateCompletion(origin);
                toast.success('Practice recorded');
              } catch {
                toast.error('Could not record practice');
              }
            }}
          >
            {completed ? 'Do again' : '✓ Complete'}
          </Button>
        </motion.div>
        {undoId && (
          <motion.div whileTap={{ scale: 0.93 }}>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                try {
                  await p.undo.mutateAsync(undoId);
                  setActionLog(null);
                  toast.success('Completion undone');
                } catch {
                  toast.error('Could not undo');
                }
              }}
            >
              Undo latest
            </Button>
          </motion.div>
        )}
        <motion.div whileTap={{ scale: 0.93 }}>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              p.remove.mutate(item.id, {
                onError: () => toast.error('Could not remove exercise'),
              })
            }
          >
            Remove
          </Button>
        </motion.div>
        <motion.div whileTap={{ scale: 0.93 }}>
          <Button
            variant="ghost"
            size="sm"
            aria-label={
              inFocusBasket
                ? `Remove ${item.exercise.name} from Focus Basket`
                : `Add ${item.exercise.name} to Focus Basket`
            }
            onClick={() =>
              inFocusBasket
                ? removeFromBasket(item.exerciseId)
                : addToBasket(item.exerciseId)
            }
          >
            {inFocusBasket ? (
              <ListX className="size-4" />
            ) : (
              <ListPlus className="size-4" />
            )}
            {inFocusBasket ? 'In Focus' : 'Add to Focus'}
          </Button>
        </motion.div>
      </ActionGroup>
    </Reorder.Item>
  );
}
export default function TodayPage() {
  // The server's behavioral day (reset hour, timezone), as on mobile; the
  // calendar date only until it has loaded.
  const { day } = useDay();
  const date = day.data?.behavioralDate ?? localDate();
  const collectionProgress = useCollectionProgress();
  const reducedMotion = useReducedMotion();
  const p = usePractice(date);
  const exercises = useExercises();
  const focusExercises = useExercises(undefined, 'all');
  const basketIds = useFocusStore((s) => s.basketIds);
  const removeFromBasket = useFocusStore((s) => s.removeFromBasket);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [suggestedSelected, setSuggestedSelected] = useState<string[]>([]);
  const [celebrationId, setCelebrationId] = useState<string | null>(null);

  const serverRows = p.today.data ?? [];
  // Local visual order, kept separate from the server data so dragging feels
  // instant and isn't fought by a mid-drag refetch. Synced from the server
  // whenever it changes, except while a drag is actively in progress.
  const [localOrder, setLocalOrder] = useState<TodayItem[]>(serverRows);
  const isDragging = useRef(false);
  const localOrderRef = useRef(localOrder);

  useEffect(() => {
    localOrderRef.current = localOrder;
  }, [localOrder]);

  useEffect(() => {
    if (!isDragging.current) setLocalOrder(serverRows);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.today.data]);

  const rows = localOrder;
  const completedCount = rows.filter(
    (item) =>
      (p.stats.data?.find((s) => s.exerciseId === item.exerciseId)?.todayLogs
        .length ?? 0) > 0,
  ).length;
  const progressPercent =
    rows.length > 0 ? Math.round((completedCount / rows.length) * 100) : 0;

  function persistOrder() {
    isDragging.current = false;
    const ids = localOrderRef.current.map((r) => r.exerciseId);
    const serverIds = serverRows.map((r) => r.exerciseId);
    if (ids.join() === serverIds.join()) return;
    p.reorder.mutate(ids, {
      onError: () =>
        toast.error(
          'Schedule changed or could not save. Refreshed; try again.',
        ),
    });
  }

  function moveByKeyboard(exerciseId: string, direction: -1 | 1) {
    setLocalOrder((prev) => {
      const idx = prev.findIndex((r) => r.exerciseId === exerciseId);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(nextIdx, 0, moved);
      p.reorder.mutate(
        next.map((r) => r.exerciseId),
        {
          onError: () =>
            toast.error(
              'Schedule changed or could not save. Refreshed; try again.',
            ),
        },
      );
      return next;
    });
  }

  // Celebrate only successful completion actions, never restored query data.
  const completedToday = (p.stats.data ?? []).filter(
    (stat) => stat.todayLogs.length > 0,
  );
  // Due today, behind the 14-day target, or behind the 28-day target -
  // shared with Plan's "Suggested Exercises" category (useSuggestedExercises).
  const { suggestions } = useSuggestedExercises({
    excludeExerciseIds: rows.map((r) => r.exerciseId),
    date,
  });

  // Foundation workouts join the same suggestions (only once installed), so
  // there's one place for possibilities, not two - as on mobile.
  const foundations = useFoundationsOverview();
  const workoutRecs = workoutSuggestions(
    foundations.data?.recommendations ?? [],
    rows.map((r) => r.exerciseId),
  );

  const names = new Map(
    (focusExercises.data ?? []).map((e) => [e.id, e.name] as const),
  );
  const week = weekGoals(p.stats.data ?? [], collectionProgress.data, names);
  const firstUp = rows.find(
    (item) =>
      (p.stats.data?.find((s) => s.exerciseId === item.exerciseId)?.todayLogs
        .length ?? 0) === 0,
  );

  function openAddDialog() {
    setSelected([]);
    setSearch('');
    setOpen(true);
  }

  return (
    <div className="space-y-4">
      <DayPanel
        week={week}
        count={rows.length}
        firstUpName={firstUp?.exercise.name}
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/history" />}
            >
              Past practice
            </Button>
            <Button onClick={openAddDialog}>Add Exercises</Button>
          </>
        }
      />
      {basketIds.length > 0 && (
        <section
          aria-label="Selected to be in Focus"
          className="space-y-3 overflow-hidden rounded-xl border border-primary/20 bg-primary/5 p-4"
        >
          <div className="flex items-center gap-4">
            <FocusHeroIllustration className="h-16 w-24 shrink-0 rounded-lg" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-primary">
                  Selected to be in Focus
                </h2>
                <p className="text-xs text-muted-foreground">
                  A calm, distraction-free session for these exercises.
                </p>
              </div>
              <Link
                href="/focus"
                className="shrink-0 text-sm font-medium text-primary hover:underline"
              >
                Open Focus
              </Link>
            </div>
          </div>
          {focusExercises.isLoading && (
            <p className="text-sm text-muted-foreground">
              Loading Focus selection…
            </p>
          )}
          {focusExercises.isError && (
            <p role="alert" className="text-sm text-destructive">
              Could not load Focus exercises.
            </p>
          )}
          <ul className="space-y-1">
            {basketIds.map((id) => {
              const exercise = focusExercises.data?.find((e) => e.id === id);
              if (!exercise) return null;
              return (
                <li
                  key={id}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 text-sm [&>a]:min-w-0 [&>a]:max-w-full [&>a]:break-words"
                >
                  <Link
                    href={`/exercises/detail?id=${id}`}
                    className="hover:underline"
                  >
                    {exercise.name}
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${exercise.name} from Focus Basket`}
                    onClick={() => removeFromBasket(id)}
                  >
                    Remove from Focus
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <TodayProgress
        value={progressPercent}
        celebrationId={celebrationId}
        onCelebrate={celebrateMilestone}
      />
      {rows.length > 0 && (
        <p className="-mt-2 text-sm text-muted-foreground">
          <AnimatedNumber value={completedCount} />/{rows.length} completed
        </p>
      )}
      {(p.today.isError || p.stats.isError) && (
        <p role="alert" className="text-destructive">
          Could not load practice data.{' '}
          <button
            onClick={() => {
              void p.today.refetch();
              void p.stats.refetch();
            }}
          >
            Retry
          </button>
        </p>
      )}
      {p.today.isLoading ? (
        <p>Loading your practice…</p>
      ) : !p.today.isError && rows.length === 0 ? (
        <motion.div
          initial={reducedMotion ? false : 'hidden'}
          animate="show"
          variants={{
            hidden: {},
            show: {
              transition: reducedMotion
                ? undefined
                : { staggerChildren: 0.12, delayChildren: 0.05 },
            },
          }}
          className="flex flex-col items-center gap-4 rounded-lg border border-dashed p-8 text-center"
        >
          <motion.div
            className="w-full max-w-xs"
            variants={{
              hidden: reducedMotion ? {} : { opacity: 0, y: 10, scale: 0.95 },
              show: { opacity: 1, y: 0, scale: 1 },
            }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 260, damping: 22 }
            }
          >
            <EmptyTodayIllustration />
          </motion.div>
          <motion.div
            variants={{
              hidden: reducedMotion ? {} : { opacity: 0, y: 8 },
              show: { opacity: 1, y: 0 },
            }}
            transition={{ duration: reducedMotion ? 0 : 0.35, ease: 'easeOut' }}
          >
            <p className="font-medium">Nothing scheduled for today</p>
            <p className="text-sm text-muted-foreground">
              Add an exercise or choose from suggestions below.
            </p>
          </motion.div>
          <motion.div
            variants={{
              hidden: reducedMotion ? {} : { opacity: 0, y: 8 },
              show: { opacity: 1, y: 0 },
            }}
            transition={{ duration: reducedMotion ? 0 : 0.35, ease: 'easeOut' }}
          >
            <Button onClick={openAddDialog}>Add Exercises</Button>
          </motion.div>
        </motion.div>
      ) : null}
      <Reorder.Group
        as="ul"
        axis="y"
        values={rows}
        onReorder={(next) => {
          isDragging.current = true;
          setLocalOrder(next);
        }}
        className="space-y-2"
      >
        {rows.map((item) => (
          <TodayRow
            key={item.id}
            item={item}
            p={p}
            completedCount={completedCount}
            totalCount={rows.length}
            onReachFull={() => setCelebrationId(crypto.randomUUID())}
            onDragEnd={persistOrder}
            onMove={(direction) => moveByKeyboard(item.exerciseId, direction)}
          />
        ))}
      </Reorder.Group>
      {!p.stats.isLoading &&
        !p.stats.isError &&
        (suggestions.length > 0 || workoutRecs.length > 0) && (
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-medium">Suggested for Today</h2>
                <p className="text-xs text-muted-foreground">
                  {workoutRecs.length > 0
                    ? 'Foundation workouts for this week, and exercises that are due or behind. You choose what to add.'
                    : 'Due, or behind their 14/28-day target. You choose what to add.'}
                </p>
              </div>
              {suggestedSelected.length > 0 && (
                <Button
                  size="sm"
                  disabled={p.add.isPending}
                  onClick={() =>
                    p.add.mutate(suggestedSelected, {
                      onSuccess: () => setSuggestedSelected([]),
                      onError: () => toast.error('Could not schedule'),
                    })
                  }
                >
                  Add {suggestedSelected.length} to Today
                </Button>
              )}
            </div>
            {workoutRecs.length > 0 && (
              <FoundationWorkouts
                workouts={workoutRecs}
                coverage={foundations.data?.collections ?? []}
                disabled={p.add.isPending}
                onAdd={(w) => {
                  const onToday = new Set(rows.map((r) => r.exerciseId));
                  p.add.mutate(
                    w.exerciseIds.filter((id) => !onToday.has(id)),
                    {
                      onSuccess: () =>
                        toast.success(`Added ${w.name} to Today`),
                      onError: () => toast.error('Could not schedule'),
                    },
                  );
                }}
              />
            )}
            {suggestions.map(({ exercise: e, reasons }) => (
              <label
                key={e.id}
                className="flex items-center gap-3 rounded border p-3 text-sm"
              >
                <input
                  type="checkbox"
                  aria-label={`Select ${e.name}`}
                  checked={suggestedSelected.includes(e.id)}
                  onChange={() =>
                    setSuggestedSelected((prev) =>
                      prev.includes(e.id)
                        ? prev.filter((id) => id !== e.id)
                        : [...prev, e.id],
                    )
                  }
                />
                <span className="min-w-0 flex-1 break-words">
                  {e.name}{' '}
                  <span className="text-muted-foreground">
                    {'· '}
                    {reasons.join(' · ')}
                  </span>
                </span>
              </label>
            ))}
          </section>
        )}
      {!p.stats.isLoading && !p.stats.isError && completedToday.length > 0 && (
        <details className="rounded-xl border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            Completed today ({completedToday.length})
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">
            All practice logged today, including Focus and exercises outside
            your schedule.
          </p>
          {focusExercises.isError && (
            <p role="alert" className="text-sm text-destructive">
              Could not load exercise names.{' '}
              <button onClick={() => void focusExercises.refetch()}>
                Retry
              </button>
            </p>
          )}
          <ul className="mt-3 divide-y">
            {completedToday.map((stat) => {
              const exercise = focusExercises.data?.find(
                (e) => e.id === stat.exerciseId,
              );
              return (
                <li
                  key={stat.exerciseId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <Link
                      className="font-medium hover:underline"
                      href={`/exercises/detail?id=${stat.exerciseId}`}
                    >
                      {exercise?.name ?? 'Loading exercise…'}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {stat.todayLogs.length}{' '}
                      {stat.todayLogs.length === 1
                        ? 'completion'
                        : 'completions'}{' '}
                      today
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={p.undo.isPending}
                    aria-label={`Undo latest completion for ${exercise?.name ?? 'exercise'}`}
                    onClick={() =>
                      p.undo.mutate(stat.todayLogs[0].id, {
                        onError: () => toast.error('Could not undo completion'),
                      })
                    }
                  >
                    Undo latest
                  </Button>
                </li>
              );
            })}
          </ul>
        </details>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add exercises</DialogTitle>
          </DialogHeader>
          <Input
            aria-label="Search exercises to add"
            placeholder="Search exercises"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {exercises.isLoading && <p>Loading…</p>}
          {exercises.isError && <p role="alert">Could not load exercises.</p>}
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {(exercises.data ?? [])
              .filter((e) =>
                e.name.toLowerCase().includes(search.toLowerCase()),
              )
              .map((e) => {
                const added = rows.some((r) => r.exerciseId === e.id);
                return (
                  <label
                    key={e.id}
                    className="flex items-center gap-2 rounded p-2 hover:bg-accent"
                  >
                    <input
                      type="checkbox"
                      disabled={added}
                      checked={added || selected.includes(e.id)}
                      onChange={() =>
                        setSelected((prev) =>
                          prev.includes(e.id)
                            ? prev.filter((id) => id !== e.id)
                            : [...prev, e.id],
                        )
                      }
                    />
                    {e.name}
                    {added ? ' · Scheduled' : ''}
                  </label>
                );
              })}
          </div>
          <Button
            disabled={!selected.length || p.add.isPending}
            onClick={async () => {
              try {
                await p.add.mutateAsync(selected);
                setOpen(false);
                toast.success('Exercises scheduled');
              } catch {
                toast.error('Could not add exercises');
              }
            }}
          >
            Add {selected.length} exercises
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
