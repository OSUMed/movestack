import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Background } from "./Chapter";
import { AUTUMN, FONTS } from "./theme";

const CARDS = {
  open: { title: "MoveKeep", line: "A quick tour" },
  close: {
    title: "MoveKeep",
    line: "Watch again in Settings",
  },
};

/** The opening and closing cards: a word or two, settling into place. */
export const TitleCard: React.FC<{
  variant: keyof typeof CARDS;
  line?: string;
}> = ({ variant, line: lineOverride }) => {
  const frame = useCurrentFrame();
  const { title } = CARDS[variant];
  const line = lineOverride ?? CARDS[variant].line;
  const rise = (delay: number) =>
    interpolate(frame, [delay, delay + 18], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
  const a = rise(4);
  const b = rise(14);

  return (
    <AbsoluteFill>
      <Background />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "0 80px",
        }}
      >
        <div
          style={{
            fontFamily: FONTS.serif,
            fontSize: variant === "open" ? 140 : 96,
            lineHeight: 1.15,
            whiteSpace: "pre-line",
            color: AUTUMN.structure,
            opacity: a,
            transform: `translateY(${(1 - a) * 20}px)`,
          }}
        >
          {title}
        </div>
        <div
          style={{
            width: 120,
            height: 6,
            borderRadius: 3,
            background: AUTUMN.achievement,
            margin: "36px 0",
            opacity: b,
            transform: `scaleX(${b})`,
          }}
        />
        <div
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 500,
            fontSize: 52,
            color: AUTUMN.ink,
            opacity: b,
            transform: `translateY(${(1 - b) * 14}px)`,
          }}
        >
          {line}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
