import confetti from 'canvas-confetti';

const COLORS = ['#21654f', '#2e8a6c', '#16a34a', '#86efac', '#f7f8f5'];

/** One confetti burst for a practice completion - skips if the viewer prefers reduced motion. */
export function celebrateCompletion() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  confetti({
    particleCount: 30,
    spread: 70,
    startVelocity: 35,
    origin: { y: 0.7 },
    colors: COLORS,
    disableForReducedMotion: true,
  });
}
