'use client';

import { Folder, Moon, Plus, Sprout } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CollectionFormDialog } from '@/components/collections/CollectionFormDialog';
import { useCollections } from '@/hooks/useCollections';
import { isFoundation } from '@/lib/foundations';
import { cn } from '@/lib/utils';

/** Collections can't belong to other collections, so (as in the mobile
 * app) they filter by kind: curated Foundations, or everything else. */
const KINDS = [
  { value: 'all', label: 'All' },
  { value: 'foundations', label: 'Foundations' },
  { value: 'custom', label: 'Custom' },
] as const;
type Kind = (typeof KINDS)[number]['value'];

export default function CollectionsPage() {
  const { data, isLoading, isError } = useCollections();
  const [kind, setKind] = useState<Kind>('all');
  const hasFoundations = !!data?.some(isFoundation);
  const shown = data?.filter((c) =>
    kind === 'all' ? true : isFoundation(c) === (kind === 'foundations'),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold">Collections</h1>
          <p className="text-sm text-muted-foreground">
            Group exercises for easy access
          </p>
        </div>
        <CollectionFormDialog
          trigger={
            <Button>
              <Plus /> New Collection
            </Button>
          }
        />
      </div>

      {hasFoundations && (
        <div
          role="group"
          aria-label="Filter collections"
          className="flex w-fit gap-1 rounded-full bg-muted p-1"
        >
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => setKind(k.value)}
              className={cn(
                'rounded-full px-3 py-1 text-sm transition-colors',
                kind === k.value
                  ? 'bg-background font-medium shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
      )}

      {isError && (
        <p className="text-destructive">Failed to load collections.</p>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : data && data.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">
          No collections yet - create your first one.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown?.map((collection) => (
            <Link
              key={collection.id}
              href={`/collections/detail?id=${collection.id}`}
            >
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    {isFoundation(collection) ? (
                      <Sprout className="size-4 text-primary" />
                    ) : (
                      <Folder className="size-4 text-primary" />
                    )}
                    {collection.name}
                  </CardTitle>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    {collection.sleeping ? (
                      <>
                        <Moon className="size-3" /> Sleeping
                      </>
                    ) : (collection.weeklyTarget ?? 0) > 0 ? (
                      `Weekly target: ${collection.weeklyTarget} day${collection.weeklyTarget === 1 ? '' : 's'}`
                    ) : (
                      'No weekly target'
                    )}
                  </p>
                </CardHeader>
                {collection.description && (
                  <CardContent>
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {collection.description}
                    </p>
                  </CardContent>
                )}
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
