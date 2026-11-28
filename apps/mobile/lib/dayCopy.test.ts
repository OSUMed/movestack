import { describe, expect, it } from 'vitest';
import {
  dayCopy,
  greetingFor,
  motifFor,
  practiceMeta,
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
    headline: 'Rest well.',
    detail: 'Tomorrow is a fresh start.',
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
  it('greets you warmly while the start slider shows', () => {
    const copy = dayCopy({
      ...base,
      status: 'not_started',
      sliderShowing: true,
    });
    expect(copy.title).toBe('Good morning.');
    expect(copy.subtitle).toBe('A little better, a little freer.');
  });

  it('counts the scheduled exercises beside the practice heading', () => {
    expect(practiceMeta(3)).toBe('3 exercises');
    expect(practiceMeta(1)).toBe('1 exercise');
    expect(practiceMeta(0)).toBeUndefined();
  });

  it('keeps the greeting through the start celebration, even once active', () => {
    expect(dayCopy({ ...base, sliderShowing: true }).title).toBe(
      'Good morning.',
    );
  });

  it('suggests the first exercise on an active day', () => {
    expect(dayCopy(base).subtitle).toBe('Start with Deadbugs.');
  });

  it('changes its headline after the day was just started', () => {
    expect(dayCopy(base).title).toBe('Every little movement counts.');
    expect(dayCopy({ ...base, revealed: true }).title).toBe("Let's move.");
  });

  it('is calm when everything is done, or nothing is scheduled', () => {
    expect(dayCopy({ ...base, firstUpName: undefined }).subtitle).toBe(
      'Everything on today is done. Add more, or call it a day.',
    );
    // Nothing scheduled: the empty state below says so; no subtitle here.
    expect(
      dayCopy({ ...base, firstUpName: undefined, count: 0 }).subtitle,
    ).toBe('');
  });

  it('closes with a short, warm message once the day is over', () => {
    const copy = dayCopy({ ...base, status: 'completed' });
    expect(copy).toEqual({
      title: 'Rest well.',
      subtitle: 'Tomorrow is a fresh start.',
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
