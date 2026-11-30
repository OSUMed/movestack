/**
 * The Quick Tour video: a short MP4 hosted in the public `tutorials` bucket
 * of the app's Supabase Storage (made by tools/quick-tour). Replacing the
 * file there updates the tour without an app release.
 */
export const QUICK_TOUR_OBJECT = 'tutorials/movestack-quick-tour.mp4';

export function quickTourUrl(supabaseUrl: string): string | null {
  if (!supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${QUICK_TOUR_OBJECT}`;
}

/**
 * A minimal page that plays the video with the system's own player
 * (WKWebView hands <video> to AVPlayer on iOS). Inline, with native
 * controls, letterboxed on the given background.
 */
export function quickTourHtml(videoUrl: string, background: string): string {
  const src = videoUrl.replace(/"/g, '&quot;');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:${background}}video{width:100%;height:100%;object-fit:contain;background:${background}}</style>
</head><body><video src="${src}" controls playsinline autoplay preload="auto"></video></body></html>`;
}
