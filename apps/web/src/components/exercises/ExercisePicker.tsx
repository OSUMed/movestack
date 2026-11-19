'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useExercises } from '@/hooks/useExercises';

/** A simple "pick one of my exercises" control, shared by collections and workouts. */
export function ExercisePicker({
  excludeIds,
  onAdd,
  adding,
}: {
  excludeIds: string[];
  onAdd: (exerciseId: string) => void;
  adding: boolean;
}) {
  const { data: exercises } = useExercises();
  const [selected, setSelected] = useState('');
  const options = (exercises ?? []).filter((e) => !excludeIds.includes(e.id));

  return (
    <div className="flex gap-2">
      <Select value={selected} onValueChange={(v) => setSelected(v ?? '')}>
        <SelectTrigger className="flex-1">
          <SelectValue placeholder="Choose an exercise from your library" />
        </SelectTrigger>
        <SelectContent>
          {options.map((e) => (
            <SelectItem key={e.id} value={e.id}>
              {e.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        disabled={!selected || adding}
        onClick={() => {
          onAdd(selected);
          setSelected('');
        }}
      >
        Add
      </Button>
    </div>
  );
}
