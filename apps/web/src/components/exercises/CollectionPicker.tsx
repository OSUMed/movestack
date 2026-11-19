'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function CollectionPicker({
  exerciseName,
  options,
  onSelect,
  onCreate,
  onClose,
}: {
  exerciseName: string;
  options: { id: string; name: string }[];
  onSelect: (id: string) => void;
  onCreate?: (name: string) => void;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [createName, setCreateName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [mode]);

  const matches = options.filter((o) =>
    o.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function startCreate() {
    setCreateName(query.trim());
    setMode('create');
  }

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={
        reduced
          ? { duration: 0 }
          : { type: 'spring', stiffness: 400, damping: 36 }
      }
      style={{ overflow: 'hidden' }}
      className="mt-2 w-full max-w-sm rounded-lg border bg-popover shadow-sm"
    >
      {mode === 'list' ? (
        <div className="p-2">
          <div className="relative">
            <Search className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search collections..."
              aria-label={`Search collections for ${exerciseName}`}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  onClose();
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (matches.length > 0) onSelect(matches[0].id);
                }
              }}
              className="h-8 w-full rounded-md border bg-background pl-7 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="mt-1 max-h-40 overflow-y-auto">
            {matches.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => onSelect(o.id)}
                className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
              >
                {o.name}
              </button>
            ))}
            {matches.length === 0 && (
              <p className="px-2 py-1.5 text-sm text-muted-foreground">
                No matching collections.
              </p>
            )}
          </div>
          {onCreate && (
            <button
              type="button"
              onClick={startCreate}
              className="mt-1 flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-sm font-medium text-primary hover:bg-primary/5"
            >
              <Plus className="size-3.5" /> Create new collection
            </button>
          )}
        </div>
      ) : (
        <div className="p-2">
          <label className="px-1 text-xs font-medium text-muted-foreground">
            New collection name
          </label>
          <input
            ref={inputRef}
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
              } else if (e.key === 'Enter' && createName.trim()) {
                e.preventDefault();
                onCreate?.(createName.trim());
              }
            }}
            className="mt-1 h-8 w-full rounded-md border bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="mt-2 flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setMode('list')}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!createName.trim()}
              onClick={() => onCreate?.(createName.trim())}
            >
              Create
            </Button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
