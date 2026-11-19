'use client';

import { useState, type ReactElement } from 'react';
import { useQueryClient } from '@tanstack/react-query';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useCreateExercise, useUpdateExercise } from '@/hooks/useExercises';
import { FREQUENCY_LABELS, type Frequency } from '@/hooks/usePractice';
import { apiClient } from '@/services/apiClient';
import type { Exercise } from '@/lib/types';

const toList = (csv: string) =>
  csv
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

interface Props {
  trigger: ReactElement;
  /** Present when editing; omitted when creating. */
  exercise?: Exercise;
}

export function ExerciseFormDialog({ trigger, exercise }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      {/* Remounted each time the dialog opens, so its fields start fresh from
          `exercise` via lazy useState initializers - no effect needed. */}
      {open && (
        <ExerciseFormFields exercise={exercise} onDone={() => setOpen(false)} />
      )}
    </Dialog>
  );
}

function ExerciseFormFields({
  exercise,
  onDone,
}: {
  exercise?: Exercise;
  onDone: () => void;
}) {
  const isEdit = !!exercise;
  const queryClient = useQueryClient();
  const [name, setName] = useState(exercise?.name ?? '');
  const [description, setDescription] = useState(exercise?.description ?? '');
  const [notes, setNotes] = useState(exercise?.notes ?? '');
  const [difficulty, setDifficulty] = useState(
    exercise?.metadata.difficulty ?? '',
  );
  const [equipment, setEquipment] = useState(
    exercise?.metadata.equipment?.join(', ') ?? '',
  );
  const [muscleGroups, setMuscleGroups] = useState(
    exercise?.metadata.muscle_groups?.join(', ') ?? '',
  );
  const [videoUrl, setVideoUrl] = useState('');
  const [priority, setPriority] = useState(exercise?.priority ?? 3);
  const [targetPerWeek, setTarget] = useState(exercise?.targetPerWeek ?? 0);
  const [frequency, setFrequency] = useState(exercise?.frequency ?? '');

  const create = useCreateExercise();
  const update = useUpdateExercise(exercise?.id ?? '');
  const saving = create.isPending || update.isPending;

  async function handleSubmit() {
    const metadata = {
      ...exercise?.metadata,
      difficulty: difficulty || undefined,
      equipment: toList(equipment),
      muscle_groups: toList(muscleGroups),
    } as Exercise['metadata'];
    const input = {
      priority,
      targetPerWeek,
      frequency: (frequency || null) as Frequency | null,
      name,
      description: description || null,
      notes: notes || null,
      metadata,
    };

    try {
      const saved = isEdit
        ? await update.mutateAsync(input)
        : await create.mutateAsync(input);
      if (videoUrl) {
        try {
          const host = new URL(videoUrl).hostname;
          await apiClient.post(`/exercises/${saved.id}/media`, {
            provider: host.endsWith('instagram.com')
              ? 'instagram'
              : host.endsWith('youtube.com') || host === 'youtu.be'
                ? 'youtube'
                : 'external',
            url: videoUrl,
          });
          await queryClient.invalidateQueries({ queryKey: ['exercises'] });
        } catch {
          toast.error(
            'Exercise saved, but the video could not be attached. Edit the exercise to retry.',
          );
          onDone();
          return;
        }
      }
      toast.success(isEdit ? 'Exercise updated' : 'Exercise created');
      onDone();
    } catch {
      toast.error('Something went wrong. Please try again.');
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{isEdit ? 'Edit exercise' : 'Add exercise'}</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="ex-name">Name</Label>
          <Input
            id="ex-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ex-description">Description</Label>
          <Textarea
            id="ex-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ex-notes">Coaching notes</Label>
          <Textarea
            id="ex-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ex-difficulty">Difficulty</Label>
            <Select
              value={difficulty}
              onValueChange={(v) => setDifficulty(v ?? '')}
            >
              <SelectTrigger id="ex-difficulty">
                <SelectValue placeholder="Select" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="intermediate">Intermediate</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ex-equipment">Equipment</Label>
            <Input
              id="ex-equipment"
              placeholder="dumbbell, bench"
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="ex-muscles">Muscle groups</Label>
          <Input
            id="ex-muscles"
            placeholder="quads, glutes"
            value={muscleGroups}
            onChange={(e) => setMuscleGroups(e.target.value)}
          />
        </div>
        {
          <div className="flex flex-col gap-2">
            <Label htmlFor="ex-video">Video URL (optional)</Label>
            <Input
              id="ex-video"
              type="url"
              placeholder="https://youtube.com/watch?v=..."
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
            />
          </div>
        }
        <div className="flex flex-col gap-2">
          <Label htmlFor="ex-frequency">Frequency</Label>
          <Select
            value={frequency}
            onValueChange={(v) => setFrequency(v ?? '')}
          >
            <SelectTrigger id="ex-frequency">
              <SelectValue placeholder="Auto (from target per week)" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(FREQUENCY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Label>
            Priority (1–5)
            <Input
              type="number"
              min={1}
              max={5}
              required
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            />
          </Label>
          <Label>
            Target per week (0–7)
            <Input
              type="number"
              min={0}
              max={7}
              required
              value={targetPerWeek}
              onChange={(e) => setTarget(Number(e.target.value))}
            />
          </Label>
        </div>
        <DialogFooter>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create exercise'}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
