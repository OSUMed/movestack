import { describe, expect, it } from 'vitest';
import {
  EMPTY_SPOTLIGHT,
  moveInOrder,
  orderCollections,
  resolveSpotlight,
  toggleSpotlightCollection,
  toggleSpotlightExercise,
} from './spotlight';

describe('Spotlight selection', () => {
  it('toggles exercises and collections independently', () => {
    const on = toggleSpotlightCollection(
      toggleSpotlightExercise(EMPTY_SPOTLIGHT, 'e1'),
      'c1',
    );
    expect(on).toEqual({ exercises: ['e1'], collections: ['c1'] });
    expect(toggleSpotlightExercise(on, 'e1').exercises).toEqual([]);
    expect(EMPTY_SPOTLIGHT).toEqual({ exercises: [], collections: [] });
  });

  it('resolves direct picks plus every exercise in a spotlighted collection, once', () => {
    const collectionsOf = (id: string) =>
      ({ e1: ['c1'], e2: ['c1', 'c2'], e3: ['c3'] })[id] ?? [];
    expect(
      [
        ...resolveSpotlight(
          { exercises: ['e2', 'e4'], collections: ['c1'] },
          ['e1', 'e2', 'e3', 'e4'],
          collectionsOf,
        ),
      ].sort(),
    ).toEqual(['e1', 'e2', 'e4']);
  });
});

describe('collection order', () => {
  const collections = [
    { id: 'a', name: 'Zeta' },
    { id: 'b', name: 'Alpha' },
    { id: 'c', name: 'Mid' },
  ];

  it('puts the saved order first and the rest by name', () => {
    expect(orderCollections(collections, ['c']).map((c) => c.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });

  it('moves one step at a time and stops at the ends', () => {
    expect(moveInOrder(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b']);
    expect(moveInOrder(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
  });
});
