import {
  Composition,
  staticFile,
  type CalculateMetadataFunction,
} from "remotion";
import { CHAPTERS, TIMING, type ChapterData, type TourEvent } from "./chapters";
import { QuickTour, tourFrames, type QuickTourProps } from "./QuickTour";
import "./theme";

type Recording = { name: string; duration: number; events: TourEvent[] };

/** Reads each chapter's touch log and fits it into the timing budget. A
 * chapter with no recording yet becomes a short placeholder. */
async function loadChapter(
  chapter: (typeof CHAPTERS)[number],
): Promise<ChapterData> {
  const res = await fetch(staticFile(`recordings/${chapter.recording}.json`));
  if (!res.ok) {
    return {
      ...chapter,
      start: 0,
      length: TIMING.placeholderSeconds,
      playbackRate: 1,
      events: [],
      recorded: false,
    };
  }
  const rec = (await res.json()) as Recording;
  const start = rec.events.find((e) => e.kind === "begin")?.t ?? 0;
  const end = rec.events.find((e) => e.kind === "end")?.t ?? rec.duration;
  const natural = end - start;
  const playbackRate = Math.min(
    TIMING.maxPlaybackRate,
    Math.max(1, natural / TIMING.maxChapterSeconds),
  );
  const length = Math.min(natural, TIMING.maxChapterSeconds * playbackRate);
  return {
    ...chapter,
    start,
    length,
    playbackRate,
    events: rec.events.filter((e) => e.t >= start && e.t <= start + length),
    recorded: true,
  };
}

const calculateMetadata: CalculateMetadataFunction<
  QuickTourProps
> = async () => {
  const chapters = await Promise.all(CHAPTERS.map(loadChapter));
  return { durationInFrames: tourFrames(chapters), props: { chapters } };
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="QuickTour"
    component={QuickTour}
    width={1080}
    height={1920}
    fps={TIMING.fps}
    durationInFrames={TIMING.fps * 10}
    defaultProps={{ chapters: [] }}
    calculateMetadata={calculateMetadata}
  />
);
