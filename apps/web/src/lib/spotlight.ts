/**
 * Spotlight and the custom collection order on Analytics, ported from the
 * mobile app (apps/mobile/stores/spotlightStore.ts, analyticsStore.ts).
 * Personal visibility preferences only: they never change scheduling,
 * priority, Sleep/Wake, or how analytics are calculated.
 */

/** What a Spotlight singles out: exercises picked directly, and whole
 * collections (whose exercises count too, see `resolveSpotlight`). */
export interface SpotlightSelection {
  exercises: string[];
  collections: string[];
}

export const EMPTY_SPOTLIGHT: SpotlightSelection = {
  exercises: [],
  collections: [],
};

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export const toggleSpotlightExercise = (
  s: SpotlightSelection,
  id: string,
): SpotlightSelection => ({ ...s, exercises: toggle(s.exercises, id) });

export const toggleSpotlightCollection = (
  s: SpotlightSelection,
  id: string,
): SpotlightSelection => ({ ...s, collections: toggle(s.collections, id) });

/** Every exercise a selection resolves to: those picked directly plus every
 * exercise in a spotlighted collection, each counted once. */
export function resolveSpotlight(
  s: SpotlightSelection,
  exerciseIds: readonly string[],
  collectionsOf: (exerciseId: string) => readonly string[],
): Set<string> {
  const ids = new Set(s.exercises);
  if (s.collections.length > 0)
    for (const id of exerciseIds)
      if (collectionsOf(id).some((c) => s.collections.includes(c))) ids.add(id);
  return ids;
}

/** Saved custom order first; anything not yet ordered follows by name. */
export function orderCollections<T extends { id: string; name: string }>(
  collections: readonly T[],
  order: readonly string[],
): T[] {
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...collections].sort(
    (a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name),
  );
}

/** Moves one id up (-1) or down (+1) within the full current order. */
export function moveInOrder(ids: readonly string[], id: string, delta: -1 | 1) {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return [...ids];
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
