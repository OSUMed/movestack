'use client';

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import './MoveStackProgress.css';

type ProgressProps = {
  value: number;
  label?: string;
  className?: string;
};

type TodayProgressProps = ProgressProps & {
  celebrationId?: string | number | null;
  onCelebrate?: () => void;
};

const clamp = (value: number) =>
  Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));

export function TodayProgress({
  value,
  label = "Today's progress",
  celebrationId = null,
  onCelebrate,
  className = '',
}: TodayProgressProps) {
  const reducedMotion = useReducedMotion();
  const percent = clamp(value);
  const [phase, setPhase] = useState<'normal' | 'impact' | 'achieved'>(
    'normal',
  );
  const initialized = useRef(false);
  const lastCelebrationId = useRef<string | number | null>(celebrationId);
  const celebrateRef = useRef(onCelebrate);

  useEffect(() => {
    celebrateRef.current = onCelebrate;
  }, [onCelebrate]);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      lastCelebrationId.current = celebrationId;
      return;
    }
    if (celebrationId == null || celebrationId === lastCelebrationId.current)
      return;
    lastCelebrationId.current = celebrationId;
    if (percent < 100) return;

    if (reducedMotion) {
      setPhase('achieved');
      celebrateRef.current?.();
      return;
    }

    setPhase('impact');
    const morphTimer = window.setTimeout(() => setPhase('achieved'), 480);
    const confettiTimer = window.setTimeout(
      () => celebrateRef.current?.(),
      580,
    );
    return () => {
      window.clearTimeout(morphTimer);
      window.clearTimeout(confettiTimer);
    };
  }, [celebrationId, percent, reducedMotion]);

  useEffect(() => {
    if (percent < 100) setPhase('normal');
  }, [percent]);

  const spring = reducedMotion
    ? { duration: 0 }
    : {
        type: 'spring' as const,
        stiffness: 115,
        damping: 19,
        mass: 1,
      };

  return (
    <div className={`ms-today-progress ${className}`}>
      <div className="ms-progress-heading">
        <span>{label}</span>
        <strong>{Math.round(value)}%</strong>
      </div>
      <div
        className="ms-track ms-today-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <motion.div
          className="ms-today-fill"
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={spring}
        />
        <motion.span
          aria-hidden="true"
          className="ms-orb"
          initial={false}
          animate={{
            left: `${percent}%`,
            scaleX: phase === 'impact' ? [1, 1.4, 0.55, 1.14, 1] : 1,
            scaleY: phase === 'impact' ? [1, 0.8, 1.55, 0.85, 1] : 1,
            opacity: phase === 'achieved' ? 0 : 1,
          }}
          transition={
            phase === 'impact' ? { duration: 0.48, ease: 'easeOut' } : spring
          }
        />
        <AnimatePresence>
          {phase === 'impact' && !reducedMotion && (
            <motion.span
              aria-hidden="true"
              className="ms-impact-ring"
              initial={{ scale: 0.15, opacity: 0.9 }}
              animate={{ scale: 3.4, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {phase === 'achieved' && percent === 100 && (
            <motion.div
              className="ms-achievement"
              initial={
                reducedMotion ? false : { opacity: 0, scale: 0.73, y: 8 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : {
                      type: 'spring',
                      stiffness: 340,
                      damping: 19,
                    }
              }
            >
              <span className="ms-check">✓</span>
              <strong>Crushed it!</strong>
              <span aria-hidden="true">✦</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function ExerciseAdherenceBar({
  value,
  label = '14-day adherence',
  className = '',
}: ProgressProps) {
  const reducedMotion = useReducedMotion();
  const percent = clamp(value);
  const complete = value >= 100;
  return (
    <div className={`ms-exercise-progress ${className}`}>
      <div className="ms-progress-heading">
        <span>{label}</span>
        <strong>{Math.round(value)}%</strong>
      </div>
      <div
        className="ms-track ms-exercise-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <motion.div
          className={`ms-liquid-fill ${complete ? 'ms-liquid-complete' : ''}`}
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 105, damping: 20 }
          }
        >
          <span className="ms-liquid-wave" aria-hidden="true" />
          <AnimatePresence>
            {complete && (
              <motion.span
                className="ms-gold-overlay"
                initial={reducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.5 }}
              >
                {!reducedMotion && <span className="ms-gold-shimmer" />}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

export function AnimatedExerciseDetails({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="details"
          initial={reducedMotion ? false : { height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{
            duration: reducedMotion ? 0 : 0.28,
            ease: 'easeInOut',
          }}
          style={{ overflow: 'hidden' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A number that pops/slides into place whenever it changes - used for small
 * counters (e.g. "2/5 completed") so routine progress still feels alive. */
export function AnimatedNumber({
  value,
  className = '',
}: {
  value: number | string;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <span className={`relative inline-grid ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={reducedMotion ? false : { y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -10, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="col-start-1 row-start-1 tabular-nums"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
