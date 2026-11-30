import { fade } from "@remotion/transitions/fade";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { Fragment } from "react";
import { Chapter } from "./Chapter";
import { TIMING, type ChapterData } from "./chapters";
import { TitleCard } from "./TitleCard";

export type QuickTourProps = { chapters: ChapterData[] };

/** Frames each chapter is on screen, after any speed-up. */
export const chapterFrames = (c: ChapterData) =>
  Math.round((c.length / c.playbackRate) * TIMING.fps);

const seconds = (s: number) => Math.round(s * TIMING.fps);

/** Total length: every scene, minus the overlap of each crossfade. */
export const tourFrames = (chapters: ChapterData[]) =>
  seconds(TIMING.openSeconds) +
  seconds(TIMING.closeSeconds) +
  chapters.reduce((sum, c) => sum + chapterFrames(c), 0) -
  (chapters.length + 1) * TIMING.transitionFrames;

// A plain function, not a component: TransitionSeries checks its children's
// element types directly.
const fadeIn = () => (
  <TransitionSeries.Transition
    presentation={fade()}
    timing={linearTiming({ durationInFrames: TIMING.transitionFrames })}
  />
);

export const QuickTour: React.FC<QuickTourProps> = ({ chapters }) => (
  <TransitionSeries>
    <TransitionSeries.Sequence durationInFrames={seconds(TIMING.openSeconds)}>
      <TitleCard variant="open" />
    </TransitionSeries.Sequence>
    {chapters.map((c, i) => (
      <Fragment key={c.recording}>
        {fadeIn()}
        <TransitionSeries.Sequence durationInFrames={chapterFrames(c)}>
          <Chapter chapter={c} index={i} />
        </TransitionSeries.Sequence>
      </Fragment>
    ))}
    {fadeIn()}
    <TransitionSeries.Sequence durationInFrames={seconds(TIMING.closeSeconds)}>
      <TitleCard variant="close" />
    </TransitionSeries.Sequence>
  </TransitionSeries>
);
