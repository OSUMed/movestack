'use client';

import { ArrowLeft, Pencil, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CollectionFormDialog } from '@/components/collections/CollectionFormDialog';
import { ExercisePicker } from '@/components/exercises/ExercisePicker';
import {
  useAddCollectionExercise,
  useCollection,
  useDeleteCollection,
  useRemoveCollectionExercise,
} from '@/hooks/useCollections';

function CollectionDetailContent() {
  const id = useSearchParams().get('id') ?? undefined;
  const router = useRouter();
  const { data: collection, isLoading, isError } = useCollection(id);
  const addExercise = useAddCollectionExercise(id ?? '');
  const removeExercise = useRemoveCollectionExercise(id ?? '');
  const deleteCollection = useDeleteCollection();

  if (isLoading) return <Skeleton className="h-40 w-full max-w-xl" />;
  if (isError || !collection)
    return <p className="text-destructive">Collection not found.</p>;

  async function handleDelete() {
    if (
      !collection ||
      !confirm(
        `Delete ${collection.name}?\n\n${
          (collection.weeklyTarget ?? 0) > 0
            ? 'This collection and its weekly goal will be removed.'
            : 'This collection will be removed.'
        } Its exercises and practice history will be kept.`,
      )
    ) {
      return;
    }
    await deleteCollection.mutateAsync(collection.id);
    toast.success('Collection deleted');
    router.push('/collections');
  }

  const memberIds = (collection.exercises ?? []).map((e) => e.exerciseId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link
          href="/collections"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Collections
        </Link>
        <div className="flex gap-2">
          <CollectionFormDialog
            collection={collection}
            trigger={
              <Button variant="outline" size="sm">
                <Pencil /> Edit
              </Button>
            }
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleDelete()}
          >
            <Trash2 /> Delete
          </Button>
        </div>
      </div>

      <h1 className="font-heading text-2xl font-semibold">{collection.name}</h1>
      {collection.description && (
        <p className="text-sm text-muted-foreground">
          {collection.description}
        </p>
      )}

      <ExercisePicker
        excludeIds={memberIds}
        adding={addExercise.isPending}
        onAdd={(exerciseId) =>
          addExercise.mutate(
            { exerciseId },
            {
              onError: () => toast.error('Could not add that exercise.'),
            },
          )
        }
      />

      <ul className="flex flex-col gap-2">
        {(collection.exercises ?? []).map((item) => (
          <li
            key={item.exerciseId}
            className="flex items-center justify-between rounded-md border p-3"
          >
            <Link
              href={`/exercises/detail?id=${item.exerciseId}`}
              className="hover:underline"
            >
              {item.exercise.name}
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={() =>
                removeExercise.mutate(item.exerciseId, {
                  onError: () => toast.error('Could not remove that exercise.'),
                })
              }
            >
              <X className="size-4" />
            </Button>
          </li>
        ))}
        {collection.exercises?.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No exercises in this collection yet.
          </p>
        )}
      </ul>
    </div>
  );
}

export default function CollectionDetailPage() {
  return (
    <Suspense>
      <CollectionDetailContent />
    </Suspense>
  );
}
