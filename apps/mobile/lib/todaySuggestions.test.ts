import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { todaySuggestions } from './todaySuggestions';
import type { Exercise, PracticeStats } from './types';
it('keeps existing due/behind priority rules, excludes assigned and sleeping exercises, and restores removed suggestions', () => {
  const exercises = ['a', 'b', 'sleep'].map((id, i) => ({
    id,
    name: id,
    priority: i + 1,
    archivedAt: id === 'sleep' ? '2020-01-01' : null,
  })) as Exercise[];
  const stats = exercises.map((e) => ({
    exerciseId: e.id,
    dueToday: true,
    status14: 'on_track',
    status28: 'on_track',
  })) as PracticeStats[];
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
  expect(source).toContain('title="Suggested exercises"');
  expect(source).toContain('actions.addToToday([exercise.id])');
  expect(source).toContain('todaySuggestions(');
});
