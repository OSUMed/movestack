import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The Focus basket: the exercises set aside for a focused practice, in
 * order. Saved on the device, separately for each signed-in account, so it
 * survives navigation, backgrounding and restarts and never leaks between
 * accounts. Only ids are stored; names and details always come from the
 * live exercise data, so a renamed or deleted exercise is handled there.
 */
interface FocusBasketState {
  byUser: Record<string, string[]>;
  setIds: (user: string, ids: string[]) => void;
}

export const useFocusBasketStore = create<FocusBasketState>()(
  persist(
    (set) => ({
      byUser: {},
      setIds: (user, ids) =>
        set((s) => ({ byUser: { ...s.byUser, [user]: ids } })),
    }),
    {
      name: 'movestack:focus-basket',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

/** Pure basket edits, kept apart so they can be tested. */
export const basket = {
  add: (ids: string[], add: string[]) => {
    const fresh = [...new Set(add)].filter((id) => !ids.includes(id));
    return { ids: [...ids, ...fresh], added: fresh };
  },
  remove: (ids: string[], id: string) => ({
    ids: ids.filter((x) => x !== id),
    index: ids.indexOf(id),
  }),
  insertAt: (ids: string[], id: string, index: number) => {
    if (ids.includes(id)) return ids;
    const next = [...ids];
    next.splice(index < 0 ? next.length : Math.min(index, next.length), 0, id);
    return next;
  },
  move: (ids: string[], id: string, direction: -1 | 1) => {
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return ids;
    const next = [...ids];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  },
};
