'use client';

import { motion, useReducedMotion } from 'motion/react';

/** A small original lighthouse-on-a-cliff scene for the Focus Mode entry
 * point - a dusk sky gradient, a soft light-beam glow, and a simple
 * silhouette. Original shapes only (not a reproduction of any reference
 * image), matching the restrained-illustration approach already used for
 * EmptyTodayIllustration/OnboardingIllustration. */
export function FocusHeroIllustration({
  className = '',
}: {
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <svg
      viewBox="0 0 160 100"
      className={className}
      aria-hidden="true"
      role="img"
    >
      <defs>
        <linearGradient id="focus-hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--focus-bg-from)" />
          <stop offset="100%" stopColor="var(--focus-bg-to)" />
        </linearGradient>
        <radialGradient id="focus-hero-beam" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--focus-glow)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--focus-glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="160" height="100" rx="12" fill="url(#focus-hero-sky)" />
      <circle cx="128" cy="26" r="9" fill="var(--palette-base)" opacity="0.9" />
      <motion.circle
        cx="60"
        cy="38"
        r="26"
        fill="url(#focus-hero-beam)"
        initial={false}
        animate={reducedMotion ? undefined : { opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Cliff */}
      <path
        d="M0 78 Q 40 60 85 70 T 160 64 V100 H0 Z"
        fill="color-mix(in oklch, var(--focus-bg-to), black 25%)"
      />
      {/* Lighthouse tower */}
      <path
        d="M55 70 L60 30 H66 L71 70 Z"
        fill="var(--palette-base)"
        opacity="0.92"
      />
      <rect
        x="57.5"
        y="44"
        width="11"
        height="4"
        fill="var(--palette-structure)"
      />
      <rect
        x="57.5"
        y="56"
        width="11"
        height="4"
        fill="var(--palette-structure)"
      />
      <path d="M58 30 H68 L65 22 H61 Z" fill="var(--focus-ring-from)" />
      <circle cx="63" cy="33" r="2.5" fill="var(--focus-glow)" />
    </svg>
  );
}
