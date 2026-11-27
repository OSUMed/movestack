import { describe, expect, it } from 'vitest';
import { uuidv4 } from './uuid';

// Version nibble 4 and variant 8-b: what a strict z.uuid() accepts.
const STRICT_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('uuidv4', () => {
  it('always produces a valid version 4 UUID', () => {
    for (let i = 0; i < 1000; i++) {
      expect(uuidv4()).toMatch(STRICT_V4);
    }
  });

  it('does not repeat across taps', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv4()));
    expect(ids.size).toBe(1000);
  });
});
