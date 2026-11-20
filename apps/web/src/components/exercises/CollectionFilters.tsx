'use client';

import { useId, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CollectionFilters({
  collections,
  selected,
  onSelect,
  toggleSelection = true,
}: {
  collections: { id: string; name: string }[];
  selected: string | null;
  toggleSelection?: boolean;
  onSelect: (id: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  // Keep an active filter visible when the user folds the remaining choices.
  const first = collections.slice(0, 4);
  const active = collections.find((item) => item.id === selected);
  const visible =
    !expanded && active && !first.some((item) => item.id === selected)
      ? [...first.slice(0, 3), active]
      : first;
  const pill =
    'min-h-9 max-w-full rounded-full px-3 py-1 text-sm break-words transition-colors';
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-2"
      aria-label="Collection filters"
    >
      <button
        type="button"
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
        className={cn(
          pill,
          selected === null
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:bg-muted/80',
        )}
      >
        All
      </button>
      <div id={id} className="contents">
        {(expanded ? collections : visible).map((collection) => (
          <button
            type="button"
            key={collection.id}
            aria-pressed={selected === collection.id}
            onClick={() =>
              onSelect(
                toggleSelection && selected === collection.id
                  ? null
                  : collection.id,
              )
            }
            className={cn(
              pill,
              selected === collection.id
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:bg-muted/80',
            )}
          >
            {collection.name}
          </button>
        ))}
      </div>
      {collections.length > 4 && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1 text-sm hover:bg-accent"
        >
          <Ellipsis className="size-4" /> {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  );
}
