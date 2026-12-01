/**
 * The tutorial videos: short MP4s hosted in the public `tutorials` bucket of
 * the app's Supabase Storage (made by tools/quick-tour). Replacing a file
 * there updates that video without an app release.
 */
export const TUTORIALS = {
  'quick-tour': {
    object: 'tutorials/movestack-quick-tour.mp4',
    title: 'Quick tour',
  },
  'getting-started': {
    object: 'tutorials/movekeep-getting-started.mp4',
    title: 'Getting started',
  },
} as const;
export type TutorialId = keyof typeof TUTORIALS;

export const QUICK_TOUR_OBJECT = TUTORIALS['quick-tour'].object;

export function isTutorialId(value: unknown): value is TutorialId {
  return typeof value === 'string' && Object.hasOwn(TUTORIALS, value);
}

export function tutorialUrl(
  supabaseUrl: string,
  id: TutorialId = 'quick-tour',
): string | null {
  if (!supabaseUrl) return null;
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${TUTORIALS[id].object}`;
}

/** The Quick Tour's URL (kept for existing callers). */
export function quickTourUrl(supabaseUrl: string): string | null {
  return tutorialUrl(supabaseUrl, 'quick-tour');
}

/**
 * A minimal page that plays the video with the system's own player
 * (WKWebView hands <video> to AVPlayer on iOS). Inline, with native
 * controls, letterboxed on the given background. Starts muted when asked;
 * the screen toggles sound later with `muteScript`.
 */
export function quickTourHtml(
  videoUrl: string,
  background: string,
  muted = true,
): string {
  const src = videoUrl.replace(/"/g, '&quot;');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;height:100%;background:${background}}video{width:100%;height:100%;object-fit:contain;background:${background}}</style>
</head><body><video src="${src}" controls playsinline autoplay preload="auto"${muted ? ' muted' : ''}></video></body></html>`;
}

/** JavaScript for the web view that mutes or unmutes the playing video. */
export function muteScript(muted: boolean): string {
  return `(function(){var v=document.querySelector('video');if(v){v.muted=${muted ? 'true' : 'false'};}})();true;`;
}
