import confetti from 'canvas-confetti';

const COLORS = ['#21654f', '#2e8a6c', '#16a34a', '#86efac', '#f7f8f5'];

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

/** Three overlapping bursts (left/center/right of the origin) for a wide,
 * Marvin-style spread anchored to the action, rather than one narrow blob at
 * a fixed page location. Skips entirely if the viewer prefers reduced motion. */
export function celebrateCompletion(origin?: { x: number; y: number }) {
  if (reducedMotion()) return;
  const base = origin ?? { x: 0.5, y: 0.7 };
  const offsets = [-0.16, 0, 0.16];
  for (const dx of offsets) {
    confetti({
      particleCount: 22,
      spread: 85,
      startVelocity: 30,
      ticks: 180,
      origin: { x: Math.min(1, Math.max(0, base.x + dx)), y: base.y },
      colors: COLORS,
      disableForReducedMotion: true,
    });
  }
}

/** The bigger celebration for reaching 100% - same wide spread, centered and
 * doubled up so the milestone reads as more than an ordinary completion. */
export function celebrateMilestone() {
  if (reducedMotion()) return;
  celebrateCompletion({ x: 0.5, y: 0.55 });
  window.setTimeout(() => celebrateCompletion({ x: 0.5, y: 0.5 }), 120);
}
