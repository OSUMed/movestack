/**
 * Keys with a request already on the way. `claim` is synchronous, so a
 * second tap in the same frame (before React rerenders the row as done)
 * cannot start a duplicate request for the same key.
 */
export function createInflight() {
  const held = new Set<string>();
  return {
    /** Marks the free keys as in flight and returns them; keys already in
     * flight are left out. */
    claim(keys: readonly string[]): string[] {
      const free = [...new Set(keys)].filter((key) => !held.has(key));
      for (const key of free) held.add(key);
      return free;
    },
    release(keys: readonly string[]) {
      for (const key of keys) held.delete(key);
    },
  };
}
