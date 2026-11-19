'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CollectionPicker } from './CollectionPicker';
import { useCollections } from '@/hooks/useCollections';
import { useQuickAddExercise } from '@/hooks/useQuickAddExercise';
import type { Exercise, ExerciseMetadata } from '@/lib/types';

const initial = {
  name: '',
  cue: '',
  cadence: 'as_needed',
  target: 0,
  description: '',
  difficulty: '',
  equipment: '',
  muscles: '',
  video: '',
  priority: 3,
};
const targets: Record<string, number> = {
  as_needed: 0,
  weekly: 1,
  two_per_week: 2,
  three_per_week: 3,
  every_other_day: 4,
  daily: 7,
};
const csv = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
export function QuickAddExercise({
  onAdded,
  active = true,
}: {
  active?: boolean;
  onAdded: (exercise: Exercise) => void;
}) {
  const [fields, setFields] = useState(initial);
  const [collections, setCollections] = useState<string[]>([]);
  const [picker, setPicker] = useState(false);
  const [details, setDetails] = useState(false);
  const [added, setAdded] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = useReducedMotion();
  const options = useCollections();
  const save = useQuickAddExercise();
  useEffect(() => {
    if (active) nameRef.current?.focus();
    return () => clearTimeout(timer.current);
  }, [active]);
  const transition = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 36 };
  function change<K extends keyof typeof initial>(
    key: K,
    value: (typeof initial)[K],
  ) {
    setFields((f) => ({ ...f, [key]: value }));
    setAdded(false);
  }
  async function submit() {
    if (busy.current || !fields.name.trim()) return;
    busy.current = true;
    try {
      const exercise = await save.mutateAsync({
        input: {
          name: fields.name.trim(),
          notes: fields.cue.trim() || null,
          description: fields.description.trim() || null,
          priority: fields.priority,
          frequency: fields.cadence === 'custom' ? null : fields.cadence,
          targetPerWeek:
            fields.cadence === 'custom'
              ? fields.target
              : targets[fields.cadence],
          metadata: {
            difficulty: fields.difficulty || undefined,
            equipment: csv(fields.equipment),
            muscle_groups: csv(fields.muscles),
          } as ExerciseMetadata,
        },
        collectionIds: collections,
        videoUrl: fields.video.trim(),
      });
      setFields(initial);
      setCollections([]);
      setPicker(false);
      setDetails(false);
      setAdded(true);
      onAdded({
        ...exercise,
        collectionExercises: collections.map((id) => ({
          collection: {
            id,
            name: options.data?.find((c) => c.id === id)?.name ?? '',
          },
        })),
      });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setAdded(false), 1800);
      requestAnimationFrame(() => nameRef.current?.focus());
    } catch {
      /* The mutation's inline error preserves the complete draft. */
    } finally {
      busy.current = false;
    }
  }
  return (
    <motion.section
      id="quick-add"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: active ? 'auto' : 0, opacity: active ? 1 : 0 }}
      inert={!active}
      aria-hidden={!active}
      transition={transition}
      className="overflow-hidden rounded-xl border bg-card shadow-sm"
    >
      <form
        onInvalidCapture={(e) => {
          if ((e.target as HTMLElement).closest('#quick-details')) {
            e.preventDefault();
            setDetails(true);
            requestAnimationFrame(() => (e.target as HTMLElement).focus());
          }
        }}
        aria-label="Quick Add Exercise"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="space-y-4 p-4 sm:p-5"
      >
        <p className="text-sm text-muted-foreground">
          Capture it now. Refine it anytime.
        </p>
        <fieldset
          disabled={save.isPending || !!save.savedId}
          className="space-y-4 disabled:opacity-70"
        >
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <Label className="grid gap-2" htmlFor="quick-name">
              Name
              <Input
                id="quick-name"
                ref={nameRef}
                required
                maxLength={200}
                placeholder="What would you like to practice?"
                value={fields.name}
                onChange={(e) => change('name', e.target.value)}
              />
            </Label>
            <Label className="grid gap-2" htmlFor="quick-frequency">
              Times per week
              <select
                id="quick-frequency"
                className="h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={fields.cadence}
                onChange={(e) => {
                  change('cadence', e.target.value);
                  if (e.target.value === 'custom') setDetails(true);
                }}
              >
                <option value="as_needed">As needed</option>
                <option value="weekly">1 time</option>
                <option value="two_per_week">2 times</option>
                <option value="three_per_week">3 times</option>
                <option value="every_other_day">Every other day (3–4)</option>
                <option value="daily">Daily (7)</option>
                <option value="custom">Custom weekly target</option>
              </select>
            </Label>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Collections</p>
            <div className="flex flex-wrap gap-2">
              <AnimatePresence>
                {collections.map((id) => (
                  <motion.span
                    key={id}
                    layout
                    initial={{ scale: reduced ? 1 : 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: reduced ? 1 : 0.9, opacity: 0 }}
                    transition={transition}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary"
                  >
                    {options.data?.find((c) => c.id === id)?.name}
                    <button
                      type="button"
                      aria-label={`Remove ${options.data?.find((c) => c.id === id)?.name}`}
                      onClick={() =>
                        setCollections((prev) => prev.filter((c) => c !== id))
                      }
                    >
                      <X className="size-3" />
                    </button>
                  </motion.span>
                ))}
              </AnimatePresence>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPicker((v) => !v)}
              >
                <Plus /> Collection
              </Button>
            </div>
            {options.isError && (
              <p role="alert" className="text-xs text-destructive">
                Could not load collections.{' '}
                <button type="button" onClick={() => void options.refetch()}>
                  Retry
                </button>
              </p>
            )}
            {picker &&
              (options.isLoading ? (
                <p>Loading collections…</p>
              ) : (
                <CollectionPicker
                  exerciseName="new exercise"
                  options={(options.data ?? []).filter(
                    (c) => !collections.includes(c.id),
                  )}
                  onSelect={(id) => {
                    setCollections((prev) => [...prev, id]);
                    setPicker(false);
                  }}
                  onClose={() => setPicker(false)}
                />
              ))}
          </div>
          <Label className="grid gap-2" htmlFor="quick-cue">
            Coaching cue
            <Textarea
              id="quick-cue"
              rows={2}
              maxLength={2000}
              placeholder="A useful cue to remember (optional)"
              value={fields.cue}
              onChange={(e) => change('cue', e.target.value)}
            />
          </Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={details}
            aria-controls="quick-details"
            onClick={() => setDetails((v) => !v)}
          >
            <ChevronDown className={details ? 'rotate-180' : ''} />
            More details
          </Button>
          <motion.div
            id="quick-details"
            animate={{ height: details ? 'auto' : 0, opacity: details ? 1 : 0 }}
            transition={transition}
            className="overflow-hidden"
            inert={!details}
          >
            <div className="grid gap-4 pt-1 sm:grid-cols-2">
              <Label className="grid gap-2 sm:col-span-2">
                Description
                <Textarea
                  maxLength={2000}
                  value={fields.description}
                  onChange={(e) => change('description', e.target.value)}
                />
              </Label>
              <Label className="grid gap-2">
                Difficulty
                <select
                  className="h-9 rounded-md border bg-background px-3 text-sm"
                  value={fields.difficulty}
                  onChange={(e) => change('difficulty', e.target.value)}
                >
                  <option value="">Unspecified</option>
                  {['beginner', 'intermediate', 'advanced'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </Label>
              <Label className="grid gap-2">
                Equipment
                <Input
                  placeholder="dumbbell, bench"
                  value={fields.equipment}
                  onChange={(e) => change('equipment', e.target.value)}
                />
              </Label>
              <Label className="grid gap-2">
                Muscle groups
                <Input
                  placeholder="quads, glutes"
                  value={fields.muscles}
                  onChange={(e) => change('muscles', e.target.value)}
                />
              </Label>
              <Label className="grid gap-2">
                Video URL
                <Input
                  type="url"
                  maxLength={2000}
                  value={fields.video}
                  onChange={(e) => change('video', e.target.value)}
                />
              </Label>
              <Label className="grid gap-2">
                Priority
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={fields.priority}
                  onChange={(e) => change('priority', Number(e.target.value))}
                />
              </Label>
              {fields.cadence === 'custom' && (
                <Label className="grid gap-2">
                  Custom target per week
                  <Input
                    type="number"
                    min={0}
                    max={7}
                    value={fields.target}
                    onChange={(e) => change('target', Number(e.target.value))}
                  />
                  <span className="text-xs font-normal text-muted-foreground">
                    Due dates use the nearest supported cadence.
                  </span>
                </Label>
              )}
            </div>
          </motion.div>
        </fieldset>
        {fields.cadence === 'custom' && !details && (
          <p className="text-xs text-muted-foreground">
            Expand More details to set your custom weekly target (
            {fields.target}).
          </p>
        )}
        {save.isError && (
          <p role="alert" className="text-sm text-destructive">
            {save.savedId
              ? 'Exercise saved. Some collections or video could not be attached. Retry to finish saving this exercise.'
              : 'Could not save. Your draft is preserved; please try again.'}
          </p>
        )}
        <div className="flex items-center gap-3">
          <Button
            type="submit"
            disabled={save.isPending || !fields.name.trim()}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={added ? 'added' : 'add'}
                initial={{ opacity: 0, scale: reduced ? 1 : 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={transition}
                className="flex items-center gap-1"
              >
                {added ? (
                  <>
                    <Check className="size-4" />
                    Added ✓
                  </>
                ) : save.isPending ? (
                  'Saving…'
                ) : save.savedId ? (
                  'Retry attachments'
                ) : (
                  'Add exercise'
                )}
              </motion.span>
            </AnimatePresence>
          </Button>
          <span role="status" className="text-sm text-primary">
            {added ? 'Added! Ready for another.' : ''}
          </span>
        </div>
      </form>
    </motion.section>
  );
}
