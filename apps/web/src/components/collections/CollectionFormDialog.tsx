'use client';

import { useState, type ReactElement } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  useCreateCollection,
  useUpdateCollection,
} from '@/hooks/useCollections';
import type { Collection } from '@/lib/types';

export function CollectionFormDialog({
  trigger,
  collection,
}: {
  trigger: ReactElement;
  collection?: Collection;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      {open && (
        <CollectionFormFields
          collection={collection}
          onDone={() => setOpen(false)}
        />
      )}
    </Dialog>
  );
}

function CollectionFormFields({
  collection,
  onDone,
}: {
  collection?: Collection;
  onDone: () => void;
}) {
  const isEdit = !!collection;
  const [name, setName] = useState(() => collection?.name ?? '');
  const [description, setDescription] = useState(
    () => collection?.description ?? '',
  );
  const [weeklyTarget, setWeeklyTarget] = useState(
    () => collection?.weeklyTarget ?? 0,
  );
  const [priority, setPriority] = useState(() => collection?.priority ?? 3);
  const [sleeping, setSleeping] = useState(() => collection?.sleeping ?? false);

  const create = useCreateCollection();
  const update = useUpdateCollection(collection?.id ?? '');
  const saving = create.isPending || update.isPending;

  async function handleSubmit() {
    try {
      const input = {
        name,
        description: description || null,
        weeklyTarget,
        priority,
        sleeping,
      };
      if (isEdit) await update.mutateAsync(input);
      else await create.mutateAsync(input);
      toast.success(isEdit ? 'Collection updated' : 'Collection created');
      onDone();
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>
          {isEdit ? 'Edit collection' : 'New collection'}
        </DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="col-name">Name</Label>
          <Input
            id="col-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="col-description">Description</Label>
          <Textarea
            id="col-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Label className="grid gap-1">
            Weekly target (0–7)
            <Input
              type="number"
              min={0}
              max={7}
              value={weeklyTarget}
              onChange={(e) => setWeeklyTarget(Number(e.target.value))}
            />
            <span className="text-xs font-normal text-muted-foreground">
              Counts toward your weekly goals.
            </span>
          </Label>
          <Label className="grid gap-1">
            Priority (0–5)
            <Input
              type="number"
              min={0}
              max={5}
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            />
            <span className="text-xs font-normal text-muted-foreground">
              Influences suggestions.
            </span>
          </Label>
        </div>
        {isEdit && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={sleeping}
              onChange={(e) => setSleeping(e.target.checked)}
            />
            Sleeping — temporarily pauses goals and suggestions
          </label>
        )}
        <DialogFooter>
          <Button type="submit" disabled={saving}>
            {saving
              ? 'Saving...'
              : isEdit
                ? 'Save changes'
                : 'Create collection'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
