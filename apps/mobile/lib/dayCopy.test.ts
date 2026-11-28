import { describe, expect, it } from 'vitest';
import { dayCopy, greetingFor, type DayCopyInput } from './dayCopy';

const base: DayCopyInput = {
  status: 'active',
  sliderShowing: false,
  count: 3,
  firstUpName: 'Deadbugs',
  revealed: false,
  greeting: 'Good morning',
  summary: {
    headline: 'Rest well.',
    detail: 'Taking time to rest is part of the process.',
    insight: null,
    goalReachedToday: false,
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
  it('greets you, and counts the exercises, while the start slider shows', () => {
    const copy = dayCopy({
      ...base,
      status: 'not_started',
      sliderShowing: true,
    });
    expect(copy.title).toBe('Good morning');
    expect(copy.subtitle).toBe('3 exercises ready when you are.');
    expect(dayCopy({ ...base, sliderShowing: true, count: 1 }).subtitle).toBe(
      '1 exercise ready when you are.',
    );
    expect(dayCopy({ ...base, sliderShowing: true, count: 0 }).subtitle).toBe(
      'Your day is ready when you are.',
    );
  });

  it('keeps the greeting through the start celebration, even once active', () => {
    expect(dayCopy({ ...base, sliderShowing: true }).title).toBe(
      'Good morning',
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
    expect(
      dayCopy({ ...base, firstUpName: undefined, count: 0 }).subtitle,
    ).toBe('Add an exercise whenever you like.');
  });

  it('closes with a short, warm message once the day is over', () => {
    const copy = dayCopy({ ...base, status: 'completed' });
    expect(copy).toEqual({
      title: 'Rest well.',
      subtitle: 'Taking time to rest is part of the process.',
    });
  });
});
