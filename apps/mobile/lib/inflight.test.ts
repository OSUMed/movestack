import { describe, expect, it } from 'vitest';
import { createInflight } from './inflight';

describe('createInflight', () => {
  it('lets a key through once until it is released', () => {
    const inflight = createInflight();
    expect(inflight.claim(['a'])).toEqual(['a']);
    expect(inflight.claim(['a'])).toEqual([]);
    inflight.release(['a']);
    expect(inflight.claim(['a'])).toEqual(['a']);
  });

  it('claims only the free keys of a batch, once each', () => {
    const inflight = createInflight();
    inflight.claim(['a']);
    expect(inflight.claim(['a', 'b', 'b', 'c'])).toEqual(['b', 'c']);
  });

  it('releasing a key that was never claimed changes nothing', () => {
    const inflight = createInflight();
    inflight.claim(['a']);
    inflight.release(['z']);
    expect(inflight.claim(['a'])).toEqual([]);
  });
});
