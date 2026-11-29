import { describe, expect, it } from 'vitest';
import { orderToday } from './todayOrder';

const rows = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const done = new Set(['b', 'd']);
const isDone = (r: { id: string }) => done.has(r.id);
const ids = (entries: ReturnType<typeof orderToday>['entries']) =>
  entries.map((e) => e.id);

describe('orderToday', () => {
  it('puts pending first and folds ticked ones behind Completed while in progress', () => {
    const r = orderToday(rows, isDone, { grouping: true, open: false });
    expect(ids(r.entries)).toEqual(['a', 'c', 'completed-group']);
    expect(r.done.map((x) => x.id)).toEqual(['b', 'd']);
  });

  it('shows the ticked ones, in order, once the group is open', () => {
    const r = orderToday(rows, isDone, { grouping: true, open: true });
    expect(ids(r.entries)).toEqual(['a', 'c', 'completed-group', 'b', 'd']);
  });

  it('shows every row, in the same order, when not grouping (closing, ended)', () => {
    const r = orderToday(rows, isDone, { grouping: false, open: false });
    expect(ids(r.entries)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('has no Completed entry when nothing is ticked', () => {
    const r = orderToday(rows, () => false, { grouping: true, open: false });
    expect(ids(r.entries)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps the Completed entry when everything is ticked', () => {
    const r = orderToday(rows, () => true, { grouping: true, open: false });
    expect(ids(r.entries)).toEqual(['completed-group']);
  });
});
