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
import { useCreateWorkout, useUpdateWorkout } from '@/hooks/useWorkouts';
import type { Workout } from '@/lib/types';

export function WorkoutFormDialog({
  trigger,
  workout,
}: {
  trigger: ReactElement;
  workout?: Workout;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      {open && (
        <WorkoutFormFields workout={workout} onDone={() => setOpen(false)} />
      )}
    </Dialog>
  );
}

function WorkoutFormFields({
  workout,
  onDone,
}: {
  workout?: Workout;
  onDone: () => void;
}) {
  const isEdit = !!workout;
  const [name, setName] = useState(() => workout?.name ?? '');
  const [description, setDescription] = useState(
    () => workout?.description ?? '',
  );

  const create = useCreateWorkout();
  const update = useUpdateWorkout(workout?.id ?? '');
  const saving = create.isPending || update.isPending;

  async function handleSubmit() {
    try {
      const input = { name, description: description || null };
      if (isEdit) await update.mutateAsync(input);
      else await create.mutateAsync(input);
      toast.success(isEdit ? 'Workout updated' : 'Workout created');
      onDone();
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{isEdit ? 'Edit workout' : 'New workout'}</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="wk-name">Name</Label>
          <Input
            id="wk-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="wk-description">Description</Label>
          <Textarea
            id="wk-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>
        <DialogFooter>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create workout'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
