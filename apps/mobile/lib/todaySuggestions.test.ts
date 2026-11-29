import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { todaySuggestions } from './todaySuggestions';
import type { Exercise, PracticeStats } from './types';
it('suggests outstanding goals, excludes assigned and sleeping exercises, and restores removed suggestions', () => {
  const exercises = ['a', 'b', 'sleep'].map((id, i) => ({
    id,
    name: id,
    priority: i + 1,
    targetPerWeek: 2,
    archivedAt: id === 'sleep' ? '2020-01-01' : null,
  })) as Exercise[];
  const stats = exercises.map((e) => ({
    exerciseId: e.id,
    weekCount: 0,
    targetPerWeek: 2,
  })) as PracticeStats[];
  // Equal need: higher priority first.
  expect(
    todaySuggestions(exercises, stats, []).map((s) => s.exercise.id),
  ).toEqual(['b', 'a']);
  expect(
    todaySuggestions(exercises, stats, ['b']).map((s) => s.exercise.id),
  ).toEqual(['a']);
  expect(
    todaySuggestions(exercises, stats, []).map((s) => s.exercise.id),
  ).toContain('b');
});
it('keeps the Suggested exercises surface and direct add action wired into Today', () => {
  const source = readFileSync(
    new URL('../app/(tabs)/index.tsx', import.meta.url),
    'utf8',
  );
  // Collapsed by default into a compact row (Quiet Joy's "possibilities on
  // demand"); the heading text changed but the surface and the add action
  // must stay.
  expect(source).toContain('Suggested for you');
  expect(source).toContain('actions.addToToday([exercise.id])');
  expect(source).toContain('todaySuggestions(');
});
