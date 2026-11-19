'use client';

import { useMemo, useRef, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Minus, Moon, Plus, Search, Sunrise, X } from 'lucide-react';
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

interface DraftEntry {
  priority?: number;
  frequency?: string | null;
  /** The exercise's complete desired collection membership once touched -
   * a mix of real collection ids and tempIds from `newCollections`. */
  collectionIds?: string[];
  /** true = sleep (archive), false = wake. Undefined = unchanged. */
  archived?: boolean;
}
const STATUS_TABS = ['active', 'sleeping', 'all'] as const;
type StatusTab = (typeof STATUS_TABS)[number];
const STATUS_TAB_LABELS: Record<StatusTab, string> = {
  active: 'Active',
  sleeping: 'Sleeping',
  all: 'All',
};
type Draft = Record<string, DraftEntry>;
interface NewCollectionDraft {
  tempId: string;
  name: string;
}

function sameIdSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((x) => setB.has(x));
}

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

/** Notion-tag-style inline picker: search existing collections (and other
 * in-progress new-collection drafts), or create a new one. No modal, no
 * network request - everything stays in the local draft until Save. */
function CollectionPicker({
  exerciseName,
  options,
  onSelect,
  onCreate,
  onClose,
}: {
  exerciseName: string;
  options: { id: string; name: string }[];
  onSelect: (id: string) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [createName, setCreateName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [mode]);

  const matches = options.filter((o) =>
    o.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function startCreate() {
    setCreateName(query.trim());
    setMode('create');
  }

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 36 }}
      style={{ overflow: 'hidden' }}
      className="mt-2 w-full max-w-sm rounded-lg border bg-popover shadow-sm"
    >
      {mode === 'list' ? (
        <div className="p-2">
          <div className="relative">
            <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search collections..."
              aria-label={`Search collections for ${exerciseName}`}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  onClose();
                } else if (e.key === 'Enter' && matches.length > 0) {
                  onSelect(matches[0].id);
                }
              }}
              className="h-8 w-full rounded-md border bg-background pl-7 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="mt-1 max-h-40 overflow-y-auto">
            {matches.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onSelect(o.id)}
                className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                {o.name}
              </button>
            ))}
            {matches.length === 0 && (
              <p className="px-2 py-1.5 text-sm text-muted-foreground">
                No matching collections.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={startCreate}
            className="mt-1 flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-sm font-medium text-primary hover:bg-primary/5"
          >
            <Plus className="size-3.5" /> Create new collection
          </button>
        </div>
      ) : (
        <div className="p-2">
          <label className="px-1 text-xs font-medium text-muted-foreground">
            New collection name
          </label>
          <input
            ref={inputRef}
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
              } else if (e.key === 'Enter' && createName.trim()) {
                onCreate(createName.trim());
              }
            }}
            className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setMode('list')}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!createName.trim()}
              onClick={() => onCreate(createName.trim())}
            >
              Create
            </Button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export default function EditExercisesPage() {
  // Always fetch every status - the Active/Sleeping/All tab below filters
  // client-side so it can account for *pending* Sleep/Wake drafts too, not
  // just each exercise's saved state.
  const {
    data: exercises,
    isLoading,
    isError,
  } = useExercises(undefined, 'all');
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [newCollections, setNewCollections] = useState<NewCollectionDraft[]>(
    [],
  );
  const [openPickerId, setOpenPickerId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(
    null,
  );
  const [statusTab, setStatusTab] = useState<StatusTab>('active');

  const existingCollections = useMemo(() => {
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

  // Every collection the picker can offer: persisted ones plus whatever's
  // been created inline this session, regardless of which card created it.
  const allCollectionOptions = useMemo(
    () => [
      ...existingCollections,
      ...newCollections.map((c) => ({ id: c.tempId, name: c.name })),
    ],
    [existingCollections, newCollections],
  );
  const nameById = useMemo(
    () => new Map(allCollectionOptions.map((c) => [c.id, c.name])),
    [allCollectionOptions],
  );

  function isSleeping(exercise: { id: string; archivedAt: string | null }) {
    const d = draft[exercise.id];
    return d?.archived !== undefined ? d.archived : exercise.archivedAt != null;
  }

  const filtered = useMemo(
    () =>
      (exercises ?? []).filter((e) => {
        const matchesSearch = e.name
          .toLowerCase()
          .includes(search.toLowerCase());
        if (!matchesSearch) return false;
        if (selectedCollection) {
          const inCollection = e.collectionExercises?.some(
            (ce) => ce.collection.id === selectedCollection,
          );
          if (!inCollection) return false;
        }
        if (statusTab === 'all') return true;
        return statusTab === 'sleeping' ? isSleeping(e) : !isSleeping(e);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exercises, search, selectedCollection, statusTab, draft],
  );

  const changedCount = Object.keys(draft).length;

  function originalCollectionIds(exerciseId: string) {
    const ex = exercises?.find((e) => e.id === exerciseId);
    return (ex?.collectionExercises ?? []).map((ce) => ce.collection.id);
  }

  function currentCollectionIds(exerciseId: string) {
    const d = draft[exerciseId];
    return d?.collectionIds ?? originalCollectionIds(exerciseId);
  }

  /** Drops an exercise from the draft if its fields now match the original
   * again, and prunes any newly-created collection no longer referenced by
   * any exercise's current draft. */
  function pruneDraft(nextDraft: Draft) {
    const result: Draft = {};
    for (const [id, entry] of Object.entries(nextDraft)) {
      const original = exercises?.find((e) => e.id === id);
      if (!original) continue;
      const priorityChanged =
        entry.priority !== undefined && entry.priority !== original.priority;
      const frequencyChanged =
        entry.frequency !== undefined && entry.frequency !== original.frequency;
      const collectionsChanged =
        entry.collectionIds !== undefined &&
        !sameIdSet(entry.collectionIds, originalCollectionIds(id));
      const archivedChanged =
        entry.archived !== undefined &&
        entry.archived !== (original.archivedAt != null);
      if (
        priorityChanged ||
        frequencyChanged ||
        collectionsChanged ||
        archivedChanged
      ) {
        result[id] = entry;
      }
    }
    setNewCollections((prevNew) => {
      const referenced = new Set<string>();
      for (const entry of Object.values(result)) {
        entry.collectionIds?.forEach((cid) => referenced.add(cid));
      }
      return prevNew.filter((c) => referenced.has(c.tempId));
    });
    return result;
  }

  const updateField = (
    exerciseId: string,
    field: 'priority' | 'frequency',
    value: number | string | null | undefined,
  ) => {
    setDraft((prev) => {
      const current = prev[exerciseId] || {};
      const next = { ...prev, [exerciseId]: { ...current, [field]: value } };
      return pruneDraft(next);
    });
  };

  const toggleArchived = (exerciseId: string) => {
    const exercise = exercises?.find((e) => e.id === exerciseId);
    if (!exercise) return;
    const nextArchived = !isSleeping(exercise);
    setDraft((prev) => {
      const current = prev[exerciseId] || {};
      const next = {
        ...prev,
        [exerciseId]: { ...current, archived: nextArchived },
      };
      return pruneDraft(next);
    });
  };

  const updateCollections = (exerciseId: string, nextIds: string[]) => {
    setDraft((prev) => {
      const current = prev[exerciseId] || {};
      const next = {
        ...prev,
        [exerciseId]: { ...current, collectionIds: nextIds },
      };
      return pruneDraft(next);
    });
  };

  function addCollection(exerciseId: string, collectionId: string) {
    const current = currentCollectionIds(exerciseId);
    if (current.includes(collectionId)) {
      setOpenPickerId(null);
      return;
    }
    updateCollections(exerciseId, [...current, collectionId]);
    setOpenPickerId(null);
  }

  function createCollection(exerciseId: string, name: string) {
    const tempId = `temp-${crypto.randomUUID()}`;
    setNewCollections((prev) => [...prev, { tempId, name }]);
    updateCollections(exerciseId, [
      ...currentCollectionIds(exerciseId),
      tempId,
    ]);
    setOpenPickerId(null);
  }

  function removeCollection(exerciseId: string, collectionId: string) {
    updateCollections(
      exerciseId,
      currentCollectionIds(exerciseId).filter((id) => id !== collectionId),
    );
  }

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
        const payload: {
          id: string;
          priority?: number;
          frequency?: string | null;
          collectionIds?: string[];
          archived?: boolean;
        } = { id };
        if (d.priority !== undefined && d.priority !== ex.priority) {
          payload.priority = d.priority;
        }
        if (d.frequency !== undefined && d.frequency !== ex.frequency) {
          payload.frequency = d.frequency === '' ? null : d.frequency;
        }
        if (
          d.collectionIds !== undefined &&
          !sameIdSet(d.collectionIds, originalCollectionIds(id))
        ) {
          payload.collectionIds = d.collectionIds;
        }
        if (
          d.archived !== undefined &&
          d.archived !== (ex.archivedAt != null)
        ) {
          payload.archived = d.archived;
        }
        return payload;
      })
      .filter((u) => u !== null);

    const referencedTempIds = new Set(
      updates.flatMap((u) => u.collectionIds ?? []),
    );
    const newCollectionsToSend = newCollections.filter((c) =>
      referencedTempIds.has(c.tempId),
    );

    setIsSaving(true);
    try {
      await apiClient.patch('/exercises/bulk/update', {
        newCollections: newCollectionsToSend.map((c) => ({
          tempId: c.tempId,
          name: c.name,
        })),
        updates,
      });
      setJustSaved(true);
      setDraft({});
      setNewCollections([]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['exercises'] }),
        queryClient.invalidateQueries({ queryKey: ['practice'] }),
        queryClient.invalidateQueries({ queryKey: ['collections'] }),
      ]);
      window.setTimeout(() => setJustSaved(false), 1600);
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
    setNewCollections([]);
    setOpenPickerId(null);
    toast.info('Changes discarded');
  };

  // Warn before an accidental tab close/navigation with real unsaved work.
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (changedCount > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [changedCount]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Edit Exercises</h1>
        <p className="text-sm text-muted-foreground">
          Modify frequency, priority, and collections for multiple exercises.
          All changes are saved together.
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
                  disabled={changedCount === 0 || isSaving || justSaved}
                  className="min-w-32"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {justSaved ? (
                      <motion.span
                        key="saved"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-1.5"
                      >
                        <motion.span
                          initial={{ scale: 0.4 }}
                          animate={{ scale: 1 }}
                          transition={{
                            type: 'spring',
                            stiffness: 500,
                            damping: 18,
                          }}
                        >
                          <Check className="size-4" />
                        </motion.span>
                        Saved
                      </motion.span>
                    ) : (
                      <motion.span key="save">
                        {isSaving
                          ? 'Saving...'
                          : `Save ${changedCount} change${changedCount !== 1 ? 's' : ''}`}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </Button>
              </div>
            </div>

            {existingCollections.length > 0 && (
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
                {existingCollections.map((coll) => (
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

            <div className="inline-flex gap-1 rounded-full border bg-muted/40 p-1">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusTab(tab)}
                  className={`relative rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                    statusTab === tab
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {STATUS_TAB_LABELS[tab]}
                </button>
              ))}
            </div>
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
                const sleeping = isSleeping(exercise);
                const currentIds = currentCollectionIds(exercise.id);
                const pickerOpen = openPickerId === exercise.id;
                const pickerOptions = allCollectionOptions.filter(
                  (o) => !currentIds.includes(o.id),
                );

                return (
                  <motion.div
                    key={exercise.id}
                    layout
                    animate={{ opacity: sleeping ? 0.6 : 1 }}
                    transition={{ duration: 0.25 }}
                    className={`flex flex-col gap-3 rounded-lg border p-4 transition-colors ${
                      hasChanges ? 'border-amber-400/50 bg-amber-400/5' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/exercises/detail?id=${exercise.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 font-medium hover:underline"
                      >
                        <AnimatePresence>
                          {hasChanges && (
                            <motion.span
                              initial={{ scale: 0, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0, opacity: 0 }}
                              className="size-1.5 shrink-0 rounded-full bg-amber-500"
                              aria-hidden
                            />
                          )}
                        </AnimatePresence>
                        {sleeping && (
                          <Moon className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        {exercise.name}
                      </Link>
                      <div className="flex shrink-0 items-center gap-2">
                        <AnimatePresence>
                          {hasChanges && (
                            <motion.span
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
                            >
                              Unsaved
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <motion.div whileTap={{ scale: 0.92 }}>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleArchived(exercise.id)}
                          >
                            {sleeping ? (
                              <>
                                <Sunrise className="size-3.5" /> Wake up
                              </>
                            ) : (
                              <>
                                <Moon className="size-3.5" /> Sleep
                              </>
                            )}
                          </Button>
                        </motion.div>
                      </div>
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
                              updateField(exercise.id, 'priority', next)
                            }
                          />
                        </div>
                      </div>
                      <div className="flex-1">
                        <label className="text-sm font-medium">Frequency</label>
                        <Select
                          value={frequency ?? ''}
                          onValueChange={(value) =>
                            updateField(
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

                    <div>
                      <label className="text-sm font-medium">Collections</label>
                      <motion.div
                        layout
                        className="mt-1.5 flex flex-wrap items-center gap-1.5"
                      >
                        <AnimatePresence initial={false}>
                          {currentIds.map((id) => (
                            <motion.span
                              key={id}
                              layout
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              transition={{
                                type: 'spring',
                                stiffness: 500,
                                damping: 32,
                              }}
                              className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium"
                            >
                              {nameById.get(id) ?? id}
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.8 }}
                                aria-label={`Remove ${nameById.get(id) ?? 'collection'}`}
                                onClick={() =>
                                  removeCollection(exercise.id, id)
                                }
                                className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                              >
                                <X className="size-3" />
                              </motion.button>
                            </motion.span>
                          ))}
                        </AnimatePresence>
                        <motion.button
                          layout
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() =>
                            setOpenPickerId(pickerOpen ? null : exercise.id)
                          }
                          className="rounded-full border border-dashed px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
                        >
                          + Add
                        </motion.button>
                        {currentIds.length === 0 && (
                          <span className="text-xs text-muted-foreground">
                            Not in any collection yet
                          </span>
                        )}
                      </motion.div>
                      <AnimatePresence>
                        {pickerOpen && (
                          <CollectionPicker
                            exerciseName={exercise.name}
                            options={pickerOptions}
                            onSelect={(id) => addCollection(exercise.id, id)}
                            onCreate={(name) =>
                              createCollection(exercise.id, name)
                            }
                            onClose={() => setOpenPickerId(null)}
                          />
                        )}
                      </AnimatePresence>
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
