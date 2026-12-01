import { Audio } from "@remotion/media";
import { fade } from "@remotion/transitions/fade";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { Fragment } from "react";
import { interpolate, staticFile, useVideoConfig } from "remotion";
import { Chapter } from "./Chapter";
import { TIMING, type ChapterData } from "./chapters";
import { TitleCard } from "./TitleCard";

export type QuickTourProps = { chapters: ChapterData[]; openLine: string };

/** Background music (scripts/make-music.py, owned outright), kept low and
 * faded at both ends. The app starts tutorials muted. */
const Music: React.FC = () => {
  const { durationInFrames, fps } = useVideoConfig();
  return (
    <Audio
      src={staticFile("music/quiet-joy.m4a")}
      volume={(f) =>
        interpolate(
          f,
          [0, fps * 1.5, durationInFrames - fps * 2.5, durationInFrames],
          [0, 0.55, 0.55, 0],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
        )
      }
    />
  );
};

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

export const QuickTour: React.FC<QuickTourProps> = ({ chapters, openLine }) => (
  <>
    <Music />
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={seconds(TIMING.openSeconds)}>
        <TitleCard variant="open" line={openLine} />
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
      <TransitionSeries.Sequence
        durationInFrames={seconds(TIMING.closeSeconds)}
      >
        <TitleCard variant="close" />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  </>
);
