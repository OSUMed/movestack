'use client';

import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PlanCard } from './PlanCard';
import { PlanDayMenu } from './PlanDayMenu';
import { addLocalDays } from '@/lib/date';
import { localDate } from '@/hooks/usePractice';
import { cn } from '@/lib/utils';
import type { PlanItem, PlanTargetType } from '@/lib/types';
import type { Selected, WindowSize } from './PlanWorkspace';

function parseDate(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function itemName(item: PlanItem) {
  return (
    item.exercise?.name ?? item.collection?.name ?? item.workout?.name ?? ''
  );
}

function itemSublabel(item: PlanItem) {
  const count =
    item.collection?.exercises?.length ?? item.workout?.exercises?.length;
  return count != null
    ? `${count} exercise${count === 1 ? '' : 's'}`
    : undefined;
}

function SortableCalendarCard({
  item,
  selected,
  days,
  onSelect,
  onMove,
  onRemove,
}: {
  item: PlanItem;
  selected: Selected | null;
  days: string[];
  onSelect: (type: PlanTargetType, id: string) => void;
  onMove: (itemId: string, date: string) => void;
  onRemove: (itemId: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    data: {
      source: 'calendar',
      itemId: item.id,
      date: item.date,
      type: item.targetType,
    },
  });

  if (item.missing) {
    return (
      <PlanCard
        type={item.targetType}
        name=""
        missing
        draggable={false}
        onRemove={() => onRemove(item.id)}
      />
    );
  }

  const name = itemName(item);

  return (
    <PlanCard
      type={item.targetType}
      name={name}
      sublabel={itemSublabel(item)}
      selected={
        selected?.type === item.targetType && selected.id === item.targetId
      }
      dragHandleRef={setNodeRef}
      dragAttributes={attributes}
      dragListeners={listeners}
      isDragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={() => onSelect(item.targetType, item.targetId)}
      onRemove={() => onRemove(item.id)}
      extraAction={
        <PlanDayMenu
          label={`Move ${name}`}
          days={days}
          excludeDate={item.date}
          onPick={(date) => onMove(item.id, date)}
        />
      }
    />
  );
}

function DayColumn({
  date,
  items,
  days,
  selected,
  isToday,
  onSelect,
  onMove,
  onRemove,
}: {
  date: string;
  items: PlanItem[];
  days: string[];
  selected: Selected | null;
  isToday: boolean;
  onSelect: (type: PlanTargetType, id: string) => void;
  onMove: (itemId: string, date: string) => void;
  onRemove: (itemId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day:${date}`,
    data: { kind: 'day', date },
  });
  const sorted = [...items].sort((a, b) => a.position - b.position);
  const d = parseDate(date);
  const ariaLabel = d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      className={cn(
        'flex min-h-[220px] flex-col rounded-lg border p-2 transition-colors',
        isToday && 'border-primary/40 bg-primary/[0.04]',
        isOver && 'border-primary bg-primary/10',
      )}
    >
      <div className="mb-2 px-1" aria-label={ariaLabel}>
        <p className="text-xs font-medium text-muted-foreground">
          {d.toLocaleDateString(undefined, { weekday: 'short' })}
        </p>
        <p className={cn('text-sm font-semibold', isToday && 'text-primary')}>
          {d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </p>
      </div>
      <div
        ref={setNodeRef}
        className="flex min-h-[100px] flex-1 flex-col gap-1.5"
      >
        <SortableContext
          items={sorted.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          {sorted.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Nothing planned
            </p>
          ) : (
            sorted.map((item) => (
              <SortableCalendarCard
                key={item.id}
                item={item}
                days={days}
                selected={selected}
                onSelect={onSelect}
                onMove={onMove}
                onRemove={onRemove}
              />
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
}

export function PlanCalendar({
  days,
  windowSize,
  agendaDate,
  mobileDayCount = 1,
  onMobileDayCountChange,
  onDateSelect,
  onWindowSizeChange,
  items,
  isLoading,
  isError,
  selected,
  onPrev,
  onNext,
  onToday,
  onSelect,
  onMove,
  onRemove,
}: {
  days: string[];
  windowSize: WindowSize;
  agendaDate?: string;
  mobileDayCount?: 1 | 2;
  onMobileDayCountChange?: (count: 1 | 2) => void;
  onDateSelect?: (date: string) => void;
  onWindowSizeChange: (size: WindowSize) => void;
  items: PlanItem[];
  isLoading?: boolean;
  isError?: boolean;
  selected: Selected | null;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onSelect: (type: PlanTargetType, id: string) => void;
  onMove: (itemId: string, date: string) => void;
  onRemove: (itemId: string) => void;
}) {
  const today = localDate();
  const last = days.length - 1;
  const visibleDays = agendaDate
    ? Array.from({ length: mobileDayCount }, (_, i) =>
        addLocalDays(agendaDate, i),
      )
    : days;
  // 5 columns for the default window; 14 days wraps to 2 rows of 7 rather
  // than 14 cramped columns.
  const gridCols =
    windowSize === 3
      ? mobileDayCount === 2
        ? 'grid-cols-2'
        : 'grid-cols-1'
      : windowSize === 14
        ? 'grid-cols-7'
        : 'grid-cols-5';

  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">
          {days.length > 0 &&
            `${parseDate(days[0]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${parseDate(days[last]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {windowSize === 3 ? (
            <div
              className="inline-flex rounded-full border bg-muted/40 p-0.5"
              aria-label="Mobile plan view"
            >
              {([1, 2] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  aria-pressed={mobileDayCount === count}
                  onClick={() => onMobileDayCountChange?.(count)}
                  className={cn(
                    'min-h-9 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    mobileDayCount === count
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {count} {count === 1 ? 'day' : 'days'}
                </button>
              ))}
            </div>
          ) : (
            <div className="inline-flex rounded-full border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => onWindowSizeChange(5)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  windowSize === 5
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                5 days
              </button>
              <button
                type="button"
                onClick={() => onWindowSizeChange(14)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  windowSize === 14
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                2 weeks
              </button>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={
                agendaDate
                  ? mobileDayCount === 1
                    ? 'Previous day'
                    : 'Previous 2 days'
                  : `Previous ${windowSize} days`
              }
              onClick={onPrev}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={onToday}>
              <RotateCcw className="size-3.5" /> Today
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={
                agendaDate
                  ? mobileDayCount === 1
                    ? 'Next day'
                    : 'Next 2 days'
                  : `Next ${windowSize} days`
              }
              onClick={onNext}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
      {agendaDate && (
        <div
          className="mb-3 grid grid-cols-3 gap-2"
          aria-label="Choose a plan day"
        >
          {days.map((date) => {
            const count = items.filter((item) => item.date === date).length;
            return (
              <button
                key={date}
                type="button"
                aria-pressed={date === agendaDate}
                onClick={() => onDateSelect?.(date)}
                aria-label={`${parseDate(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${count} planned`}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-sm',
                  date === agendaDate
                    ? 'border-primary bg-primary/10 font-semibold text-primary'
                    : 'text-muted-foreground',
                )}
              >
                <span>
                  {parseDate(date).toLocaleDateString(undefined, {
                    weekday: 'short',
                    day: 'numeric',
                  })}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.5 rounded-full',
                    count ? 'bg-primary' : 'bg-transparent',
                  )}
                />
              </button>
            );
          })}
        </div>
      )}
      {isError && (
        <p role="alert" className="mb-2 text-sm text-destructive">
          Could not load your plan.
        </p>
      )}
      {isLoading ? (
        <div className={cn('grid gap-2', gridCols)}>
          {visibleDays.map((d) => (
            <Skeleton key={d} className="h-56 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className={cn('grid gap-2', gridCols)}>
          {visibleDays.map((date) => (
            <DayColumn
              key={date}
              date={date}
              days={days}
              items={items.filter((i) => i.date === date)}
              selected={selected}
              isToday={date === today}
              onSelect={onSelect}
              onMove={onMove}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
