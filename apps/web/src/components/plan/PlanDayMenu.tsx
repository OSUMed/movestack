'use client';

import { CalendarPlus } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

function dayLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/** The non-drag fallback for scheduling/moving - a small anchored menu
 * (not a page-covering modal) listing the 5 currently visible days. Used
 * both for library rows ("Schedule") and calendar cards ("Move"). */
export function PlanDayMenu({
  label,
  days,
  excludeDate,
  onPick,
}: {
  label: string;
  days: string[];
  excludeDate?: string;
  onPick: (date: string) => void;
}) {
  const options = days.filter((d) => d !== excludeDate);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            onClick={(e: MouseEvent) => e.stopPropagation()}
          />
        }
      >
        <CalendarPlus className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {options.map((date) => (
          <DropdownMenuItem key={date} onClick={() => onPick(date)}>
            {dayLabel(date)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
