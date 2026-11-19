'use client';

import { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useExercises } from '@/hooks/useExercises';
import { apiClient } from '@/services/apiClient';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

type Draft = {
  [exerciseId: string]: {
    priority?: number;
    frequency?: string | null;
  };
};

/** Tactile +/- stepper for priority, with a spring "pop" when the value changes. */
function PriorityStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        whileHover={{ scale: 1.05 }}
        disabled={value <= 1}
        onClick={() => onChange(Math.max(1, value - 1))}
        className="flex size-8 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors hover:bg-accent disabled:opacity-40"
        aria-label="Decrease priority (toward lowest)"
      >
        <Minus className="size-4" />
      </motion.button>
      <div className="relative flex h-8 w-10 items-center justify-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: 14, opacity: 0, scale: 0.7 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -14, opacity: 0, scale: 0.7 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className="absolute font-heading text-lg font-semibold tabular-nums"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.85 }}
        whileHover={{ scale: 1.05 }}
        disabled={value >= 5}
        onClick={() => onChange(Math.min(5, value + 1))}
        className="flex size-8 items-center justify-center rounded-full border bg-background text-muted-foreground transition-colors hover:bg-accent disabled:opacity-40"
        aria-label="Increase priority (toward highest)"
      >
        <Plus className="size-4" />
      </motion.button>
    </div>
  );
}

export default function EditExercisesPage() {
  const { data: exercises, isLoading, isError } = useExercises();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [isSaving, setIsSaving] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null,
  );

  const collections = useMemo(() => {
    const collMap = new Map<string, string>();
    (exercises ?? []).forEach((e) => {
      e.collectionExercises?.forEach(({ collection }) => {
        collMap.set(collection.id, collection.name);
      });
    });
    return Array.from(collMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [exercises]);

  const filtered = useMemo(
    () =>
      (exercises ?? []).filter((e) => {
        const matchesSearch = e.name
          .toLowerCase()
          .includes(search.toLowerCase());
        if (!selectedCollection) return matchesSearch;
        const inCollection = e.collectionExercises?.some(
          (ce) => ce.collection.id === selectedCollection,
        );
        return matchesSearch && inCollection;
      }),
    [exercises, search, selectedCollection],
  );

  const changedCount = Object.keys(draft).length;

  const updateDraft = (
    exerciseId: string,
    field: 'priority' | 'frequency',
    value: number | string | null | undefined,
  ) => {
    setDraft((prev) => {
      const current = prev[exerciseId] || {};
      const updated = { ...current, [field]: value };
      // Remove from draft if no actual changes compared to original
      const original = exercises?.find((e) => e.id === exerciseId);
      if (original) {
        const hasChanges =
          (updated.priority !== undefined &&
            updated.priority !== original.priority) ||
          (updated.frequency !== undefined &&
            updated.frequency !== original.frequency);
        if (!hasChanges) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { [exerciseId]: _, ...rest } = prev;
          return rest;
        }
      }
      return { ...prev, [exerciseId]: updated };
    });
  };

  const handleSave = async () => {
    const changedIds = Object.keys(draft);
    if (changedIds.length === 0) {
      toast.info('No changes to save');
      return;
    }

    const updates = changedIds
      .map((id) => {
        const ex = exercises?.find((e) => e.id === id);
        if (!ex) return null;
        const d = draft[id];
        return {
          id,
          priority: d.priority !== undefined ? d.priority : ex.priority,
          frequency:
            d.frequency !== undefined
              ? d.frequency === ''
                ? null
                : d.frequency
              : ex.frequency,
        };
      })
      .filter((u) => u !== null);

    setIsSaving(true);
    try {
      await apiClient.patch('/exercises/bulk/update', updates);
      toast.success(`Updated ${updates.length} exercise(s)`);
      setDraft({});
      // Invalidate caches as per spec
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['exercises'] }),
        queryClient.invalidateQueries({ queryKey: ['practice'] }),
      ]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to save changes';
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = () => {
    setDraft({});
    toast.info('Changes discarded');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Edit Exercises</h1>
        <p className="text-sm text-muted-foreground">
          Modify frequency and priority for multiple exercises. All changes are
          saved together.
        </p>
      </div>

      {isError && <p className="text-destructive">Failed to load exercises.</p>}

      {!isError && (
        <>
          <div className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="text-sm font-medium">Search exercises</label>
                <Input
                  placeholder="Search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={handleDiscard}
                  disabled={changedCount === 0 || isSaving}
                >
                  Discard
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={changedCount === 0 || isSaving}
                >
                  {isSaving
                    ? 'Saving...'
                    : `Save ${changedCount} change${changedCount !== 1 ? 's' : ''}`}
                </Button>
              </div>
            </div>

            {collections.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedCollection(null)}
                  className={`rounded-full px-3 py-1 text-sm transition-colors ${
                    selectedCollection === null
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  All
                </button>
                {collections.map((coll) => (
                  <button
                    key={coll.id}
                    onClick={() => setSelectedCollection(coll.id)}
                    className={`rounded-full px-3 py-1 text-sm transition-colors ${
                      selectedCollection === coll.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    }`}
                  >
                    {coll.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isLoading ? (
            <p>Loading exercises...</p>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground">
              {search
                ? 'No exercises match your search.'
                : 'No exercises found.'}
            </p>
          ) : (
            <div className="space-y-2">
              {filtered.map((exercise) => {
                const d = draft[exercise.id];
                const priority =
                  d?.priority !== undefined ? d.priority : exercise.priority;
                const frequency =
                  d?.frequency !== undefined ? d.frequency : exercise.frequency;
                const hasChanges = exercise.id in draft;

                return (
                  <motion.div
                    key={exercise.id}
                    layout
                    className={`flex flex-col gap-3 rounded-lg border p-4 transition-colors ${
                      hasChanges ? 'border-primary/50 bg-primary/5' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-col gap-0.5">
                        <Link
                          href={`/exercises/detail?id=${exercise.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium hover:underline"
                        >
                          {exercise.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {exercise.id}
                        </p>
                      </div>
                      <AnimatePresence>
                        {hasChanges && (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary"
                          >
                            Unsaved
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
                      <div>
                        <label className="text-sm font-medium">Priority</label>
                        <p className="text-xs text-muted-foreground">
                          1 = highest priority · 5 = lowest priority
                        </p>
                        <div className="mt-1.5">
                          <PriorityStepper
                            value={priority}
                            onChange={(next) =>
                              updateDraft(exercise.id, 'priority', next)
                            }
                          />
                        </div>
                      </div>
                      <div className="flex-1">
                        <label className="text-sm font-medium">Frequency</label>
                        <Select
                          value={frequency ?? ''}
                          onValueChange={(value) =>
                            updateDraft(
                              exercise.id,
                              'frequency',
                              value === '' ? null : value,
                            )
                          }
                        >
                          <SelectTrigger className="mt-1.5">
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="">As needed</SelectItem>
                            <SelectItem value="daily">Daily</SelectItem>
                            <SelectItem value="every_other_day">
                              Every other day
                            </SelectItem>
                            <SelectItem value="three_per_week">
                              3x/week
                            </SelectItem>
                            <SelectItem value="two_per_week">
                              2x/week
                            </SelectItem>
                            <SelectItem value="weekly">Once/week</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
