'use client';

import { PlanWorkspace } from '@/components/plan/PlanWorkspace';

export default function PlanPage() {
  return (
    <div className="flex min-h-[calc(100vh-7rem)] flex-col gap-4">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Plan</h1>
        <p className="text-sm text-muted-foreground">
          Find on the left, inspect on the right, drag onto a day to schedule
          it.
        </p>
      </div>
      <PlanWorkspace />
    </div>
  );
}
