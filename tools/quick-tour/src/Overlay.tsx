import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TIMING, type TourEvent } from "./chapters";
import { AUTUMN } from "./theme";

type Timing = {
  /** Seconds into the recording where the chapter starts. */
  start: number;
  playbackRate: number;
  /** Canvas pixels per simulator point. */
  px: number;
};

const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/** Touch indicators and highlights, drawn over the recording from its log. */
export const Overlay: React.FC<Timing & { events: TourEvent[] }> = ({
  events,
  start,
  playbackRate,
  px,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameOf = (t: number) => ((t - start) / playbackRate) * fps;
  const framesFor = (seconds: number) => (seconds / playbackRate) * fps;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {events.map((e, i) => {
        if (e.x === undefined || e.y === undefined) return null;
        if (e.kind === "tap") {
          const f = frame - frameOf(e.t + TIMING.touchLatency);
          return <Tap key={i} f={f} x={e.x * px} y={e.y * px} />;
        }
        if (e.kind === "swipe" && e.toX !== undefined && e.toY !== undefined) {
          const f = frame - frameOf(e.t + TIMING.touchLatency);
          return (
            <Swipe
              key={i}
              f={f}
              length={framesFor(e.d ?? 0.5)}
              from={[e.x * px, e.y * px]}
              to={[e.toX * px, e.toY * px]}
            />
          );
        }
        if (e.kind === "highlight" && e.width && e.height) {
          const f = frame - frameOf(e.t);
          return (
            <Highlight
              key={i}
              f={f}
              length={framesFor(e.d ?? 1.5)}
              x={e.x * px}
              y={e.y * px}
              width={e.width * px}
              height={e.height * px}
            />
          );
        }
        return null;
      })}
    </AbsoluteFill>
  );
};

const DOT = 26;

/** A fingertip that lands, with one soft ripple. */
const Tap: React.FC<{ f: number; x: number; y: number }> = ({ f, x, y }) => {
  if (f < -6 || f > 20) return null;
  const dot = interpolate(f, [-6, 0, 8, 16], [0, 0.85, 0.85, 0], clamp);
  const press = interpolate(f, [-6, 0, 4], [1.15, 0.9, 1], clamp);
  const ripple = interpolate(f, [0, 18], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  return (
    <>
      <Circle
        x={x}
        y={y}
        r={DOT + ripple * 44}
        style={{
          border: `3px solid ${AUTUMN.primary}`,
          opacity: (1 - ripple) * 0.7,
        }}
      />
      <Finger x={x} y={y} scale={press} opacity={dot} />
    </>
  );
};

/** A fingertip that travels the swipe, leaving a faint trail. */
const Swipe: React.FC<{
  f: number;
  length: number;
  from: [number, number];
  to: [number, number];
}> = ({ f, length, from, to }) => {
  if (f < -6 || f > length + 12) return null;
  const p = interpolate(f, [0, length], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.quad),
  });
  const opacity = interpolate(
    f,
    [-6, 0, length, length + 12],
    [0, 0.85, 0.85, 0],
    clamp,
  );
  const x = from[0] + (to[0] - from[0]) * p;
  const y = from[1] + (to[1] - from[1]) * p;
  return (
    <>
      <svg
        style={{ position: "absolute", inset: 0, overflow: "visible" }}
        width="100%"
        height="100%"
      >
        <line
          x1={from[0]}
          y1={from[1]}
          x2={x}
          y2={y}
          stroke={AUTUMN.primary}
          strokeOpacity={0.3 * opacity}
          strokeWidth={DOT * 1.4}
          strokeLinecap="round"
        />
      </svg>
      <Finger x={x} y={y} scale={1} opacity={opacity} />
    </>
  );
};

/** A quiet outline that draws the eye to one part of the screen. */
const Highlight: React.FC<{
  f: number;
  length: number;
  x: number;
  y: number;
  width: number;
  height: number;
}> = ({ f, length, x, y, width, height }) => {
  if (f < 0 || f > length) return null;
  const fade = Math.min(10, length / 3);
  const opacity = interpolate(
    f,
    [0, fade, length - fade, length],
    [0, 1, 1, 0],
    clamp,
  );
  const grow = interpolate(f, [0, fade], [1.04, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const pad = 10;
  return (
    <div
      style={{
        position: "absolute",
        left: x - pad,
        top: y - pad,
        width: width + pad * 2,
        height: height + pad * 2,
        borderRadius: 28,
        border: `4px solid ${AUTUMN.primary}`,
        boxShadow: `0 0 0 10px ${AUTUMN.achievement}55`,
        opacity,
        transform: `scale(${grow})`,
      }}
    />
  );
};

const Finger: React.FC<{
  x: number;
  y: number;
  scale: number;
  opacity: number;
}> = ({ x, y, scale, opacity }) => (
  <Circle
    x={x}
    y={y}
    r={DOT}
    style={{
      background: "rgba(255, 255, 255, 0.75)",
      border: `3px solid ${AUTUMN.primary}`,
      boxShadow: `0 4px 14px ${AUTUMN.structure}40`,
      opacity,
      transform: `scale(${scale})`,
    }}
  />
);

const Circle: React.FC<{
  x: number;
  y: number;
  r: number;
  style: React.CSSProperties;
}> = ({ x, y, r, style }) => (
  <div
    style={{
      position: "absolute",
      left: x - r,
      top: y - r,
      width: r * 2,
      height: r * 2,
      borderRadius: "50%",
      ...style,
    }}
  />
);
