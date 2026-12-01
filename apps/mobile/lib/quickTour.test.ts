import { describe, expect, it } from 'vitest';
import {
  isTutorialId,
  muteScript,
  quickTourHtml,
  quickTourUrl,
  tutorialUrl,
} from './quickTour';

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

describe('tutorials', () => {
  it('points Getting Started at its own object', () => {
    expect(tutorialUrl('https://abc.supabase.co', 'getting-started')).toBe(
      'https://abc.supabase.co/storage/v1/object/public/tutorials/movekeep-getting-started.mp4',
    );
  });

  it('recognizes only known tutorial ids', () => {
    expect(isTutorialId('getting-started')).toBe(true);
    expect(isTutorialId('quick-tour')).toBe(true);
    expect(isTutorialId('nope')).toBe(false);
    expect(isTutorialId(undefined)).toBe(false);
  });

  it('starts muted by default and can start with sound', () => {
    expect(quickTourHtml('https://x.test/v.mp4', '#fff')).toContain(' muted');
    expect(quickTourHtml('https://x.test/v.mp4', '#fff', false)).not.toContain(
      ' muted',
    );
  });

  it("toggles the playing video's sound", () => {
    expect(muteScript(false)).toContain('v.muted=false');
    expect(muteScript(true)).toContain('v.muted=true');
  });
});
