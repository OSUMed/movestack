import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import type { QuietPalette } from '@/theme/quietJoy';

/** A four-point star: the sparkle used for glints, the Starlight destination
 * and the arrival burst. Drawn in a 32 x 32 box. */
export const STAR_PATH =
  'M16 2 Q18 14 30 16 Q18 18 16 30 Q14 18 2 16 Q14 14 16 2 Z';

export function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d={STAR_PATH} fill={color} />
    </Svg>
  );
}

/** Which destination each theme's journey ends at. */
export type DestinationKind =
  'blossom' | 'tree' | 'sun' | 'crystal' | 'pearl' | 'star';

const KIND_BY_THEME: Record<string, DestinationKind> = {
  'warm-forest': 'blossom',
  'autumn-cafe': 'tree',
  'golden-grove': 'sun',
  'mint-lilac': 'crystal',
  'coastal-night': 'pearl',
  starlight: 'star',
};

export const destinationFor = (themeId: string): DestinationKind =>
  KIND_BY_THEME[themeId] ?? 'star';

/**
 * The small handcrafted artwork at the end of the trail. Six drawings in one
 * visual language: a few flat shapes, two tones from the theme's own
 * palette, no outlines, about the same weight. All in a 32 x 32 box.
 */
export function Destination({
  kind,
  size,
  q,
}: {
  kind: DestinationKind;
  size: number;
  q: QuietPalette;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {kind === 'blossom' && (
        <G transform="translate(16 16)">
          {[0, 72, 144, 216, 288].map((a) => (
            <Ellipse
              key={a}
              cx={0}
              cy={-8}
              rx={5.2}
              ry={8}
              fill={q.motif}
              opacity={a % 144 === 0 ? 1 : 0.8}
              transform={`rotate(${a})`}
            />
          ))}
          <Circle r={4.2} fill={q.strongAccent} opacity={0.9} />
        </G>
      )}
      {kind === 'tree' && (
        <>
          <Rect
            x={14}
            y={19}
            width={4}
            height={10}
            rx={1.5}
            fill={q.strongAccent}
          />
          <Circle cx={16} cy={13} r={9} fill={q.motif} />
          <Circle cx={10.5} cy={17} r={5.5} fill={q.motif} opacity={0.85} />
          <Circle cx={21.5} cy={17} r={5.5} fill={q.motif} opacity={0.85} />
        </>
      )}
      {kind === 'sun' && (
        <G transform="translate(16 16)">
          {Array.from({ length: 8 }, (_, i) => (
            <Path
              key={i}
              d="M0 -9 Q3 -13.5 0 -15 Q-3 -13.5 0 -9 Z"
              fill={q.motif}
              opacity={i % 2 === 0 ? 1 : 0.75}
              transform={`rotate(${i * 45})`}
            />
          ))}
          <Circle r={6.5} fill={q.motif} opacity={0.9} />
        </G>
      )}
      {kind === 'crystal' && (
        <>
          <Polygon points="16,2 26,12 16,30 6,12" fill={q.motif} />
          <Polygon points="16,2 26,12 16,14" fill={q.accent} opacity={0.7} />
          <Polygon points="6,12 16,14 16,30" fill={q.accent} opacity={0.45} />
        </>
      )}
      {kind === 'pearl' && (
        <>
          <Circle cx={16} cy={16} r={11} fill={q.motif} opacity={0.9} />
          <Circle
            cx={12.5}
            cy={12.5}
            r={3.4}
            fill={q.elevated}
            opacity={0.75}
          />
        </>
      )}
      {kind === 'star' && (
        <>
          <Path d={STAR_PATH} fill={q.motif} />
          <Circle cx={16} cy={16} r={2.2} fill={q.elevated} opacity={0.8} />
        </>
      )}
    </Svg>
  );
}
