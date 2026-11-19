'use client';

import { motion } from 'motion/react';

export function TodayProgress({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  if (total === 0) return null;
  const progress = completed / total;
  const done = progress >= 1;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>Today&apos;s progress</span>
        <span>
          {completed}/{total}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full w-full origin-left rounded-full bg-primary"
          initial={false}
          animate={{ scaleX: progress, opacity: done ? [1, 0.6, 1] : 1 }}
          transition={{
            scaleX: { type: 'spring', stiffness: 280, damping: 28 },
            opacity: done
              ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0 },
          }}
        />
      </div>
    </div>
  );
}
