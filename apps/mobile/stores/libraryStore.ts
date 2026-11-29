import { create } from 'zustand';
import type { CollectionKind } from '@/lib/foundations';
import type { SortKey, StatusFilter } from '@/lib/library';

export type ExercisesSegment = 'library' | 'edit' | 'collections';
/** Library or Edit, each over Exercises or Collections. */
export type ExercisesMode = 'library' | 'edit';
export type ExercisesEntity = 'exercises' | 'collections';

/**
 * The Exercises tab's working context - segment, search, filters, sort,
 * folded groups, selection - kept outside the screens so it survives
 * opening an exercise, switching segments or tabs, and coming back.
 * Deliberately not persisted across launches.
 */
interface LibraryState {
  /** Library (browse) or Edit (configure). */
  segment: ExercisesMode;
  /** Exercises or Collections, inside either mode. */
  entity: ExercisesEntity;
  /** The new-collection sheet is open (from Add, or an empty state). */
  creatingCollection: boolean;
  /** The Collections views' All / Foundations / Custom filter. */
  collectionKind: CollectionKind;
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
  entity: 'exercises',
  creatingCollection: false,
  collectionKind: 'all',
  search: '',
  collectionId: null,
  status: 'all',
  sort: 'priority',
  expanded: null,
  selectMode: false,
  selected: [],
  set: (patch) => set(patch),
}));
