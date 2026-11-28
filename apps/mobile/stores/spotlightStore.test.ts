import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() },
}));

const { spotlight, EMPTY_SPOTLIGHT } = await import('./spotlightStore');

describe('spotlight edits', () => {
  it('toggles an exercise on and back off', () => {
    const on = spotlight.toggleExercise(EMPTY_SPOTLIGHT, 'a');
    expect(on.exercises).toEqual(['a']);
    expect(spotlight.toggleExercise(on, 'a').exercises).toEqual([]);
  });

  it('toggles a collection without touching exercises', () => {
    const start = { exercises: ['a'], collections: [] };
    const on = spotlight.toggleCollection(start, 'c1');
    expect(on).toEqual({ exercises: ['a'], collections: ['c1'] });
  });
});

describe('spotlight resolve', () => {
  const collectionsOf = (id: string): string[] =>
    ({ a: ['c1'], b: ['c1', 'c2'], c: ['c2'], d: [] })[id] ?? [];

  it('includes directly picked exercises', () => {
    const s = { exercises: ['d'], collections: [] };
    expect(spotlight.resolve(s, ['a', 'b', 'c', 'd'], collectionsOf)).toEqual(
      new Set(['d']),
    );
  });

  it('expands a spotlighted collection to its exercises', () => {
    const s = { exercises: [], collections: ['c1'] };
    expect(spotlight.resolve(s, ['a', 'b', 'c', 'd'], collectionsOf)).toEqual(
      new Set(['a', 'b']),
    );
  });

  it('deduplicates an exercise reached both directly and through a collection, or through two collections', () => {
    const s = { exercises: ['a'], collections: ['c1', 'c2'] };
    const resolved = spotlight.resolve(s, ['a', 'b', 'c', 'd'], collectionsOf);
    expect(resolved).toEqual(new Set(['a', 'b', 'c']));
  });

  it('resolves to nothing when nothing is spotlighted', () => {
    expect(
      spotlight.resolve(EMPTY_SPOTLIGHT, ['a', 'b'], collectionsOf),
    ).toEqual(new Set());
  });
});
