import type { WeekExercise } from './weekReflection';

/**
 * The weeks Practice can rehearse, as plain data. Each has four sample
 * exercises with weekly targets and what was already done earlier this week;
 * `done` lists which of them are completed "today". Nothing here touches real
 * history.
 */
export interface JourneyScenario {
  id: string;
  label: string;
  targets: readonly [number, number, number, number];
  earlier: readonly [number, number, number, number];
  done: readonly number[];
}

export const JOURNEY_SCENARIOS: readonly JourneyScenario[] = [
  {
    id: 'start',
    label: 'Week started',
    targets: [3, 3, 2, 2],
    earlier: [0, 0, 0, 0],
    done: [],
  },
  {
    id: 'early',
    label: 'In progress',
    targets: [3, 3, 2, 2],
    earlier: [1, 0, 0, 0],
    done: [0],
  },
  {
    id: 'mid',
    label: 'Halfway',
    targets: [3, 3, 2, 2],
    earlier: [2, 1, 0, 0],
    done: [1],
  },
  {
    id: 'momentum',
    label: 'In progress',
    targets: [3, 3, 2, 2],
    earlier: [3, 2, 1, 0],
    done: [2],
  },
  {
    id: 'final',
    label: 'Nearly complete',
    targets: [3, 3, 2, 2],
    earlier: [3, 3, 1, 0],
    done: [2],
  },
  {
    id: 'almost',
    label: 'Nearly complete',
    targets: [5, 5, 5, 5],
    earlier: [5, 5, 4, 4],
    done: [2],
  },
  {
    id: 'complete',
    label: 'Complete',
    targets: [3, 3, 2, 2],
    earlier: [3, 3, 2, 1],
    done: [3],
  },
  {
    id: 'quiet',
    label: 'No recent activity',
    targets: [3, 3, 2, 2],
    earlier: [2, 1, 0, 0],
    done: [],
  },
  {
    id: 'none',
    label: 'No targets',
    targets: [0, 0, 0, 0],
    earlier: [0, 0, 0, 0],
    done: [0, 1],
  },
];

/** The scenario's week as the stats the reflection reads, given how many
 * times each sample was logged today. */
export function scenarioWeek(
  scenario: JourneyScenario,
  names: readonly string[],
  todayCounts: readonly number[],
): WeekExercise[] {
  return scenario.targets.map((targetPerWeek, i) => ({
    id: `practice-exercise-${i}`,
    name: names[i],
    targetPerWeek,
    weekCount: scenario.earlier[i] + (todayCounts[i] ?? 0),
    todayLogs: Array.from({ length: todayCounts[i] ?? 0 }, () => ({})),
  }));
}

const SAMPLE_TARGETS = [3, 3, 2, 2] as const;

/** The planned practices in the sample week: the stepper's maximum. */
export const SAMPLE_TOTAL = SAMPLE_TARGETS.reduce((a, b) => a + b, 0);

/** A week with exactly `done` planned practices finished once today is done:
 * the earlier ones fill the exercises in order (never past a target), and one
 * more exercise is done today, so ending the day moves the journey by one.
 * At 0 nothing is done at all. */
export function weekForProgress(done: number): JourneyScenario {
  const n = Math.min(SAMPLE_TOTAL, Math.max(0, Math.round(done)));
  let left = Math.max(0, n - 1);
  const earlier = SAMPLE_TARGETS.map((target) => {
    const take = Math.min(target, left);
    left -= take;
    return take;
  }) as unknown as JourneyScenario['earlier'];
  const next = SAMPLE_TARGETS.findIndex((target, i) => earlier[i] < target);
  return {
    id: `custom:${n}`,
    label: `${n} completed`,
    targets: SAMPLE_TARGETS,
    earlier,
    done: n === 0 || next < 0 ? [] : [next],
  };
}

/** A scenario by id: one of the named weeks, or `custom:N`. */
export function scenarioById(id: string): JourneyScenario {
  if (id.startsWith('custom:')) return weekForProgress(Number(id.slice(7)));
  return JOURNEY_SCENARIOS.find((s) => s.id === id) ?? JOURNEY_SCENARIOS[2];
}

/** How many planned practices are finished once the scenario's day is done. */
export function doneAfter(scenario: JourneyScenario): number {
  return scenario.targets.reduce(
    (sum, target, i) =>
      sum +
      Math.min(
        target,
        scenario.earlier[i] + (scenario.done.includes(i) ? 1 : 0),
      ),
    0,
  );
}
