import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() },
}));

const { basket } = await import('./focusBasketStore');

describe('focus basket edits', () => {
  it('adds without duplicates and reports only what was new', () => {
    expect(basket.add(['a'], ['a', 'b', 'b', 'c'])).toEqual({
      ids: ['a', 'b', 'c'],
      added: ['b', 'c'],
    });
  });

  it('removes and remembers where it was, for Undo', () => {
    expect(basket.remove(['a', 'b', 'c'], 'b')).toEqual({
      ids: ['a', 'c'],
      index: 1,
    });
  });

  it('restores to the previous position, never duplicating', () => {
    expect(basket.insertAt(['a', 'c'], 'b', 1)).toEqual(['a', 'b', 'c']);
    expect(basket.insertAt(['a', 'b'], 'b', 0)).toEqual(['a', 'b']);
    expect(basket.insertAt(['a'], 'z', 9)).toEqual(['a', 'z']);
  });

  it('moves up and down within bounds', () => {
    expect(basket.move(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(basket.move(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(basket.move(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c']);
  });
});
