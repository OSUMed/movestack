import {
  comparisonText,
  type AnalyticsCollection,
  type AnalyticsExercise,
} from './library';

export const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** The text a collection's progress reduces to, shared by the dashboard's
 * compact row and the detail screen's prominent header. Goal achievement
 * comes from the collection's own weekly target; without one, only its
 * activity is reported - there is no hidden default goal. */
export function describeCollection(c: AnalyticsCollection, days: number) {
  const scored = c.score != null;
  const compare = comparisonText(c.deltaPp, days);
  const count = plural(c.exerciseCount, 'exercise', 'exercises');
  const active = c.activeDays ?? 0;
  const activity = `Active ${plural(active, 'day', 'days')}`;
  const lines = [
    scored ? `${active} of ${c.expected} days` : null,
    scored ? compare : null,
    !scored ? (c.sleeping ? 'Sleeping' : 'No weekly target') : null,
    !scored ? activity : null,
  ].filter(Boolean) as string[];
  const value = scored ? `${Math.round(c.score!)}%` : '—';
  const summary = `${
    scored ? `${Math.round(c.score!)} percent of weekly goal met` : 'No goal'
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
