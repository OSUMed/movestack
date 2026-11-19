import confetti from 'canvas-confetti';

// Coastal Night palette (see app/globals.css) - kept as literal hex since
// canvas-confetti reads colors at call time, outside any CSS cascade.
const COLORS = ['#8fd7c6', '#0e3a40', '#f6c97a', '#f7a896', '#f8f5ef'];
// Gold-forward for the bigger 100%-of-day milestone, so that burst reads
// distinctly warmer/richer than an ordinary per-exercise completion.
const MILESTONE_COLORS = ['#f6c97a', '#f7a896', '#8fd7c6', '#0e3a40'];

function reducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Normalized (0-1) confetti origin for the element a completion action was
 * clicked from, so the burst starts where the user is actually looking. */
export function originFromEvent(e: { currentTarget: HTMLElement }): {
  x: number;
  y: number;
} {
  const rect = e.currentTarget.getBoundingClientRect();
  return {
    x: (rect.left + rect.width / 2) / window.innerWidth,
    y: (rect.top + rect.height / 2) / window.innerHeight,
  };
}

/** One wide burst anchored to the clicked completion control - a single
 * emitter with a fanned-out spread covering roughly half the viewport width,
 * Marvin-style, rather than several separate origins. Skips entirely if the
 * viewer prefers reduced motion. */
export function celebrateCompletion(origin?: { x: number; y: number }) {
  if (reducedMotion()) return;
  const base = origin ?? { x: 0.5, y: 0.7 };
  confetti({
    particleCount: 100,
    spread: 115,
    startVelocity: 48,
    gravity: 1.1,
    ticks: 180,
    origin: {
      x: Math.min(1, Math.max(0, base.x)),
      y: Math.min(1, Math.max(0, base.y)),
    },
    colors: COLORS,
    disableForReducedMotion: true,
  });
}

/** The bigger celebration for reaching 100% - same wide single burst,
 * centered and with more particles so the milestone reads as more than an
 * ordinary completion. */
export function celebrateMilestone() {
  if (reducedMotion()) return;
  confetti({
    particleCount: 160,
    spread: 130,
    startVelocity: 52,
    gravity: 1,
    ticks: 200,
    origin: { x: 0.5, y: 0.5 },
    colors: MILESTONE_COLORS,
    disableForReducedMotion: true,
  });
}
