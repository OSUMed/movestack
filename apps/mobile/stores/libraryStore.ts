import { create } from 'zustand';
import type { SortKey, StatusFilter } from '@/lib/library';

export type ExercisesSegment = 'library' | 'edit' | 'collections';

/**
 * The Exercises tab's working context - segment, search, filters, sort,
 * folded groups, selection - kept outside the screens so it survives
 * opening an exercise, switching segments or tabs, and coming back.
 * Deliberately not persisted across launches.
 */
interface LibraryState {
  segment: ExercisesSegment;
  search: string;
  collectionId: string | null;
  status: StatusFilter;
  sort: SortKey;
  /** Groups the user has explicitly opened or closed; null until then. */
  expanded: string[] | null;
  selectMode: boolean;
  selected: string[];
  set: (patch: Partial<Omit<LibraryState, 'set'>>) => void;
}

export const useLibraryStore = create<LibraryState>((set) => ({
  segment: 'library',
  search: '',
  collectionId: null,
  status: 'all',
  sort: 'priority',
  expanded: null,
  selectMode: false,
  selected: [],
  set: (patch) => set(patch),
}));
