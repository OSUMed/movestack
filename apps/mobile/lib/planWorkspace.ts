import { dateLabel, shiftDate } from './practiceHistory';
import type { PlanItem, PlanTargetType, TodayItem } from './types';

/**
 * Pure rules for the mobile Plan workspace: board geometry, hit testing,
 * divider snapping and which contextual actions make sense. Kept free of
 * React so the drag math and menu logic are tested directly. Functions
 * marked 'worklet' also run on the UI thread during a drag.
 */

export const PLAN_WEEK_DAYS = 7;
export const PLAN_HORIZONS = {
  week: PLAN_WEEK_DAYS,
  fortnight: PLAN_WEEK_DAYS * 2,
} as const;
export type PlanHorizon = keyof typeof PLAN_HORIZONS;
export const BOARD_PAD = 16;
export const COL_GAP = 10;
/** A sliver of the next column, so it's obvious the board scrolls. */
export const COL_GLIMPSE = 36;
export const COL_HEADER_H = 52;
export const WEEK_ROW_GAP = 8;
export const WEEK_RESIZE_GAP = 44;
export const CARD_H = 68;
export const CARD_GAP = 8;
/** How close to the board's side edge a drag starts auto-scrolling. */
export const EDGE = 44;
export const MAX_AUTOSCROLL = 9;

export const SPLITS = {
  browse: 0.65,
  balanced: 0.5,
  schedule: 0.35,
  board: 0,
} as const;
export type SplitName = keyof typeof SPLITS;
export const SPLIT_ORDER: SplitName[] = [
  'browse',
  'balanced',
  'schedule',
  'board',
];
/** Two columns plus a glimpse of the third, never so narrow names wrap
 * into illegibility or so wide only one fits. */
export function columnWidth(screenWidth: number) {
  const fit = (screenWidth - BOARD_PAD * 2 - COL_GAP - COL_GLIMPSE) / 2;
  return Math.max(132, Math.min(196, Math.floor(fit)));
}

export function boardContentWidth(count: number, colW: number) {
  'worklet';
  return BOARD_PAD * 2 + count * colW + Math.max(0, count - 1) * COL_GAP;
}

export interface BoardRect {
  pageX: number;
  pageY: number;
  width: number;
  height: number;
}

export function boardRowRect(
  rect: BoardRect,
  row: number,
  rows: number,
  fraction = 0.5,
  gap = WEEK_ROW_GAP,
): BoardRect {
  'worklet';
  if (rows === 1) return rect;
  const height = Math.max(0, rect.height - gap);
  const firstHeight = height * fraction;
  return row === 0
    ? { ...rect, height: firstHeight }
    : {
        ...rect,
        pageY: rect.pageY + firstHeight + gap,
        height: height - firstHeight,
      };
}

/** The day column under a point (window coords), or -1. */
export function columnAt(
  x: number,
  y: number,
  rect: BoardRect,
  scrollX: number,
  colW: number,
  count: number,
  rows = 1,
  fraction = 0.5,
  gap = WEEK_ROW_GAP,
) {
  'worklet';
  if (
    x < rect.pageX ||
    x > rect.pageX + rect.width ||
    y < rect.pageY ||
    y > rect.pageY + rect.height
  )
    return -1;
  const local = x - rect.pageX - BOARD_PAD + scrollX;
  if (local < 0) return -1;
  const col = Math.floor(local / (colW + COL_GAP));
  // The gap after a column still counts as that column - generous targets.
  const columns = count / rows;
  if (col >= columns) return -1;
  const first = boardRowRect(rect, 0, rows, fraction, gap);
  const row = rows > 1 && y > first.pageY + first.height ? 1 : 0;
  const bounds = boardRowRect(rect, row, rows, fraction, gap);
  if (y < bounds.pageY) return -1;
  return y <= bounds.pageY + bounds.height ? row * columns + col : -1;
}

/** Where a card dropped at window y would land within its column's list
 * (0..count), given that column's own vertical scroll. */
export function insertionIndex(
  y: number,
  rect: BoardRect,
  columnScroll: number,
  count: number,
) {
  'worklet';
  const local = y - rect.pageY - COL_HEADER_H + columnScroll;
  const idx = Math.round(local / (CARD_H + CARD_GAP));
  return Math.max(0, Math.min(count, idx));
}

/** Horizontal auto-scroll step for a finger at x: zero away from the
 * edges, growing (gently) the deeper it sits in the edge band. */
export function autoScrollStep(x: number, rect: BoardRect) {
  'worklet';
  const left = x - rect.pageX;
  const right = rect.pageX + rect.width - x;
  if (left >= 0 && left < EDGE)
    return -Math.ceil(MAX_AUTOSCROLL * (1 - left / EDGE));
  if (right >= 0 && right < EDGE)
    return Math.ceil(MAX_AUTOSCROLL * (1 - right / EDGE));
  return 0;
}

/** Releases settle on a snap: the release point projected along its
 * velocity, nearest snap wins. Velocity is in fractions per second. */
export function nearestSplit(fraction: number, velocity: number): SplitName {
  'worklet';
  const projected = fraction + velocity * 0.12;
  let best: SplitName = 'balanced';
  let bestDist = Infinity;
  for (const name of SPLIT_ORDER) {
    const d = Math.abs(SPLITS[name] - projected);
    if (d < bestDist) {
      bestDist = d;
      best = name;
    }
  }
  return best;
}

