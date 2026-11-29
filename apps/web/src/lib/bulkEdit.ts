/**
 * The Edit Exercises draft model, shared by web and mobile: edits collect in
 * a local draft keyed by exercise, an entry disappears again when it
 * matches the saved exercise, and Save sends one atomic bulk update.
 */

export interface DraftEntry {
  priority?: number;
  /** Weekly Target, 0-7. */
  targetPerWeek?: number;
  /** The exercise's complete desired collection membership once touched -
   * a mix of real collection ids and tempIds from new collections. */
  collectionIds?: string[];
  /** true = sleep (archive), false = wake. Undefined = unchanged. */
  archived?: boolean;
}
export type Draft = Record<string, DraftEntry>;

export interface NewCollectionDraft {
  tempId: string;
  name: string;
}

export interface BulkExercise {
  id: string;
  priority: number;
  targetPerWeek: number;
  archivedAt: string | null;
  collectionExercises?: { collection: { id: string; name: string } }[];
}

export interface BulkUpdate {
  id: string;
  priority?: number;
  targetPerWeek?: number;
  collectionIds?: string[];
  archived?: boolean;
}

export function sameIdSet(a: readonly string[], b: readonly string[]) {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((x) => setB.has(x));
}

export function originalCollectionIds(exercise: BulkExercise | undefined) {
  return (exercise?.collectionExercises ?? []).map((ce) => ce.collection.id);
}

/** Whether the exercise is sleeping once the draft is applied. */
export function isSleeping(exercise: BulkExercise, draft: Draft) {
  const d = draft[exercise.id];
  return d?.archived !== undefined ? d.archived : exercise.archivedAt != null;
}

/** The changes in one entry that differ from the saved exercise. */
export function changesFor(
  exercise: BulkExercise,
  entry: DraftEntry,
): BulkUpdate {
  const update: BulkUpdate = { id: exercise.id };
  if (entry.priority !== undefined && entry.priority !== exercise.priority) {
    update.priority = entry.priority;
  }
  if (
    entry.targetPerWeek !== undefined &&
    entry.targetPerWeek !== exercise.targetPerWeek
  ) {
    update.targetPerWeek = entry.targetPerWeek;
  }
  if (
    entry.collectionIds !== undefined &&
    !sameIdSet(entry.collectionIds, originalCollectionIds(exercise))
  ) {
    update.collectionIds = entry.collectionIds;
  }
  if (
    entry.archived !== undefined &&
    entry.archived !== (exercise.archivedAt != null)
  ) {
    update.archived = entry.archived;
  }
  return update;
}

const hasChanges = (u: BulkUpdate) => Object.keys(u).length > 1;

/** Drops entries that match the saved exercise again, and new collections
 * nothing references any more. */
export function pruneDraft(
  draft: Draft,
  exercises: readonly BulkExercise[],
  newCollections: readonly NewCollectionDraft[],
): { draft: Draft; newCollections: NewCollectionDraft[] } {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const result: Draft = {};
  for (const [id, entry] of Object.entries(draft)) {
    const original = byId.get(id);
    if (original && hasChanges(changesFor(original, entry))) result[id] = entry;
  }
  const referenced = new Set(
    Object.values(result).flatMap((e) => e.collectionIds ?? []),
  );
  return {
    draft: result,
    newCollections: newCollections.filter((c) => referenced.has(c.tempId)),
  };
}

/** The request body for PATCH /exercises/bulk/update. */
export function buildBulkUpdate(
  draft: Draft,
  exercises: readonly BulkExercise[],
  newCollections: readonly NewCollectionDraft[],
): {
  newCollections: NewCollectionDraft[];
  updates: BulkUpdate[];
} {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const updates = Object.entries(draft)
    .map(([id, entry]) => {
      const exercise = byId.get(id);
      return exercise ? changesFor(exercise, entry) : null;
    })
    .filter((u): u is BulkUpdate => u !== null && hasChanges(u));
  const referenced = new Set(updates.flatMap((u) => u.collectionIds ?? []));
  return {
    newCollections: newCollections
      .filter((c) => referenced.has(c.tempId))
      .map((c) => ({ tempId: c.tempId, name: c.name })),
    updates,
  };
}
