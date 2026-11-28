import { haptics } from '@/lib/haptics';
import { useAuthStore } from '@/stores/authStore';
import { basket, useFocusBasketStore } from '@/stores/focusBasketStore';
import { toast } from '@/stores/toastStore';

const EMPTY: string[] = [];

/** The signed-in account's Focus basket, with acknowledgments and Undo. */
export function useFocusBasket() {
  const user = useAuthStore((s) => s.session?.user.id) ?? '';
  const ids = useFocusBasketStore((s) => s.byUser[user] ?? EMPTY);
  const read = () => useFocusBasketStore.getState().byUser[user] ?? EMPTY;
  const write = (next: string[]) =>
    useFocusBasketStore.getState().setIds(user, next);

  function add(exerciseIds: string[]) {
    const { ids: next, added } = basket.add(read(), exerciseIds);
    if (added.length === 0) {
      toast('Already in Focus');
      return;
    }
    write(next);
    haptics.tick();
    toast(
      added.length === 1 ? 'Added to Focus' : `${added.length} added to Focus`,
      // Undo removes only what this action added.
      () => write(read().filter((id) => !added.includes(id))),
    );
  }

  function remove(exerciseId: string) {
    const { ids: next, index } = basket.remove(read(), exerciseId);
    if (index < 0) return;
    write(next);
    toast('Removed from Focus', () =>
      write(basket.insertAt(read(), exerciseId, index)),
    );
  }

  function clear() {
    const before = read();
    if (before.length === 0) return;
    write([]);
    toast('Focus cleared', () => write(before));
  }

  return {
    ids,
    has: (id: string) => ids.includes(id),
    add,
    remove,
    toggle: (id: string) => (ids.includes(id) ? remove(id) : add([id])),
    move: (id: string, direction: -1 | 1) =>
      write(basket.move(read(), id, direction)),
    clear,
    /** The new order after a drag (same ids, rearranged). */
    setOrder: (next: string[]) => {
      const current = read();
      if (
        next.length === current.length &&
        next.every((id) => current.includes(id))
      )
        write(next);
    },
    /** Quietly drops one id (its exercise was deleted). */
    forget: (id: string) => write(read().filter((x) => x !== id)),
    /** Drops ids whose exercises no longer exist. */
    prune: (existing: Set<string>) => {
      const kept = read().filter((id) => existing.has(id));
      if (kept.length !== read().length) write(kept);
    },
  };
}
