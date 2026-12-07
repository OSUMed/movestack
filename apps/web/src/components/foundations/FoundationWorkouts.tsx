'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  foundationRefs,
  type FoundationCoverage,
  type FoundationRecommendation,
} from '@/lib/foundations';

/** Recommended Foundation workouts, as in the mobile app's Today
 * suggestions: name, why, the Foundations it covers, and Add, which puts
 * its exercises on Today. */
export function FoundationWorkouts({
  workouts,
  coverage,
  disabled,
  onAdd,
}: {
  workouts: readonly FoundationRecommendation[];
  coverage: readonly FoundationCoverage[];
  disabled?: boolean;
  onAdd: (workout: FoundationRecommendation) => void;
}) {
  return (
    <ul className="space-y-2" aria-label="Suggested Foundation workouts">
      {workouts.map((w) => {
        const count = `${w.exerciseCount} ${w.exerciseCount === 1 ? 'exercise' : 'exercises'}`;
        return (
          <li
            key={w.workoutId}
            className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 text-sm"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <Link
                href={`/workouts/detail?id=${w.workoutId}`}
                className="font-medium hover:underline"
              >
                {w.name}
              </Link>
              <p className="text-xs text-muted-foreground">
                Workout · {count} · {w.reason}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {foundationRefs(w.collectionKeys, coverage)
                  .slice(0, 3)
                  .map((c) => (
                    <Link
                      key={c.id}
                      href={`/collections/detail?id=${c.id}`}
                      className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {c.name}
                    </Link>
                  ))}
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              aria-label={`Add ${w.name} to Today`}
              disabled={disabled}
              onClick={() => onAdd(w)}
            >
              Add
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
