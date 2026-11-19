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
import { localDate } from '@/hooks/usePractice';
import { cn } from '@/lib/utils';
import type { PlanItem, PlanTargetType } from '@/lib/types';
import type { Selected } from './PlanWorkspace';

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

  return (
    <div className="rounded-xl border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">
          {days.length > 0 &&
            `${parseDate(days[0]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${parseDate(days[4]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}
        </h2>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous 5 days"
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
            aria-label="Next 5 days"
            onClick={onNext}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      {isError && (
        <p role="alert" className="mb-2 text-sm text-destructive">
          Could not load your plan.
        </p>
      )}
      {isLoading ? (
        <div className="grid grid-cols-5 gap-2">
          {days.map((d) => (
            <Skeleton key={d} className="h-56 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {days.map((date) => (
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
