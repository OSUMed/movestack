'use client';

import { PersonStanding } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

/** A small welcoming illustration for the onboarding screen: a figure with
 * a couple of soft motion arcs, matching EmptyTodayIllustration's style
 * (SVG strokes on `currentColor`, driven by design tokens, reduced-motion
 * aware). */
export function OnboardingIllustration() {
  const reducedMotion = useReducedMotion();
  return (
    <div className="relative mx-auto h-32 w-32 text-primary">
      <svg
        viewBox="0 0 120 120"
        className="absolute inset-0 h-full w-full text-primary/20"
        aria-hidden="true"
        fill="none"
      >
        <circle
          cx="60"
          cy="60"
          r="52"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="2 10"
        />
      </svg>
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={reducedMotion ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10">
          <PersonStanding className="size-9 text-primary" />
        </div>
      </motion.div>
    </div>
  );
}
