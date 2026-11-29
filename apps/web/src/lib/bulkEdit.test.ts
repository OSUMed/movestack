import { describe, expect, it } from 'vitest';
import { buildBulkUpdate, isSleeping, pruneDraft, sameIdSet } from './bulkEdit';

const exercises = [
  {
    id: 'a',
    priority: 3,
    targetPerWeek: 7,
    archivedAt: null,
    collectionExercises: [{ collection: { id: 'c1', name: 'Hips' } }],
  },
  {
    id: 'b',
    priority: 2,
    targetPerWeek: 0,
    archivedAt: '2026-11-01T00:00:00Z',
  },
];

describe('bulk edit draft', () => {
  it('compares id sets regardless of order', () => {
    expect(sameIdSet(['x', 'y'], ['y', 'x'])).toBe(true);
    expect(sameIdSet(['x'], ['x', 'y'])).toBe(false);
  });

  it('drops entries that match the saved exercise again', () => {
    const { draft } = pruneDraft(
      { a: { priority: 3 }, b: { priority: 4 } },
      exercises,
      [],
    );
    expect(draft).toEqual({ b: { priority: 4 } });
  });

  it('drops new collections nothing references', () => {
    const result = pruneDraft(
      { a: { collectionIds: ['c1', 'temp-1'] } },
      exercises,
      [
        { tempId: 'temp-1', name: 'New' },
        { tempId: 'temp-2', name: 'Unused' },
      ],
    );
    expect(result.newCollections).toEqual([{ tempId: 'temp-1', name: 'New' }]);
  });

  it('applies sleep and wake from the draft', () => {
    expect(isSleeping(exercises[0], { a: { archived: true } })).toBe(true);
    expect(isSleeping(exercises[1], {})).toBe(true);
    expect(isSleeping(exercises[1], { b: { archived: false } })).toBe(false);
  });

  it('builds a body with only the changed fields', () => {
    const body = buildBulkUpdate(
      {
        a: { priority: 5, targetPerWeek: 7, collectionIds: ['temp-1'] },
        b: { archived: false, targetPerWeek: 2 },
      },
      exercises,
      [{ tempId: 'temp-1', name: 'Mobility' }],
    );
    expect(body).toEqual({
      newCollections: [{ tempId: 'temp-1', name: 'Mobility' }],
      updates: [
        { id: 'a', priority: 5, collectionIds: ['temp-1'] },
        { id: 'b', targetPerWeek: 2, archived: false },
      ],
    });
  });
});