export function moveId(ids: string[], id: string, to: number) {
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const next = ids.filter((x) => x !== id);
  // An index measured with the card still in place shifts once it's lifted.
  const target = Math.max(0, Math.min(next.length, to > from ? to - 1 : to));
  next.splice(target, 0, id);
  return next;
}

export const horizonDays = (start: string, count = PLAN_WEEK_DAYS) =>
  Array.from({ length: count }, (_, i) => shiftDate(start, i));

export function rangeLabel(days: string[]) {
  if (days.length === 0) return '';
  const first = days[0];
  const last = days[days.length - 1];
  const short = { month: 'short', day: 'numeric' } as const;
  return first.slice(0, 7) === last.slice(0, 7)
    ? `${dateLabel(first, short)} – ${Number(last.slice(8))}`
    : `${dateLabel(first, short)} – ${dateLabel(last, short)}`;
}

/** "Today", "Tomorrow", otherwise the weekday ("Mon") within a week,
 * else "Mon, Dec 8". */
export function relativeDay(date: string, today: string) {
  if (date === today) return 'Today';
  if (date === shiftDate(today, 1)) return 'Tomorrow';
  if (date === shiftDate(today, -1)) return 'Yesterday';
  const diff =
    (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) /
    86_400_000;
  if (diff > 0 && diff < 7) return dateLabel(date, { weekday: 'long' });
  return dateLabel(date, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function itemName(item: PlanItem) {
  return (
    item.exercise?.name ?? item.collection?.name ?? item.workout?.name ?? ''
  );
}

export function exerciseCountLabel(count: number | undefined | null) {
  return count == null
    ? undefined
    : `${count} exercise${count === 1 ? '' : 's'}`;
}

export function itemSublabel(item: PlanItem) {
  const count = exerciseCountLabel(
    item.collection?.exercises?.length ?? item.workout?.exercises?.length,
  );
  // A collection is a block to pick exercises from; it's never checked off.
  return item.targetType === 'collection'
    ? ['Choose exercises', count].filter(Boolean).join(' · ')
    : count;
}

export const targetKey = (type: PlanTargetType, id: string) => `${type}:${id}`;

/** For each scheduled target, the dates it's on (within loaded windows). */
export function scheduledDates(items: PlanItem[]) {
  const map = new Map<string, string[]>();
  for (const item of items) {
    const key = targetKey(item.targetType, item.targetId);
    const list = map.get(key) ?? [];
    if (!list.includes(item.date)) list.push(item.date);
    map.set(key, list.sort());
  }
  return map;
}

export function isScheduledOn(
  items: PlanItem[],
  type: PlanTargetType,
  id: string,
  date: string,
) {
  return items.some(
    (i) => i.date === date && i.targetType === type && i.targetId === id,
  );
}

export type BrowserAction =
  | { kind: 'add'; date: string }
  | { kind: 'choose' }
  | { kind: 'browse' }
  | { kind: 'details' };

/**
 * A library entity's menu: the selected destination, Today and Tomorrow first, skipping any it's already on, then Choose date,
 * then the inspection actions.
 */
export function browserActions(o: {
  today: string;
  destination: string | null;
  onDates: string[];
  hasContents: boolean;
}): BrowserAction[][] {
  const tomorrow = shiftDate(o.today, 1);
  const quick = [o.destination, o.today, tomorrow]
    .filter((d): d is string => !!d)
    .filter((d, i, all) => all.indexOf(d) === i)
    .filter((d) => !o.onDates.includes(d))
    .map((date) => ({ kind: 'add' as const, date }));
  return [
    [...quick, { kind: 'choose' as const }],
    [
      ...(o.hasContents ? [{ kind: 'browse' as const }] : []),
      { kind: 'details' as const },
    ],
  ];
}

export type CardAction =
  | { kind: 'move'; date: string; label: string }
  | { kind: 'moveTo' }
  | { kind: 'also' }
  | { kind: 'details' }
  | { kind: 'remove' };

/** A scheduled card's menu: relative moves that actually change something,
 * then distant moves and copies, then details and removal. A missing
 * (deleted) target can only be removed. */
export function cardActions(o: {
  date: string;
  today: string;
  missing?: boolean;
}): CardAction[][] {
  if (o.missing) return [[{ kind: 'remove' }]];
  const tomorrow = shiftDate(o.today, 1);
  const moves: CardAction[] = [];
  if (o.date !== o.today)
    moves.push({ kind: 'move', date: o.today, label: 'Move to Today' });
  if (o.date !== tomorrow)
    moves.push({ kind: 'move', date: tomorrow, label: 'Move to Tomorrow' });
  const earlier = shiftDate(o.date, -1);
  const later = shiftDate(o.date, 1);
  if (earlier !== o.today && earlier !== tomorrow)
    moves.push({ kind: 'move', date: earlier, label: 'One day earlier' });
  if (later !== o.today && later !== tomorrow)
    moves.push({ kind: 'move', date: later, label: 'One day later' });
  return [
    moves,
    [{ kind: 'moveTo' }, { kind: 'also' }],
    [{ kind: 'details' }],
    [{ kind: 'remove' }],
  ];
}

/** Today also has its own queue. Show exercises without a matching Plan card. */
export function todayQueueOnly(
  planned: readonly PlanItem[],
  queued: readonly TodayItem[],
) {
  const plannedExercises = new Set(
    planned
      .filter((item) => item.targetType === 'exercise')
      .map((item) => item.targetId),
  );
  return queued.filter((item) => !plannedExercises.has(item.exerciseId));
}
