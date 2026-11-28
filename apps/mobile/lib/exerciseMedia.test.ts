import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/lib/types';
import {
  boldRuns,
  hasInstructions,
  parseMarkdown,
  videosOf,
} from './exerciseMedia';

const ex = (over: Partial<Exercise> = {}): Exercise =>
  ({
    id: 'e',
    name: 'X',
    description: null,
    notes: null,
    metadata: {},
    media: [],
    ...over,
  }) as unknown as Exercise;

describe('videosOf', () => {
  it('finds media, source and links in the text, each once', () => {
    const videos = videosOf(
      ex({
        media: [
          {
            id: 'm',
            url: 'https://youtu.be/abc12345678',
            title: 'Demo',
            provider: 'youtube',
          },
        ] as never,
        metadata: {
          sourceUrl: 'https://vimeo.com/123',
          sourceTitle: 'Source',
        } as never,
        description:
          'Watch https://youtu.be/abc12345678. Also https://www.youtube.com/watch?v=zzzzzzzzzzz, then rest.',
        notes: 'See https://example.com/article for reading.',
      }),
    );
    expect(videos.map((v) => v.provider)).toEqual([
      'youtube',
      'vimeo',
      'youtube',
    ]);
    expect(videos[0].thumbnail).toContain('abc12345678');
    expect(videos[2].url).toBe('https://www.youtube.com/watch?v=zzzzzzzzzzz');
  });

  it('has nothing to show when there are no video links', () => {
    expect(videosOf(ex({ description: 'No links here' }))).toEqual([]);
  });
});

describe('embedded playback', () => {
  it('embeds YouTube and Vimeo only, and leaves everything else to the browser', () => {
    const videos = videosOf(
      ex({
        media: [
          { id: '1', url: 'https://youtu.be/abc12345678', provider: 'youtube' },
          { id: '2', url: 'https://vimeo.com/123456', provider: 'vimeo' },
          {
            id: '3',
            url: 'https://www.instagram.com/p/xyz',
            provider: 'instagram',
          },
        ] as never,
      }),
    );
    expect(videos[0].embedUrl).toContain('youtube.com/embed/abc12345678');
    expect(videos[1].embedUrl).toContain('player.vimeo.com/video/123456');
    expect(videos[2].embedUrl).toBeNull();
  });
});

describe('instructions', () => {
  it('knows when there is something to read', () => {
    expect(hasInstructions(ex())).toBe(false);
    expect(hasInstructions(ex({ notes: '  Keep ribs down ' }))).toBe(true);
  });

  it('reads headings, lists and paragraphs', () => {
    expect(
      parseMarkdown('## Setup\nKneel tall.\nChest up.\n\n- Breathe\n1. Rotate'),
    ).toEqual([
      { kind: 'heading', text: 'Setup' },
      { kind: 'paragraph', text: 'Kneel tall. Chest up.' },
      { kind: 'bullet', text: 'Breathe' },
      { kind: 'bullet', text: 'Rotate' },
    ]);
    expect(boldRuns('keep **ribs down** please')).toEqual([
      { text: 'keep ', bold: false },
      { text: 'ribs down', bold: true },
      { text: ' please', bold: false },
    ]);
  });
});
