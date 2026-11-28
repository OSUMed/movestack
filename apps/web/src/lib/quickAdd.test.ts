import { describe, expect, it, vi } from 'vitest';
import { cadenceToInput } from './frequency';
import {
  freshProgress,
  providerFor,
  runQuickAdd,
  type QuickAddApi,
} from './quickAdd';

describe('quick add', () => {
  it('maps cadence choices to frequency and weekly target', () => {
    expect(cadenceToInput('three_per_week', 0)).toEqual({
      frequency: 'three_per_week',
      targetPerWeek: 3,
    });
    expect(cadenceToInput('daily', 0)).toEqual({
      frequency: 'daily',
      targetPerWeek: 7,
    });
    expect(cadenceToInput('custom', 5)).toEqual({
      frequency: null,
      targetPerWeek: 5,
    });
  });

  it('recognises video providers', () => {
    expect(providerFor('https://www.youtube.com/watch?v=1')).toBe('youtube');
    expect(providerFor('https://youtu.be/1')).toBe('youtube');
    expect(providerFor('https://vimeo.com/1')).toBe('vimeo');
    expect(providerFor('https://www.instagram.com/p/1')).toBe('instagram');
    expect(providerFor('https://example.com/v')).toBe('external');
  });

  it('resumes after a partial failure without creating a duplicate', async () => {
    const post = vi.fn(async (path: string) => {
      if (path === '/exercises') return { id: 'e1', media: [] };
      if (
        path === '/collections/c2/exercises' &&
        post.mock.calls.filter((c) => c[0] === path).length === 1
      ) {
        throw new Error('network');
      }
      return {};
    });
    const get = vi.fn(async (path: string) =>
      path.startsWith('/collections/')
        ? { exercises: [] }
        : { id: 'e1', media: [] },
    );
    const api = { get, post } as unknown as QuickAddApi;
    const progress = freshProgress();
    const args = {
      input: { name: 'X' },
      collectionIds: ['c1', 'c2'],
      videoUrl: '',
    };
    await expect(runQuickAdd(api, progress, args)).rejects.toThrow('network');
    await runQuickAdd(api, progress, args);
    expect(post.mock.calls.filter((c) => c[0] === '/exercises')).toHaveLength(
      1,
    );
    expect(
      post.mock.calls.filter((c) => c[0] === '/collections/c1/exercises'),
    ).toHaveLength(1);
  });
});
