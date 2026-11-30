import { describe, expect, it } from 'vitest';
import {
  BOARD_PAD,
  CARD_GAP,
  CARD_H,
  COL_GAP,
  COL_HEADER_H,
  EDGE,
  PLAN_HORIZONS,
  boardContentWidth,
  autoScrollStep,
  browserActions,
  cardActions,
  columnAt,
  columnWidth,
  horizonDays,
  insertionIndex,
  moveId,
  nearestSplit,
  rangeLabel,
  relativeDay,
  scheduledDates,
  todayQueueOnly,
} from './planWorkspace';
import type { Exercise, PlanItem, TodayItem } from './types';

const rect = { pageX: 0, pageY: 500, width: 402, height: 300 };
const colW = 158;

describe('board geometry', () => {
  it('fits two columns and a glimpse on a standard iPhone, within bounds', () => {
    expect(columnWidth(402)).toBe(Math.floor((402 - 32 - 10 - 36) / 2));
    expect(columnWidth(320)).toBe(132);
    expect(columnWidth(1024)).toBe(196);
  });

  it('finds the column under the finger, counting scroll and gaps', () => {
    const y = 600;
    expect(columnAt(BOARD_PAD + 5, y, rect, 0, colW, 5)).toBe(0);
    // In the gap after column 0: still column 0.
    expect(columnAt(BOARD_PAD + colW + 4, y, rect, 0, colW, 5)).toBe(0);
    expect(columnAt(BOARD_PAD + colW + COL_GAP + 1, y, rect, 0, colW, 5)).toBe(
      1,
    );
    // Scrolled one column over, the same point is the next column.
    expect(columnAt(BOARD_PAD + 5, y, rect, colW + COL_GAP, colW, 5)).toBe(1);
  });

  it('uses the same horizontal positions for two stacked weeks', () => {
    const count = PLAN_HORIZONS.fortnight;
    const end = boardContentWidth(PLAN_HORIZONS.week, colW) - rect.width;
    const x = rect.width - BOARD_PAD - 1;
    expect(columnAt(x, 600, rect, end, colW, count, 2)).toBe(6);
    expect(columnAt(x, 700, rect, end, colW, count, 2)).toBe(13);
    expect(columnAt(x, 650, rect, end, colW, count, 2)).toBe(-1);
  });

  it('keeps the resized week divider outside both drop targets', () => {
    const options = [14, 2, 0.7, 44] as const;
    expect(columnAt(50, 665, rect, 0, colW, ...options)).toBe(0);
    expect(columnAt(50, 701, rect, 0, colW, ...options)).toBe(-1);
    expect(columnAt(50, 751, rect, 0, colW, ...options)).toBe(7);
  });

  it('reports no column outside the board or past the last day', () => {
    expect(columnAt(50, 400, rect, 0, colW, 5)).toBe(-1);
    expect(columnAt(5, 600, rect, 0, colW, 5)).toBe(-1);
    expect(columnAt(380, 600, rect, 2000, colW, 5)).toBe(-1);
  });

  it('computes the insertion slot within a column, with its scroll', () => {
    const top = rect.pageY + COL_HEADER_H;
    expect(insertionIndex(top + 2, rect, 0, 3)).toBe(0);
    expect(insertionIndex(top + CARD_H + CARD_GAP, rect, 0, 3)).toBe(1);
    expect(insertionIndex(top + 2000, rect, 0, 3)).toBe(3);
    expect(insertionIndex(top + 2, rect, (CARD_H + CARD_GAP) * 2, 3)).toBe(2);
  });

  it('auto-scrolls only near the side edges, faster deeper in', () => {
    expect(autoScrollStep(200, rect)).toBe(0);
    expect(autoScrollStep(2, rect)).toBeLessThan(0);
    expect(autoScrollStep(400, rect)).toBeGreaterThan(0);
    expect(Math.abs(autoScrollStep(2, rect))).toBeGreaterThan(
      Math.abs(autoScrollStep(EDGE - 2, rect)),
    );
  });
});

describe('divider', () => {
  it('snaps to the nearest position, projecting the release velocity', () => {
    expect(nearestSplit(0.52, 0)).toBe('balanced');
    expect(nearestSplit(0.6, 0)).toBe('browse');
    expect(nearestSplit(0.5, -1.5)).toBe('schedule');
    expect(nearestSplit(0.5, 1.5)).toBe('browse');
  });

  it('snaps fully closed when the board is expanded', () => {
    expect(nearestSplit(0.04, 0)).toBe('board');
    expect(nearestSplit(0.32, 0)).toBe('schedule');
  });
});

