'use client';

import { Leaf } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

const LEAVES = [
  { top: '8%', left: '18%', size: 22, delay: 0, duration: 3.2 },
  { top: '52%', left: '78%', size: 18, delay: 0.6, duration: 3.8 },
  { top: '26%', left: '58%', size: 16, delay: 1.1, duration: 3.4 },
  { top: '68%', left: '12%', size: 14, delay: 0.3, duration: 4.1 },
];

/** A calm, playful empty state for Today: a couple of swirling motion-line
 * paths with a few leaves gently bobbing above them. All SVG, colors driven
 * by the design tokens so it adapts to light/dark automatically. */
export function EmptyTodayIllustration() {
  const reducedMotion = useReducedMotion();
  return (
    <div className="relative mx-auto h-40 w-full max-w-xs text-primary">
      <svg
        viewBox="0 0 300 160"
        className="absolute inset-0 h-full w-full text-primary/25"
        aria-hidden="true"
        fill="none"
      >
        <path
          d="M10 120 Q 80 70 150 100 T 290 80"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="1 12"
        />
        <path
          d="M0 60 Q 70 20 140 50 T 300 35"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="1 10"
        />
      </svg>
      {LEAVES.map((leaf, i) => (
        <motion.div
          key={i}
          className="absolute text-primary/70"
          style={{ top: leaf.top, left: leaf.left }}
          animate={
            reducedMotion ? undefined : { y: [0, -8, 0], rotate: [0, 6, -4, 0] }
          }
          transition={{
            duration: leaf.duration,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: leaf.delay,
          }}
        >
          <Leaf size={leaf.size} />
        </motion.div>
      ))}
    </div>
  );
}
