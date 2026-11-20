'use client';

import { Dumbbell, Folder, GripVertical, ListChecks, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'motion/react';
import type { PlanTargetType } from '@/lib/types';
import { cn } from '@/lib/utils';

export const PLAN_TYPE_ICON: Record<PlanTargetType, typeof Dumbbell> = {
  exercise: Dumbbell,
  collection: Folder,
  workout: ListChecks,
};
export const PLAN_TYPE_LABEL: Record<PlanTargetType, string> = {
  exercise: 'Exercise',
  collection: 'Collection',
  workout: 'Workout',
};

/**
 * A single typed card - the same visual (icon + type label + handle) used
 * for both library rows (draggable, click-to-inspect) and scheduled
 * calendar cards (draggable, click-to-inspect, removable). Presentational
 * only: the caller wires up dnd-kit's listeners/attributes/ref, since
 * useDraggable/useSortable are hooks that must live in the component
 * actually registered with DndContext.
 */
export function PlanCard({
  type,
  name,
  sublabel,
  selected,
  missing,
  draggable = true,
  onClick,
  onRemove,
  extraAction,
  dragHandleRef,
  dragAttributes,
  dragListeners,
  style,
  isDragging,
  className,
}: {
  type: PlanTargetType;
  name: string;
  sublabel?: string;
  selected?: boolean;
  missing?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  /** Non-drag fallback (e.g. a "Schedule"/"Move" menu) - rendered next to
   * the Remove button so every draggable card stays usable without drag. */
  extraAction?: ReactNode;
  dragHandleRef?: (node: HTMLElement | null) => void;
  dragAttributes?: object;
  dragListeners?: object;
  style?: CSSProperties;
  isDragging?: boolean;
  className?: string;
}) {
  const Icon = PLAN_TYPE_ICON[type];

  return (
    <motion.div
      ref={dragHandleRef}
      style={style}
      whileTap={draggable ? { scale: 0.98 } : undefined}
      className={cn(
        'group flex items-center gap-2 rounded-lg border bg-card px-2.5 py-2 text-left transition-colors',
        missing
          ? 'border-dashed border-muted-foreground/30 bg-muted/30'
          : selected
            ? 'border-primary/50 bg-primary/5'
            : 'hover:border-primary/30 hover:bg-accent/40',
        isDragging && 'opacity-50',
        className,
      )}
      {...(draggable ? dragAttributes : undefined)}
    >
      {draggable && (
        <span
          {...dragListeners}
          className="cursor-grab touch-none text-muted-foreground/50 active:cursor-grabbing"
          aria-label={`Drag ${name}`}
        >
          <GripVertical className="size-3.5" />
        </span>
      )}
      <button
        type="button"
        onClick={onClick}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <Icon
          className={cn(
            'size-3.5 shrink-0',
            missing ? 'text-muted-foreground' : 'text-primary',
          )}
        />
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block whitespace-normal break-words text-sm font-medium md:truncate',
              missing && 'text-muted-foreground italic',
            )}
          >
            {missing ? 'No longer available' : name}
          </span>
          {sublabel && !missing && (
            <span className="block truncate text-xs text-muted-foreground">
              {sublabel}
            </span>
          )}
        </span>
      </button>
      {extraAction && (
        <span className="shrink-0 opacity-100 transition-opacity md:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[:focus]:opacity-100">
          {extraAction}
        </span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="shrink-0 rounded p-1 text-muted-foreground opacity-100 transition-opacity md:opacity-0 hover:bg-accent group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <X className="size-3.5" />
        </button>
      )}
    </motion.div>
  );
}

/** Non-draggable root category button (Suggested Exercises / Collections /
 * Workouts) - visually distinct from a schedulable PlanCard. */
export function PlanCategoryButton({
  icon: Icon,
  label,
  description,
  onClick,
}: {
  icon: typeof Dumbbell;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:border-primary/30 hover:bg-accent/40"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {description}
        </span>
      </span>
    </button>
  );
}

export function PlanTypeBadge({
  type,
  className,
}: {
  type: PlanTargetType;
  className?: string;
}) {
  const Icon = PLAN_TYPE_ICON[type];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-2.5" />
      {PLAN_TYPE_LABEL[type]}
    </span>
  );
}

export function PlanEmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="px-2 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
