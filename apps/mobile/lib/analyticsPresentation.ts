import {
  COLLECTION_WEEKLY_TARGET,
  comparisonText,
  type AnalyticsCollection,
  type AnalyticsExercise,
} from './library';

export const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** The text a collection's progress reduces to, shared by the dashboard's
 * compact row and the detail screen's prominent header. */
export function describeCollection(c: AnalyticsCollection, days: number) {
  const scored = c.score != null;
  const compare = comparisonText(c.deltaPp, days);
  const count = plural(c.exerciseCount, 'exercise', 'exercises');
  const lines = [
    c.usesDefaultTarget ? `${c.practices} of ${c.target} practices` : null,
    c.usesDefaultTarget
      ? `Default target: ${COLLECTION_WEEKLY_TARGET} practices a week`
      : null,
    scored ? compare : null,
    !scored
      ? c.exerciseCount === 0
        ? 'No exercises yet'
        : 'No exercises with a target yet'
      : null,
  ].filter(Boolean) as string[];
  const value = scored ? `${Math.round(c.score!)}%` : '—';
  const summary = `${
    scored
      ? c.usesDefaultTarget
        ? `${c.practices} of ${c.target} practices`
        : `${Math.round(c.score!)} percent of goals met`
      : 'No target'
  }. ${lines.join('. ')}. ${count}.`;
  return { scored, value, lines, count, summary };
}

/** The text one exercise's practice reduces to: days against what's
 * expected, the change from before, and its pace. */
export function describeExercise(e: AnalyticsExercise) {
  const noTarget = e.pace === 'no_target';
  const days =
    noTarget || e.expected <= 0
      ? plural(e.current, 'practice day', 'practice days')
      : `${e.current} of ${e.expected} practice days`;
  const change = e.insufficientHistory
    ? 'New'
    : e.delta === 0
      ? null
      : `${e.delta > 0 ? 'Up' : 'Down'} ${Math.abs(e.delta)} from before`;
  const meta = [days, change].filter(Boolean).join(' · ');
  const percent =
    !noTarget && e.expected > 0
      ? Math.min(100, (e.current / e.expected) * 100)
      : 0;
  return { noTarget, days, change, meta, percent };
}
