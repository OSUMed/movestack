import * as WebBrowser from 'expo-web-browser';
import { getYoutubeId } from '../../web/src/lib/youtube';

/** A YouTube video's thumbnail, using the web app's id parser. */
export function youtubeThumbnail(url: string | undefined): string | null {
  const id = url ? getYoutubeId(url) : null;
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** Media and source links are user-entered; only open real web links. */
export function openLink(url: string) {
  if (/^https?:\/\//i.test(url)) void WebBrowser.openBrowserAsync(url);
}
