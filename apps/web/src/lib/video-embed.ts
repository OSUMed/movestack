import { getYoutubeId } from './youtube';

/** Build player URLs only for supported providers, never arbitrary iframe origins. */
export function getVideoEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    const youtubeId = getYoutubeId(value);
    if (youtubeId) {
      const player = new URL(`https://www.youtube.com/embed/${youtubeId}`);
      player.searchParams.set('playsinline', '1');
      const time = url.searchParams.get('t') ?? url.searchParams.get('start');
      if (time) {
        const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(time);
        const seconds = /^\d+$/.test(time)
          ? Number(time)
          : match
            ? Number(match[1] ?? 0) * 3600 +
              Number(match[2] ?? 0) * 60 +
              Number(match[3] ?? 0)
            : 0;
        if (Number.isSafeInteger(seconds) && seconds > 0)
          player.searchParams.set('start', String(seconds));
      }
      return player.href;
    }
    const host = url.hostname.replace(/^www\./, '');
    const match =
      host === 'vimeo.com'
        ? /^\/(\d+)(?:\/([a-zA-Z0-9]+))?\/?$/.exec(url.pathname)
        : host === 'player.vimeo.com'
          ? /^\/video\/(\d+)\/?$/.exec(url.pathname)
          : null;
    if (!match) return null;
    const player = new URL(`https://player.vimeo.com/video/${match[1]}`);
    const hash = match[2] ?? url.searchParams.get('h');
    if (hash && /^[a-zA-Z0-9]+$/.test(hash)) player.searchParams.set('h', hash);
    return player.href;
  } catch {
    return null;
  }
}
