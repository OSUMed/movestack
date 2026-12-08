'use client';

import { useEffect } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { Sparkles } from 'lucide-react';
import {
  PATH_D,
  PATH_LENGTH,
  VIEWBOX,
  fractionOf,
  pointAt,
} from '@/lib/journeyGeometry';

/** Where the trail ends (the path's last point). */
const DEST = { x: 300, y: 30 };

/**
 * The week review shown when the day ends, as in the mobile app's Weekly
 * Journey: a winding trail, a traveler at exactly this week's progress along
 * its length, and a destination at the end. When the day has just ended, the
 * traveler moves from where the week stood to where it stands now; reopening
 * the page later shows it settled. Mobile's particles and haptics are left
 * out.
 */
export function WeeklyJourney({
  total,
  progress,
  previous,
  insight,
  milestone,
  animate: play,
}: {
  /** The week's plan: every weekly target summed. */
  total: number;
  /** Capped progress after today, and before it. */
  progress: number;
  previous: number;
  insight: string | null;
  milestone: boolean;
  /** The day was just ended here: play the journey. */
  animate: boolean;
}) {
  const reduced = useReducedMotion();
  const hasPlan = total > 0;
  const before = fractionOf(previous, total);
  const after = fractionOf(progress, total);
  const gained = Math.max(0, progress - previous);
  // Travel needs real progress; nothing fictional is animated.
  const travels = play && !reduced && hasPlan && gained > 0;
  const arrived = after >= 1;

  const p = useMotionValue(travels ? before : after);
  useEffect(() => {
    if (!travels) {
      p.set(after);
      return;
    }
    const controls = animate(p, after, {
      delay: 0.35,
      duration: 0.7 + 0.4 * Math.min(1, (after - before) / 0.3),
      ease: 'easeInOut',
    });
    return () => controls.stop();
  }, [travels, before, after, p]);

  const dashOffset = useTransform(p, (v) => PATH_LENGTH * (1 - v));
  const cx = useTransform(p, (v) => pointAt(v).x);
  const cy = useTransform(p, (v) => pointAt(v).y);

  return (
    <section aria-label="Week review" className="space-y-3">
      {hasPlan && (
        <svg
          viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
          className="w-full max-w-xl"
          role="img"
          aria-label={`Weekly journey: ${progress} of ${total} weekly targets${arrived ? ', destination reached' : ''}`}
        >
          <path
            d={PATH_D}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <motion.path
            d={PATH_D}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${PATH_LENGTH} ${PATH_LENGTH}`}
            style={{ strokeDashoffset: dashOffset }}
          />
          {/* The destination: a quiet marker, filled once it's reached. */}
          <motion.g
            initial={false}
            animate={{ scale: arrived ? [1, 1.25, 1] : 1 }}
            transition={{ delay: travels ? 1.2 : 0, duration: 0.5 }}
            style={{ transformOrigin: `${DEST.x}px ${DEST.y}px` }}
          >
            <circle
              cx={DEST.x}
              cy={DEST.y}
              r={13}
              fill={arrived ? 'var(--achievement)' : 'var(--card)'}
              stroke="var(--achievement)"
              strokeWidth={3}
            />
            <path
              d={`M ${DEST.x} ${DEST.y - 7} L ${DEST.x + 2} ${DEST.y - 2} L ${DEST.x + 7} ${DEST.y} L ${DEST.x + 2} ${DEST.y + 2} L ${DEST.x} ${DEST.y + 7} L ${DEST.x - 2} ${DEST.y + 2} L ${DEST.x - 7} ${DEST.y} L ${DEST.x - 2} ${DEST.y - 2} Z`}
              fill={arrived ? 'var(--card)' : 'var(--achievement)'}
            />
          </motion.g>
          {/* The traveler. */}
          <motion.circle
            cx={cx}
            cy={cy}
            r={10}
            fill="var(--primary)"
            stroke="var(--card)"
            strokeWidth={4}
          />
        </svg>
      )}

      {hasPlan && (
        <p className="flex flex-wrap items-baseline gap-x-3 text-sm">
          <span className="font-medium">
            {progress} of {total} weekly targets
          </span>
          {gained > 0 && (
            <motion.span
              initial={travels ? { opacity: 0 } : false}
              animate={{ opacity: 1 }}
              transition={{ delay: travels ? 1.1 : 0 }}
              className="text-muted-foreground"
            >
              +{gained} today
            </motion.span>
          )}
        </p>
      )}

      {insight && (
        <motion.p
          initial={travels ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ delay: travels ? 1.35 : 0, duration: 0.5 }}
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
        >
          {milestone && (
            <Sparkles className="size-4 shrink-0 text-achievement" />
          )}
          {insight}
        </motion.p>
      )}
    </section>
  );
}
