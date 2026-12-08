import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEMES, getTheme } from './registry';

describe('theme registry', () => {
  it("includes the mobile app's Quiet Joy editions", () => {
    expect(THEMES.map((t) => t.id)).toEqual(
      expect.arrayContaining(['ink-paper', 'kyoto', 'alpine', 'rosewood']),
    );
    expect(getTheme('kyoto').name).toBe('Kyoto');
  });

  it('has a CSS palette block for every theme', () => {
    const css = readFileSync(
      join(import.meta.dirname, '../app/globals.css'),
      'utf8',
    );
    for (const theme of THEMES)
      expect(css, theme.id).toContain(`[data-theme='${theme.id}']`);
  });
});
