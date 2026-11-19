'use client';

import { Folder, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CollectionFormDialog } from '@/components/collections/CollectionFormDialog';
import { useCollections } from '@/hooks/useCollections';

export default function CollectionsPage() {
  const { data, isLoading, isError } = useCollections();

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
          {data?.map((collection) => (
            <Link
              key={collection.id}
              href={`/collections/detail?id=${collection.id}`}
            >
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Folder className="size-4 text-primary" />
                    {collection.name}
                  </CardTitle>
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
