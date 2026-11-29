import type { EveningSummary } from './eveningSummary';
import type { DayStatus } from './types';

/** The hour the day resets, as a short label: "Midnight", "4 AM", "Noon". */
export function resetHourLabel(hour: number) {
  if (hour === 0) return 'Midnight';
  if (hour === 12) return 'Noon';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

export function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export interface DayCopyInput {
  status: DayStatus;
  /** The start slider is on screen (before the day, or just after it). */
  sliderShowing: boolean;
  /** How many exercises are scheduled. */
  count: number;
  /** The first exercise not yet done, to suggest. */
  firstUpName: string | undefined;
  /** The day was started in this session, with the celebration. */
  revealed: boolean;
  greeting: string;
  /** The closing note, from this week's recorded numbers. */
  summary: EveningSummary;
}

/** The headline and subline at the top of Today (and of Practice, which
 * mirrors it): one place, so the two screens always say the same things. */
export function dayCopy(i: DayCopyInput): { title: string; subtitle: string } {
  if (i.sliderShowing) {
    return {
      title: `${i.greeting}.`,
      subtitle: '',
    };
  }
  if (i.status === 'active') {
    return {
      title: 'Today',
      subtitle: i.firstUpName
        ? `Up next: ${i.firstUpName}`
        : i.count > 0
          ? 'All exercises completed.'
          : // Nothing scheduled: the list below already says so - no need
            // to say it twice.
            '',
    };
  }
  return { title: i.summary.headline, subtitle: i.summary.detail };
}

/** The meta beside the "Your practice" heading: how many are scheduled. */
export function practiceMeta(count: number): string | undefined {
  return count > 0 ? `${count} scheduled` : undefined;
}

/** The greeting's ornament: a crescent once the day is over or it is evening,
 * a sun otherwise. */
export function motifFor(
  status: DayStatus,
  greeting: string,
): 'sun' | 'crescent' {
  return status === 'completed' || greeting === 'Good evening'
    ? 'crescent'
    : 'sun';
}
