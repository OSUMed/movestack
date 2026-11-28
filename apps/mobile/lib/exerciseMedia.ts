import type { Exercise } from '@/lib/types';
import { getVideoEmbedUrl } from '../../web/src/lib/video-embed';
import { getYoutubeId } from '../../web/src/lib/youtube';

export interface VideoRef {
  url: string;
  title: string;
  provider: 'youtube' | 'vimeo' | 'instagram' | 'external';
  /** A still to show before playing, when the provider offers one. */
  thumbnail: string | null;
  /** A trusted player URL for in-app playback, or null (open externally). */
  embedUrl: string | null;
}

const URL_RE = /https?:\/\/[^\s)<>"']+/gi;
const VIDEO_HOSTS = /(youtube\.com|youtu\.be|vimeo\.com|instagram\.com)/i;

function providerOf(url: string): VideoRef['provider'] {
  if (/youtube\.com|youtu\.be/i.test(url)) return 'youtube';
  if (/vimeo\.com/i.test(url)) return 'vimeo';
  if (/instagram\.com/i.test(url)) return 'instagram';
  return 'external';
}

/**
 * Every video an exercise points to, from its attached media, its source
 * link, and any video links written into its description or cues - each
 * once, in that order. Uses only existing fields.
 */
export function videosOf(exercise: Exercise): VideoRef[] {
  const found: { url: string; title?: string | null }[] = [
    ...(exercise.media ?? []).map((m) => ({ url: m.url, title: m.title })),
  ];
  const source = exercise.metadata.sourceUrl;
  if (source && VIDEO_HOSTS.test(source)) {
    found.push({ url: source, title: exercise.metadata.sourceTitle });
  }
  for (const text of [exercise.description, exercise.notes]) {
    for (const match of text?.matchAll(URL_RE) ?? []) {
      const url = match[0].replace(/[.,;]+$/, '');
      if (VIDEO_HOSTS.test(url)) found.push({ url });
    }
  }
  const seen = new Set<string>();
  return found
    .filter(
      (v) => /^https?:\/\//i.test(v.url) && !seen.has(v.url) && seen.add(v.url),
    )
    .map((v) => {
      const provider = providerOf(v.url);
      const id = provider === 'youtube' ? getYoutubeId(v.url) : null;
      return {
        url: v.url,
        provider,
        title:
          v.title?.trim() ||
          (provider === 'youtube' ? 'YouTube video' : 'Video'),
        thumbnail: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null,
        embedUrl: getVideoEmbedUrl(v.url),
      };
    });
}

/** Whether there is anything to read in the Instructions sheet. */
export function hasInstructions(exercise: Exercise) {
  return Boolean(exercise.description?.trim() || exercise.notes?.trim());
}

export type MdBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'paragraph'; text: string };

/** A small Markdown reader for exercise text: headings, bullet and
 * numbered lists, paragraphs. Inline **bold** is kept for the renderer. */
export function parseMarkdown(text: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length)
      blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: 'heading', text: heading[1] });
    } else if (bullet) {
      flush();
      blocks.push({ kind: 'bullet', text: bullet[1] });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

/** Splits "a **b** c" into plain and bold runs. */
export function boldRuns(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) =>
      part.startsWith('**') && part.endsWith('**')
        ? { text: part.slice(2, -2), bold: true }
        : { text: part, bold: false },
    );
}
