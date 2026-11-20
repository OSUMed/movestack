'use client';

import { Leaf, Moon as MoonIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import type { ThemeMotif } from '@/themes/registry';

/**
 * Small, non-interactive atmospheric decoration for a sidebar's lower
 * edge - the real illustrated artwork (public/themes/<id>/sidebar.webp,
 * see src/themes/definitions/*.json's `sidebarArtwork`) when available,
 * falling back to a hand-coded SVG scene per `motif` if the image is
 * missing or fails to load. `prefers-reduced-motion`-safe; hidden when
 * the sidebar is icon-collapsed (same `group-data-[collapsible=icon]:
 * hidden` pattern used elsewhere in AppShell).
 */
export function ThemeSidebarScene({
  motif,
  artworkSrc,
  size = 'default',
}: {
  motif: ThemeMotif;
  artworkSrc?: string;
  /** 'default' for the real sidebar, 'preview' for a tiny Settings
   * gallery-card thumbnail. */
  size?: 'default' | 'preview';
}) {
  const reducedMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const height = size === 'preview' ? 'h-10' : 'h-44';

  if (artworkSrc && !imgFailed) {
    return (
      <div
        aria-hidden="true"
        className={`group-data-[collapsible=icon]:hidden pointer-events-none relative w-full overflow-hidden ${height}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- static
          export has no next/image loader; a plain <img> from /public is
          the established pattern in this app (see ExerciseCard.tsx). */}
        <img
          src={artworkSrc}
          alt=""
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-bottom"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`group-data-[collapsible=icon]:hidden pointer-events-none relative w-full overflow-hidden ${height}`}
    >
      <svg
        viewBox="0 0 220 80"
        className="absolute inset-0 h-full w-full"
        fill="none"
      >
        <SceneArt motif={motif} reducedMotion={!!reducedMotion} />
      </svg>
      {motif !== 'constellation' && (
        <FloatingAccents motif={motif} reducedMotion={!!reducedMotion} />
      )}
    </div>
  );
}

function SceneArt({
  motif,
  reducedMotion,
}: {
  motif: ThemeMotif;
  reducedMotion: boolean;
}) {
  switch (motif) {
    case 'coastline':
      return (
        <>
          <GlowDot cx={172} cy={20} reducedMotion={reducedMotion} />
          <path
            d="M0 62 Q 30 40 55 55 T 110 50 T 165 58 T 220 48 V80 H0 Z"
            fill="var(--sidebar-accent)"
          />
        </>
      );
    case 'forest':
      return (
        <>
          <GlowDot cx={40} cy={16} r={14} reducedMotion={reducedMotion} />
          <path d="M30 80 L50 30 L70 80 Z" fill="var(--sidebar-accent)" />
          <path d="M80 80 L102 20 L124 80 Z" fill="var(--sidebar-accent)" />
          <path
            d="M140 80 L158 38 L176 80 Z"
            fill="var(--sidebar-accent)"
            opacity="0.8"
          />
        </>
      );
    case 'pastel-hills':
      return (
        <>
          <GlowDot cx={175} cy={18} r={13} reducedMotion={reducedMotion} />
          <path
            d="M0 70 Q 50 35 100 58 T 220 50 V80 H0 Z"
            fill="var(--sidebar-accent)"
          />
          <ellipse
            cx={55}
            cy={22}
            rx="16"
            ry="6"
            fill="var(--sidebar-accent)"
            opacity="0.6"
          />
          <ellipse
            cx={90}
            cy={16}
            rx="12"
            ry="5"
            fill="var(--sidebar-accent)"
            opacity="0.5"
          />
        </>
      );
    case 'orchard':
      return (
        <>
          <GlowDot cx={30} cy={16} r={15} reducedMotion={reducedMotion} />
          <path
            d="M0 72 Q 40 55 90 65 T 220 58 V80 H0 Z"
            fill="var(--sidebar-accent)"
          />
          <circle cx={120} cy={38} r="20" fill="var(--sidebar-accent)" />
          <circle
            cx={165}
            cy={46}
            r="16"
            fill="var(--sidebar-accent)"
            opacity="0.85"
          />
        </>
      );
    case 'constellation':
      return (
        <>
          {[
            [30, 18],
            [62, 30],
            [95, 14],
            [140, 34],
            [175, 20],
          ].map(([x, y], i) => (
            <motion.circle
              key={i}
              cx={x}
              cy={y}
              r={i % 2 === 0 ? 2 : 1.4}
              fill="var(--sidebar-foreground)"
              animate={reducedMotion ? undefined : { opacity: [0.4, 1, 0.4] }}
              transition={{
                duration: 3 + i * 0.4,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.3,
              }}
            />
          ))}
          <path
            d="M30 18 L62 30 L95 14 L140 34 L175 20"
            stroke="var(--sidebar-foreground)"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          <path
            d="M0 70 Q 60 50 110 62 T 220 56 V80 H0 Z"
            fill="var(--sidebar-accent)"
          />
        </>
      );
    case 'cafe-window':
      return (
        <>
          <GlowDot cx={110} cy={30} r={30} reducedMotion={reducedMotion} />
          <rect
            x={70}
            y={10}
            width={80}
            height={56}
            rx={6}
            fill="none"
            stroke="var(--sidebar-accent)"
            strokeWidth="4"
          />
          <line
            x1={110}
            y1={10}
            x2={110}
            y2={66}
            stroke="var(--sidebar-accent)"
            strokeWidth="3"
          />
          <line
            x1={70}
            y1={38}
            x2={150}
            y2={38}
            stroke="var(--sidebar-accent)"
            strokeWidth="3"
          />
        </>
      );
  }
}

function GlowDot({
  cx,
  cy,
  r = 10,
  reducedMotion,
}: {
  cx: number;
  cy: number;
  r?: number;
  reducedMotion: boolean;
}) {
  return (
    <motion.circle
      cx={cx}
      cy={cy}
      r={r}
      fill="var(--sidebar-foreground)"
      initial={false}
      animate={reducedMotion ? undefined : { opacity: [0.85, 1, 0.85] }}
      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
      style={{ filter: 'drop-shadow(0 0 8px var(--sidebar-ring))' }}
    />
  );
}

const ACCENT_BY_MOTIF: Record<ThemeMotif, typeof Leaf> = {
  coastline: Leaf,
  forest: Leaf,
  'pastel-hills': MoonIcon,
  orchard: Leaf,
  constellation: Leaf,
  'cafe-window': Leaf,
};

function FloatingAccents({
  motif,
  reducedMotion,
}: {
  motif: ThemeMotif;
  reducedMotion: boolean;
}) {
  const Icon = ACCENT_BY_MOTIF[motif];
  const spots = [
    { left: '18%', top: '55%', size: 14, duration: 3.6, delay: 0 },
    { left: '40%', top: '62%', size: 11, duration: 4.1, delay: 0.5 },
  ];
  return (
    <>
      {spots.map((spot, i) => (
        <motion.div
          key={i}
          className="absolute text-sidebar-primary/60"
          style={{ left: spot.left, top: spot.top }}
          animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
          transition={{
            duration: spot.duration,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: spot.delay,
          }}
        >
          <Icon size={spot.size} />
        </motion.div>
      ))}
    </>
  );
}
