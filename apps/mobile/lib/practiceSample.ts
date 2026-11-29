/**
 * The Practice sandbox's week. Given the samples' weekly targets and how many
 * planned practices should be finished once today is done, returns what each
 * sample did earlier this week and which one is done today: the earlier ones
 * fill the exercises in order (never past a target), and one more is done
 * today, so ending the day moves the journey by exactly one. At 0 nothing is
 * done at all.
 */
export function weekWithProgress(
  targets: readonly number[],
  done: number,
): { earlier: number[]; doneToday: number | null } {
  const total = targets.reduce((a, b) => a + b, 0);
  const n = Math.min(total, Math.max(0, Math.round(done)));
  let left = Math.max(0, n - 1);
  const earlier = targets.map((target) => {
    const take = Math.min(target, left);
    left -= take;
    return take;
  });
  const next = targets.findIndex((target, i) => earlier[i] < target);
  return { earlier, doneToday: n === 0 || next < 0 ? null : next };
}
