'use client';

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PlanCalendar } from './PlanCalendar';
import { PlanCard } from './PlanCard';
import { PlanDetailLane } from './PlanDetailLane';
import { PlanLibraryLane } from './PlanLibraryLane';
import { addLocalDays } from '@/lib/date';
import { ignoreShortcut } from '@/lib/keyboard-shortcuts';
import { localDate } from '@/hooks/usePractice';
import {
  useCreatePlanItem,
  useMovePlanItem,
  usePlan,
  useReorderPlanDay,
  useRemovePlanItem,
} from '@/hooks/usePlan';
import type { PlanTargetType } from '@/lib/types';

export type LeftView =
  | { kind: 'root' }
  | { kind: 'suggested' }
  | { kind: 'collections' }
  | { kind: 'collection'; id: string }
  | { kind: 'workouts' }
  | { kind: 'workout'; id: string }
  | { kind: 'search'; query: string; previous: LeftView };

export interface Selected {
  type: PlanTargetType;
  id: string;
}

interface ActiveDragData {
  type: PlanTargetType;
  name: string;
  sublabel?: string;
}

type DragPayload =
  | { source: 'library'; type: PlanTargetType; targetId: string; name: string }
  | { source: 'calendar'; itemId: string; date: string; type: PlanTargetType };

type DropPayload =
  | { kind: 'day'; date: string }
  | { kind: 'card'; itemId: string; date: string };

export function PlanWorkspace() {
  const [windowStart, setWindowStart] = useState(() => localDate());
  const [leftView, setLeftView] = useState<LeftView>({ kind: 'root' });
  const [selected, setSelected] = useState<Selected | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDragData | null>(null);

  const days = useMemo(
    () => Array.from({ length: 5 }, (_, i) => addLocalDays(windowStart, i)),
    [windowStart],
  );
  const { data: items, isLoading, isError } = usePlan(days[0], days[4]);

  const createItem = useCreatePlanItem();
  const moveItem = useMovePlanItem();
  const reorderDay = useReorderPlanDay();
  const removeItem = useRemovePlanItem();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  // Shift+Left / Shift+Right move the 5-day window, only while Plan is
  // mounted and focus isn't in an editable field - reuses the same guard
  // NavigationShortcuts uses, so it can't fire inside inputs/dialogs.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey)
        return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (ignoreShortcut(event)) return;
      event.preventDefault();
      setWindowStart((prev) =>
        addLocalDays(prev, event.key === 'ArrowLeft' ? -5 : 5),
      );
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function handleSchedule(
    type: PlanTargetType,
    id: string,
    name: string,
    date: string,
  ) {
    createItem.mutate(
      { date, targetType: type, targetId: id, label: name },
      { onError: () => toast.error('Could not schedule') },
    );
  }

  function handleMove(itemId: string, date: string) {
    moveItem.mutate(
      { id: itemId, date },
      { onError: () => toast.error('Could not move') },
    );
  }

  function handleRemove(itemId: string) {
    removeItem.mutate(itemId, {
      onError: () => toast.error('Could not remove'),
    });
  }

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current as DragPayload | undefined;
    if (!data) return;
    if (data.source === 'library') {
      setActiveDrag({ type: data.type, name: data.name });
    } else {
      const item = items?.find((i) => i.id === data.itemId);
      if (item) {
        setActiveDrag({
          type: item.targetType,
          name:
            item.exercise?.name ??
            item.collection?.name ??
            item.workout?.name ??
            '',
        });
      }
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDrag(null);
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as DragPayload | undefined;
    const overData = over.data.current as DropPayload | undefined;
    if (!activeData || !overData) return;
    const targetDate = overData.date;

    if (activeData.source === 'library') {
      handleSchedule(
        activeData.type,
        activeData.targetId,
        activeData.name,
        targetDate,
      );
      return;
    }

    if (activeData.date !== targetDate) {
      handleMove(activeData.itemId, targetDate);
      return;
    }

    if (overData.kind === 'card' && overData.itemId !== activeData.itemId) {
      const dayItems = (items ?? [])
        .filter((i) => i.date === targetDate)
        .sort((a, b) => a.position - b.position)
        .map((i) => i.id);
      const from = dayItems.indexOf(activeData.itemId);
      const to = dayItems.indexOf(overData.itemId);
      if (from !== -1 && to !== -1 && from !== to) {
        const next = [...dayItems];
        next.splice(from, 1);
        next.splice(to, 0, activeData.itemId);
        reorderDay.mutate(
          { date: targetDate, itemIds: next },
          { onError: () => toast.error('Could not reorder') },
        );
      }
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveDrag(null)}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="grid min-h-[360px] flex-1 grid-cols-1 gap-4 md:grid-cols-2">
          <PlanLibraryLane
            view={leftView}
            onViewChange={setLeftView}
            selected={selected}
            onSelect={(type, id) => setSelected({ type, id })}
            days={days}
            onSchedule={handleSchedule}
          />
          <PlanDetailLane selected={selected} />
        </div>
        <PlanCalendar
          days={days}
          items={items ?? []}
          isLoading={isLoading}
          isError={isError}
          selected={selected}
          onPrev={() => setWindowStart((p) => addLocalDays(p, -5))}
          onNext={() => setWindowStart((p) => addLocalDays(p, 5))}
          onToday={() => setWindowStart(localDate())}
          onSelect={(type, id) => setSelected({ type, id })}
          onMove={handleMove}
          onRemove={handleRemove}
        />
      </div>
      <DragOverlay>
        {activeDrag && (
          <PlanCard type={activeDrag.type} name={activeDrag.name} />
        )}
      </DragOverlay>
    </DndContext>
  );
}
