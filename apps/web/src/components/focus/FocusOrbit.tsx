'use client';

import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import type { TimerStatus } from '@/hooks/useTimer';

interface FocusOrbitProps {
  size?: number;
  /** 0-1. For countdown: the real fraction of time elapsed. For stopwatch:
   * a repeating fractional position (e.g. seconds-in-minute / 60) - purely
   * decorative motion, never implying a fake completion percentage. */
  progress: number;
  status: TimerStatus;
  timeLabel: string;
  statusLabel: string;
}

const GLOW_BY_STATUS: Record<TimerStatus, number> = {
  idle: 0.35,
  running: 1,
  paused: 0.5,
  completed: 1,
};

/** MoveStack's signature practice timer: a custom SVG ring with a luminous
 * arc and a glowing point riding along it, turning the active theme's
 * achievement color at completion. Colors come from the --focus-* tokens
 * (globals.css), so every theme gets this for free via its own palette -
 * no per-theme duplication. Deliberately calm - it wakes up on start,
 * settles on pause, and ripples once on countdown completion, but never
 * pulses or flashes continuously. */
export function FocusOrbit({
  size = 260,
  progress,
  status,
  timeLabel,
  statusLabel,
}: FocusOrbitProps) {
  const reducedMotion = useReducedMotion();
  const stroke = 10;
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const dashOffset = c * (1 - clamped);
  const angle = clamped * 360 - 90;
  const rad = (angle * Math.PI) / 180;
  const dotX = size / 2 + r * Math.cos(rad);
  const dotY = size / 2 + r * Math.sin(rad);
  const glow = GLOW_BY_STATUS[status];

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--focus-ring-from) 35%, transparent) 0%, color-mix(in srgb, var(--focus-bg-to) 15%, transparent) 55%, transparent 75%)',
        }}
        animate={{ opacity: reducedMotion ? 0.4 : glow * 0.8 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      />
      {/* A restrained warm glow that appears and stays once the session
       * completes - "meaningful milestones" get sand gold, nothing else
       * does, so it reads as distinct from the everyday seafoam ring. */}
      <AnimatePresence>
        {status === 'completed' && (
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 rounded-full"
            style={{
              background:
                'radial-gradient(circle, color-mix(in srgb, var(--focus-glow) 40%, transparent) 0%, transparent 70%)',
            }}
            initial={
              reducedMotion ? { opacity: 0.3 } : { opacity: 0, scale: 0.85 }
            }
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={
              reducedMotion
                ? { duration: 0.2 }
                : { type: 'spring', stiffness: 160, damping: 16 }
            }
          />
        )}
      </AnimatePresence>
      <svg width={size} height={size} className="relative -rotate-0">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <defs>
          <linearGradient
            id="orbit-gradient"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="var(--focus-ring-from)" />
            <stop offset="100%" stopColor="var(--focus-ring-to)" />
          </linearGradient>
        </defs>
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#orbit-gradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          animate={{ strokeDashoffset: dashOffset, opacity: glow }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 90, damping: 22 }
          }
        />
        {status !== 'idle' && (
          <motion.circle
            cx={dotX}
            cy={dotY}
            r={6}
            fill={
              status === 'completed' ? 'var(--focus-glow)' : 'var(--focus-dot)'
            }
            animate={{
              opacity: glow,
              scale: status === 'running' && !reducedMotion ? [1, 1.25, 1] : 1,
            }}
            transition={
              status === 'running' && !reducedMotion
                ? {
                    scale: {
                      duration: 1.6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    },
                  }
                : { duration: 0.4 }
            }
            style={{ transformOrigin: `${dotX}px ${dotY}px` }}
          />
        )}
        <AnimatePresence>
          {status === 'completed' && !reducedMotion && (
            <motion.circle
              key="ripple"
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="var(--focus-glow)"
              strokeWidth={2}
              initial={{ scale: 1, opacity: 0.8 }}
              animate={{ scale: 1.18, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              style={{ transformOrigin: `${size / 2}px ${size / 2}px` }}
            />
          )}
        </AnimatePresence>
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-heading text-4xl font-semibold tabular-nums text-white">
          {timeLabel}
        </span>
        <span className="mt-1 text-xs tracking-wide text-white/60 uppercase">
          {statusLabel}
        </span>
      </div>
    </div>
  );
}
