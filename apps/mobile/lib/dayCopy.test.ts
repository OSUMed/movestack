import { describe, expect, it } from 'vitest';
import {
  dayCopy,
  greetingFor,
  motifFor,
  practiceMeta,
  resetHourLabel,
  type DayCopyInput,
} from './dayCopy';

const base: DayCopyInput = {
  status: 'active',
  sliderShowing: false,
  count: 3,
  firstUpName: 'Deadbugs',
  revealed: false,
  greeting: 'Good morning',
  summary: {
    headline: 'Day complete.',
    detail: '',
    insight: null,
    milestone: false,
  },
};

describe('greetingFor', () => {
  it('follows the hour of the day', () => {
    expect(greetingFor(0)).toBe('Good morning');
    expect(greetingFor(11)).toBe('Good morning');
    expect(greetingFor(12)).toBe('Good afternoon');
    expect(greetingFor(16)).toBe('Good afternoon');
    expect(greetingFor(17)).toBe('Good evening');
    expect(greetingFor(23)).toBe('Good evening');
  });
});

describe('dayCopy', () => {
  it('greets by time of day while the start slider shows', () => {
    const copy = dayCopy({
      ...base,
      status: 'not_started',
      sliderShowing: true,
    });
    expect(copy.title).toBe('Good morning.');
    expect(copy.subtitle).toBe('');
  });

  it('counts the scheduled exercises beside the exercises heading', () => {
    expect(practiceMeta(3)).toBe('3 scheduled');
    expect(practiceMeta(1)).toBe('1 scheduled');
    expect(practiceMeta(0)).toBeUndefined();
  });

  it('keeps the greeting through the start celebration, even once active', () => {
    expect(dayCopy({ ...base, sliderShowing: true }).title).toBe(
      'Good morning.',
    );
  });

  it('names the next exercise on an active day', () => {
    expect(dayCopy(base).subtitle).toBe('Up next: Deadbugs');
  });

  it('uses the same plain headline on an active day, started now or not', () => {
    expect(dayCopy(base).title).toBe('Today');
    expect(dayCopy({ ...base, revealed: true }).title).toBe('Today');
  });

  it('is plain when everything is done, or nothing is scheduled', () => {
    expect(dayCopy({ ...base, firstUpName: undefined }).subtitle).toBe(
      'All exercises completed.',
    );
    // Nothing scheduled: the empty state below says so; no subtitle here.
    expect(
      dayCopy({ ...base, firstUpName: undefined, count: 0 }).subtitle,
    ).toBe('');
  });

  it('closes with a plain statement once the day is over', () => {
    const copy = dayCopy({ ...base, status: 'completed' });
    expect(copy).toEqual({
      title: 'Day complete.',
      subtitle: '',
    });
  });
});

describe('motifFor', () => {
  it('shows a crescent in the evening or once the day is over, a sun otherwise', () => {
    expect(motifFor('not_started', 'Good morning')).toBe('sun');
    expect(motifFor('active', 'Good afternoon')).toBe('sun');
    expect(motifFor('not_started', 'Good evening')).toBe('crescent');
    expect(motifFor('completed', 'Good morning')).toBe('crescent');
  });
});

describe('resetHourLabel', () => {
  it('names the hour the day resets', () => {
    expect(resetHourLabel(0)).toBe('Midnight');
    expect(resetHourLabel(4)).toBe('4 AM');
    expect(resetHourLabel(11)).toBe('11 AM');
    expect(resetHourLabel(12)).toBe('Noon');
    expect(resetHourLabel(15)).toBe('3 PM');
  });
});
