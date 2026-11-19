'use client';

import { Leaf } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

/** Subtle atmospheric decoration for the sidebar's lower edge: a moon over
 * a soft hill silhouette, with a couple of leaves echoing the same motif
 * used in EmptyTodayIllustration (Today's empty state) for stylistic
 * continuity. Entirely original shapes - not a reproduction of any
 * reference image - kept small and non-interactive so it reads as ambient
 * texture, not a feature. Hidden when the sidebar is icon-collapsed. */
export function SidebarNightScene() {
  const reducedMotion = useReducedMotion();
  return (
    <div
      aria-hidden="true"
      className="group-data-[collapsible=icon]:hidden pointer-events-none relative h-20 w-full overflow-hidden"
    >
      <svg
        viewBox="0 0 220 80"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <motion.circle
          cx="172"
          cy="20"
          r="10"
          fill="var(--sidebar-foreground)"
          initial={false}
          animate={reducedMotion ? undefined : { opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ filter: 'drop-shadow(0 0 8px var(--sidebar-ring))' }}
        />
        <path
          d="M0 62 Q 30 40 55 55 T 110 50 T 165 58 T 220 48 V80 H0 Z"
          fill="var(--sidebar-accent)"
        />
      </svg>
      <motion.div
        className="absolute text-sidebar-primary/70"
        style={{ left: '18%', top: '55%' }}
        animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Leaf size={14} />
      </motion.div>
      <motion.div
        className="absolute text-sidebar-primary/50"
        style={{ left: '40%', top: '62%' }}
        animate={reducedMotion ? undefined : { y: [0, -4, 0] }}
        transition={{
          duration: 4.1,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0.5,
        }}
      >
        <Leaf size={11} />
      </motion.div>
    </div>
  );
}
