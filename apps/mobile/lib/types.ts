import type { Exercise } from '../../web/src/lib/types';

// API response shapes live in apps/web/src/lib/types.ts.
export type * from '../../web/src/lib/types';

// The practice shapes sit beside web's usePractice hook, which can't be
// imported here (it pulls in web-only modules), so they are mirrored by
// hand from apps/web/src/hooks/usePractice.ts.
export interface PracticeLog {
  id: string;
  exerciseId: string;
  performedAt: string;
}

export type PracticeStatus =
  'on_track' | 'needs_attention' | 'no_target' | 'not_started';

export interface PracticeStats {
  exerciseId: string;
  /** The exercise's name (stats endpoint). */
  name?: string;
  priority: number;
  /** Weekly Target, 0-7; cadence is derived from it. */
  targetPerWeek: number;
  /** Sleeping: no goal while it sleeps (its target is kept). */
  sleeping?: boolean;
  trackingStartedDate: string | null;
  lastCompletedDate: string | null;
  count14: number;
  count28: number;
  /** Distinct practice DAYS - what adherence is measured against. */
  days14: number;
  days28: number;
  weekCount: number;
  /** Local dates practiced since the week began; absent on older APIs. */
  weekDays?: string[];
  dueToday: boolean;
  expected14: number | null;
  expected28: number | null;
  status14: PracticeStatus;
  status28: PracticeStatus;
  latest: string | null;
  /** Today's logs, newest first. */
  todayLogs: Pick<PracticeLog, 'id' | 'performedAt'>[];
}

export interface TodayItem {
  id: string;
  exerciseId: string;
  position: number;
  exercise: Exercise;
}

export type DayStatus = 'not_started' | 'active' | 'completed';

/** Mirrors DayState in apps/api/src/day/day.service.ts. */
export interface DayState {
  behavioralDate: string;
  status: DayStatus;
  startedAt: string | null;
  endedAt: string | null;
  extendedUntil: string | null;
  resetsAt: string;
  scheduledResetAt: string;
  maxExtendUntil: string;
  dayResetHour: number;
  timezone: string;
}
