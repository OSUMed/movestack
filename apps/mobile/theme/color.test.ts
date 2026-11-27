import { describe, expect, it } from 'vitest';
import { fade, mix, oklchToHex } from './color';

// Expected values are the sRGB results browsers compute for the same CSS,
// so mobile colors match the web's `color-mix(in oklch, ...)` output.
describe('oklchToHex', () => {
  it('matches Tailwind red-600 (the web light-mode destructive color)', () => {
    expect(oklchToHex(0.577, 0.245, 27.325)).toBe('#e7000b');
  });

  it('matches Tailwind red-400 (the web dark-mode destructive color)', () => {
    expect(oklchToHex(0.704, 0.191, 22.216)).toBe('#ff6467');
  });
});

describe('mix', () => {
  it('returns the first color at 0%', () => {
    expect(mix('#8fd7c6', '#0e3a40', 0)).toBe('#8fd7c6');
  });

  it('returns the second color at 100%', () => {
    expect(mix('#8fd7c6', '#0e3a40', 100)).toBe('#0e3a40');
  });

  it('mixes white and black to the oklch midpoint grey', () => {
    expect(mix('#ffffff', '#000000', 50)).toBe('#636363');
  });
});

describe('fade', () => {
  it('turns a hex color into rgba with the remaining opacity', () => {
    expect(fade('#0e3a40', 88)).toBe('rgba(14, 58, 64, 0.12)');
  });
});
