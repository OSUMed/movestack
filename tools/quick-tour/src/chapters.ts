/** The five chapters, in order. `recording` names the files that
 * `npm run tour:record` writes to public/recordings/<recording>.mp4/.json.
 * Captions are short and factual (Quiet Joy). */
export const CHAPTERS = [
  {
    recording: "1-start-your-day",
    title: "Start your day",
    caption: "Swipe to begin your day.",
  },
  {
    recording: "2-practice",
    title: "Practice",
    caption: "One check can advance two goals.",
  },
  {
    recording: "3-focus",
    title: "Focus",
    caption: "One exercise at a time.",
  },
  {
    recording: "4-plan",
    title: "Plan",
    caption: "Drag exercises onto your week.",
  },
  {
    recording: "5-progress",
    title: "Progress",
    caption: "End the day. See your week.",
  },
] as const;

/** Getting Started: how to use the app consistently (the Quick Tour shows
 * what it can do). Recorded by scripts/record-gs.mjs, edited by gs-edit.mjs;
 * a chapter's caption can change mid-chapter through "caption" events. */
export const GS_CHAPTERS = [
  {
    recording: "gs-1-foundation",
    title: "Set your foundation",
    caption: "Start from Foundations, or your own.",
  },
  {
    recording: "gs-2-collection-goal",
    title: "Collection goals",
    caption: "Any exercise contributes to its collection goal.",
  },
  {
    recording: "gs-3-daily",
    title: "Build consistency",
    caption: "Complete exercises throughout the week.",
  },
  {
    recording: "gs-4-personal",
    title: "Personal goals",
    caption: "Add individual goals when you want more specificity.",
  },
  {
    recording: "gs-5-library",
    title: "Grow your library",
    caption: "Save new exercises as you discover them.",
  },
] as const;

/** Getting Started chapters carry more steps, so each may run longer. */
export const GS_MAX_CHAPTER_SECONDS = 16;

/** Timing budget: the whole tour stays under 60 seconds. */
export const TIMING = {
  fps: 30,
  openSeconds: 2.2,
  closeSeconds: 2.6,
  transitionFrames: 12,
  /** A chapter is at most this long on screen... */
  maxChapterSeconds: 11,
  /** ...sped up by at most this much (beyond it, the end is trimmed). */
  maxPlaybackRate: 1.5,
  /** A placeholder's length while a chapter is not recorded yet. */
  placeholderSeconds: 4,
  /** idb logs a touch just before it lands. Measured on the first recordings
   * (log time to first changed frame): typically 0.11-0.27 s. 0.1 s puts the
   * fingertip down just before the app responds. */
  touchLatency: 0.1,
  maxZoom: 1.15,
};

/** One touch or moment from a recording's log (scripts/sim.mjs). A
 * "caption" event switches the chapter caption to `label` from time `t`. Times are
 * seconds into the recording; positions are simulator points (402 x 874).
 * - tap / swipe: a real interaction, drawn as a touch indicator.
 * - begin / end: where the chapter starts and stops in the recording.
 * - zoom: ease in toward (x, y) by `scale` for `d` seconds, then back out.
 * - highlight: a soft outline around the frame (x, y, width, height are the
 *   frame's top-left and size) for `d` seconds. */
export type TourEvent = {
  t: number;
  kind: "tap" | "swipe" | "begin" | "end" | "zoom" | "highlight" | "caption";
  x?: number;
  y?: number;
  toX?: number;
  toY?: number;
  width?: number;
  height?: number;
  d?: number;
  scale?: number;
  label?: string;
};

export type ChapterData = {
  recording: string;
  title: string;
  caption: string;
  /** Seconds into the recording where the chapter starts and its length. */
  start: number;
  length: number;
  /** >1 when a long recording is sped up a little to fit the total. */
  playbackRate: number;
  events: TourEvent[];
  /** False until the chapter has been recorded (Studio still opens). */
  recorded: boolean;
  /** How many chapters the video has (for "2 of 5"). */
  total: number;
};

/** Simulator screen in points, and the recording's pixel scale. */
export const SCREEN = { width: 402, height: 874, scale: 3 };
