import { describe, expect, it } from 'vitest';
import { quickTourHtml, quickTourUrl } from './quickTour';

describe('quickTourUrl', () => {
  it('points at the public tutorials object', () => {
    expect(quickTourUrl('https://abc.supabase.co/')).toBe(
      'https://abc.supabase.co/storage/v1/object/public/tutorials/movestack-quick-tour.mp4',
    );
  });

  it('is null without a Supabase URL', () => {
    expect(quickTourUrl('')).toBeNull();
  });
});

describe('quickTourHtml', () => {
  it('plays inline with native controls', () => {
    const html = quickTourHtml('https://x.test/v.mp4', '#fff2e6');
    expect(html).toContain('src="https://x.test/v.mp4"');
    expect(html).toContain('playsinline');
    expect(html).toContain('controls');
  });

  it('escapes quotes in the URL', () => {
    expect(quickTourHtml('https://x.test/"a', '#000')).toContain('&quot;a');
  });
});