describe('ordering', () => {
  it('moves an id to an insertion slot measured with it still in place', () => {
    expect(moveId(['a', 'b', 'c'], 'a', 3)).toEqual(['b', 'c', 'a']);
    expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveId(['a', 'b', 'c'], 'a', 1)).toEqual(['a', 'b', 'c']);
    expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'a', 'c']);
  });
});

describe('dates', () => {
  it('builds the horizon and labels its range', () => {
    expect(horizonDays('2026-11-28')).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(rangeLabel(horizonDays('2026-11-28'))).toMatch(/Nov 28 – Dec 4/);
    const fortnight = horizonDays('2026-11-28', PLAN_HORIZONS.fortnight);
    expect(fortnight).toHaveLength(14);
    expect(fortnight[13]).toBe('2026-12-11');
    expect(rangeLabel(fortnight)).toMatch(/Nov 28 – Dec 11/);
  });

  it('names days relative to today', () => {
    expect(relativeDay('2026-11-28', '2026-11-28')).toBe('Today');
    expect(relativeDay('2026-11-29', '2026-11-28')).toBe('Tomorrow');
  });
});

const item = (over: Partial<PlanItem>): PlanItem =>
  ({
    id: 'i',
    ownerId: '',
    date: '2026-11-28',
    targetType: 'exercise',
    targetId: 'e1',
    position: 0,
    createdAt: '',
    updatedAt: '',
    ...over,
  }) as PlanItem;

describe('scheduling context', () => {
  it('collects the dates each target is on', () => {
    const map = scheduledDates([
      item({ id: '1', date: '2026-11-30' }),
      item({ id: '2', date: '2026-11-28' }),
      item({ id: '3', targetType: 'collection', targetId: 'c1' }),
    ]);
    expect(map.get('exercise:e1')).toEqual(['2026-11-28', '2026-11-30']);
    expect(map.get('collection:c1')).toEqual(['2026-11-28']);
  });
});

describe('browser menu', () => {
  const today = '2026-11-28';

  it('prioritizes the selected day, then Today and Tomorrow', () => {
    const groups = browserActions({
      today,
      destination: '2026-12-01',
      onDates: [],
      hasContents: true,
    });
    expect(groups[0]).toEqual([
      { kind: 'add', date: '2026-12-01' },
      { kind: 'add', date: '2026-11-28' },
      { kind: 'add', date: '2026-11-29' },
      { kind: 'choose' },
    ]);
    expect(groups[1]).toEqual([{ kind: 'browse' }, { kind: 'details' }]);
  });

  it('hides days the item is already on and duplicate destinations', () => {
    const groups = browserActions({
      today,
      destination: today,
      onDates: ['2026-11-29'],
      hasContents: false,
    });
    expect(groups[0]).toEqual([
      { kind: 'add', date: today },
      { kind: 'choose' },
    ]);
    expect(groups[1]).toEqual([{ kind: 'details' }]);
  });
});

describe('card menu', () => {
  const today = '2026-11-28';
  const labels = (date: string) =>
    cardActions({ date, today })[0].map((a) =>
      a.kind === 'move' ? a.label : a.kind,
    );

  it('never offers a move that changes nothing', () => {
    expect(labels(today)).toEqual(['Move to Tomorrow', 'One day earlier']);
    expect(labels('2026-11-29')).toEqual(['Move to Today', 'One day later']);
    expect(labels('2026-12-01')).toEqual([
      'Move to Today',
      'Move to Tomorrow',
      'One day earlier',
      'One day later',
    ]);
  });

  it('only allows removing a deleted target', () => {
    expect(cardActions({ date: today, today, missing: true })).toEqual([
      [{ kind: 'remove' }],
    ]);
  });
});

it('adds Today-only exercises without duplicating real exercise cards', () => {
  const queue = ['one', 'two'].map((exerciseId, position): TodayItem => ({
    id: 'queue-' + exerciseId,
    exerciseId,
    position,
    exercise: { id: exerciseId } as Exercise,
  }));
  const existing = [
    { targetType: 'exercise', targetId: 'one' },
    { targetType: 'collection', targetId: 'two' },
  ] as PlanItem[];
  expect(todayQueueOnly(existing, queue)).toEqual([queue[1]]);
  expect(todayQueueOnly([], queue)).toEqual(queue);
});
