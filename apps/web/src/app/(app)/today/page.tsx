'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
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
import { celebrateCompletion } from '@/lib/celebrate';
import { useExercises } from '@/hooks/useExercises';
import { localDate, usePractice, type TodayItem } from '@/hooks/usePractice';

function TodayRow({
  item,
  p,
}: {
  item: TodayItem;
  p: ReturnType<typeof usePractice>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item.exerciseId, disabled: p.reorder.isPending });
  const logs =
    p.stats.data?.find((s) => s.exerciseId === item.exerciseId)?.todayLogs ??
    [];
  const [actionLog, setActionLog] = useState<string | null>(null);
  const undoId =
    actionLog && logs.some((l) => l.id === actionLog) ? actionLog : logs[0]?.id;
  const busy = p.complete.isPending || p.undo.isPending || p.remove.isPending;
  const completed = logs.length > 0;
  return (
    <motion.li
      ref={setNodeRef}
      layout
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors duration-300 ${
        completed ? 'bg-primary/10' : ''
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="touch-none rounded p-2"
        aria-label={`Reorder ${item.exercise.name}`}
      >
        <GripVertical className="size-5" />
      </button>
      <div className="min-w-0 flex-1">
        <Link
          className="font-medium hover:underline"
          href={`/exercises/detail?id=${item.exerciseId}`}
        >
          {item.exercise.name}
        </Link>
        <p className="line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">
          {item.exercise.notes}
        </p>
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
              >
                ✓
              </motion.span>
              Completed · {logs.length} today
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <motion.div whileTap={{ scale: 0.93 }} whileHover={{ scale: 1.03 }}>
        <Button
          disabled={busy || p.stats.isLoading || p.stats.isError}
          variant={completed ? 'outline' : 'default'}
          onClick={async () => {
            try {
              const created = await p.complete.mutateAsync({
                exerciseIds: [item.exerciseId],
                requestId: crypto.randomUUID(),
              });
              setActionLog(created[0]?.id ?? null);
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
    </motion.li>
  );
}
export default function TodayPage() {
  const [date, setDate] = useState(localDate);
  const p = usePractice(date);
  const exercises = useExercises();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [suggestedSelected, setSuggestedSelected] = useState<string[]>([]);
  const [celebrationId, setCelebrationId] = useState<string | null>(null);
  const [lastProgressPercent, setLastProgressPercent] = useState(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const rows = p.today.data ?? [];
  const completedCount = rows.filter(
    (item) =>
      (p.stats.data?.find((s) => s.exerciseId === item.exerciseId)?.todayLogs
        .length ?? 0) > 0,
  ).length;
  const progressPercent =
    rows.length > 0 ? Math.round((completedCount / rows.length) * 100) : 0;

  // Tracks the previous progress percent deliberately, so a celebration only
  // fires the instant it crosses up into 100% - not on every render where it
  // happens to already be there (e.g. navigating back to this page).
  useEffect(() => {
    if (lastProgressPercent < 100 && progressPercent >= 100) {
      setCelebrationId(crypto.randomUUID());
    }
    setLastProgressPercent(progressPercent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressPercent]);
  // Due today, behind the 14-day target, or behind the 28-day target -
  // each exercise appears at most once even if multiple reasons apply.
  const suggestions = (exercises.data ?? [])
    .filter((e) => !rows.some((r) => r.exerciseId === e.id))
    .map((e) => {
      const s = p.stats.data?.find((stat) => stat.exerciseId === e.id);
      if (!s) return null;
      const reasons: string[] = [];
      if (s.dueToday) reasons.push('Due today');
      if (s.status14 === 'needs_attention') {
        reasons.push(`${s.days14}/${s.expected14} in the last 14 days`);
      }
      if (s.status28 === 'needs_attention') {
        reasons.push(`${s.days28}/${s.expected28} in the last 28 days`);
      }
      return reasons.length > 0 ? { exercise: e, reasons } : null;
    })
    .filter((x) => x !== null)
    .sort((a, b) => b.exercise.priority - a.exercise.priority)
    .slice(0, 8);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Today</h1>
          <p className="text-sm text-muted-foreground">
            A little practice, consistently.
          </p>
        </div>
        <Button
          onClick={() => {
            setSelected([]);
            setSearch('');
            setOpen(true);
          }}
        >
          Add Exercises
        </Button>
      </div>
      <TodayProgress
        value={progressPercent}
        celebrationId={celebrationId}
        onCelebrate={celebrateCompletion}
      />
      {rows.length > 0 && (
        <p className="-mt-2 text-sm text-muted-foreground">
          <AnimatedNumber value={completedCount} />/{rows.length} completed
        </p>
      )}
      <label className="flex items-center gap-2 text-sm">
        Schedule date
        <Input
          className="w-auto"
          type="date"
          value={date}
          onChange={(e) => {
            if (e.target.value) setDate(e.target.value);
          }}
        />
      </label>
      {date !== localDate() && (
        <p className="text-sm">
          Viewing another date. Completing an exercise records the actual time
          now.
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
        <p className="rounded border p-8 text-center text-muted-foreground">
          Nothing scheduled. Add exercises to start your day.
        </p>
      ) : null}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => {
          if (over && over.id !== active.id && !p.reorder.isPending) {
            const ids = arrayMove(
              rows.map((r) => r.exerciseId),
              rows.findIndex((r) => r.exerciseId === active.id),
              rows.findIndex((r) => r.exerciseId === over.id),
            );
            p.reorder.mutate(ids, {
              onError: () =>
                toast.error(
                  'Schedule changed or could not save. Refreshed; try again.',
                ),
            });
          }
        }}
      >
        <SortableContext
          items={rows.map((r) => r.exerciseId)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-2">
            {rows.map((item) => (
              <TodayRow key={item.id} item={item} p={p} />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      {!p.stats.isLoading && !p.stats.isError && suggestions.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-medium">Suggested for Today</h2>
              <p className="text-xs text-muted-foreground">
                Due, or behind their 14/28-day target. You choose what to add.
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
              <span className="flex-1">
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
