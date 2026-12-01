import { Video } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SCREEN, TIMING, type ChapterData } from "./chapters";
import { Overlay } from "./Overlay";
import { AUTUMN, FONTS } from "./theme";

/** The phone screen on the 1080 x 1920 canvas. */
const SCREEN_HEIGHT = 1380;
const PX = SCREEN_HEIGHT / SCREEN.height; // canvas px per simulator point
const SCREEN_WIDTH = SCREEN.width * PX;
const SCREEN_TOP = 420;
const SCREEN_RADIUS = 55 * PX; // the device's display corner, in points
const BEZEL = 14;

const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

export const Background: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(120% 70% at 50% 0%, ${AUTUMN.base} 0%, ${AUTUMN.baseDeep} 100%)`,
    }}
  />
);

/** One chapter: a short header, then the real recording in a quiet frame. */
export const Chapter: React.FC<{ chapter: ChapterData; index: number }> = ({
  chapter,
  index,
}) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [4, 20], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });

  return (
    <AbsoluteFill>
      <Background />
      <div
        style={{
          position: "absolute",
          top: 100,
          left: 80,
          right: 80,
          textAlign: "center",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 16}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 600,
            fontSize: 44,
            letterSpacing: 2,
            color: AUTUMN.primary,
          }}
        >
          {index + 1} of {chapter.total}
        </div>
        <div
          style={{
            fontFamily: FONTS.serif,
            fontSize: 92,
            lineHeight: 1.15,
            color: AUTUMN.structure,
            marginTop: 8,
          }}
        >
          {chapter.title}
        </div>
        <div
          style={{
            fontFamily: FONTS.sans,
            fontSize: 46,
            lineHeight: 1.3,
            color: AUTUMN.ink,
            marginTop: 10,
          }}
        >
          <Caption chapter={chapter} />
        </div>
      </div>
      <Phone>
        {chapter.recorded ? (
          <Screen chapter={chapter} />
        ) : (
          <Placeholder title={chapter.title} />
        )}
      </Phone>
    </AbsoluteFill>
  );
};

/** The caption in effect now: the chapter's own, or the latest "caption"
 * event's, cross-fading over a third of a second when it changes. */
const Caption: React.FC<{ chapter: ChapterData }> = ({ chapter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const now = chapter.start + (frame / fps) * chapter.playbackRate;
  let text: string = chapter.caption;
  let since = -Infinity;
  for (const e of chapter.events)
    if (e.kind === "caption" && e.label && e.t <= now) {
      text = e.label;
      since = e.t;
    }
  const age = ((now - since) / chapter.playbackRate) * fps;
  const shown = Number.isFinite(since)
    ? interpolate(age, [0, fps / 3], [0, 1], clamp)
    : 1;
  return <span style={{ opacity: shown }}>{text}</span>;
};

const Phone: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      position: "absolute",
      top: SCREEN_TOP - BEZEL,
      left: (1080 - SCREEN_WIDTH) / 2 - BEZEL,
      padding: BEZEL,
      borderRadius: SCREEN_RADIUS + BEZEL,
      background: AUTUMN.bezel,
      boxShadow: `0 40px 80px ${AUTUMN.structure}33, 0 8px 24px ${AUTUMN.structure}26`,
    }}
  >
    <div
      style={{
        position: "relative",
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        borderRadius: SCREEN_RADIUS,
        overflow: "hidden",
        background: AUTUMN.base,
      }}
    >
      {children}
    </div>
  </div>
);

/** The recording, its touch indicators, and any gentle zoom. */
const Screen: React.FC<{ chapter: ChapterData }> = ({ chapter }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { start, playbackRate, events } = chapter;
  const zoom = zoomAt(frame, fps, chapter);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        transform: `scale(${zoom.scale})`,
        transformOrigin: `${zoom.x * PX}px ${zoom.y * PX}px`,
      }}
    >
      <Video
        src={staticFile(`recordings/${chapter.recording}.mp4`)}
        trimBefore={Math.round(start * fps)}
        playbackRate={playbackRate}
        muted
        style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT }}
      />
      <Overlay
        events={events}
        start={start}
        playbackRate={playbackRate}
        px={PX}
      />
    </div>
  );
};

/** Zoom marks ease in over 0.6 s, hold, and ease back out. */
function zoomAt(frame: number, fps: number, chapter: ChapterData) {
  let current = { scale: 1, x: SCREEN.width / 2, y: SCREEN.height / 2 };
  for (const e of chapter.events) {
    if (e.kind !== "zoom" || e.x === undefined || e.y === undefined) continue;
    const from = ((e.t - chapter.start) / chapter.playbackRate) * fps;
    const length = ((e.d ?? 2) / chapter.playbackRate) * fps;
    const ramp = Math.min(0.6 * fps, length / 3);
    const amount = interpolate(
      frame - from,
      [0, ramp, length - ramp, length],
      [0, 1, 1, 0],
      { ...clamp, easing: Easing.inOut(Easing.cubic) },
    );
    if (amount > 0) {
      current = {
        scale: 1 + (Math.min(TIMING.maxZoom, e.scale ?? 1.12) - 1) * amount,
        x: e.x,
        y: e.y,
      };
    }
  }
  return current;
}

const Placeholder: React.FC<{ title: string }> = ({ title }) => (
  <AbsoluteFill
    style={{
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      padding: 60,
      fontFamily: FONTS.sans,
      fontSize: 44,
      color: AUTUMN.muted,
    }}
  >
    {title}: not recorded yet (npm run tour:record)
  </AbsoluteFill>
);
