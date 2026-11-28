import Svg, { Circle, G, Path, Polygon } from 'react-native-svg';
import type { PieceShape } from './celebrationMath';

/** The shapes too detailed for a plain View, drawn as vector art. */
export type GlyphShape = Extract<
  PieceShape,
  'leaf' | 'maple' | 'snowflake' | 'blossom'
>;

export function isGlyph(shape: PieceShape): shape is GlyphShape {
  return (
    shape === 'leaf' ||
    shape === 'maple' ||
    shape === 'snowflake' ||
    shape === 'blossom'
  );
}

// A soft shadow-green line that reads as a vein or stem on any leaf color.
const VEIN = 'rgba(0,0,0,0.22)';

/** Autumn leaves, winter snowflakes, and spring blossoms. `accent` is the
 * contrasting centre of a blossom. */
export function Glyph({
  shape,
  w,
  h,
  color,
  accent,
}: {
  shape: GlyphShape;
  w: number;
  h: number;
  color: string;
  accent: string;
}) {
  return (
    <Svg width={w} height={h} viewBox="0 0 24 24">
      {shape === 'leaf' && (
        <>
          <Path d="M12 1 C19 6 20 15 12 23 C4 15 5 6 12 1 Z" fill={color} />
          <Path
            d="M12 5 L12 21"
            stroke={VEIN}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
        </>
      )}
      {shape === 'maple' && (
        <>
          <Polygon
            points="12,1 14.2,6.4 19.2,4.6 17.4,10.2 23,11.2 18.6,14.8 20.2,19.8 14.8,18 12.8,23 11.2,23 9.2,18 3.8,19.8 5.4,14.8 1,11.2 6.6,10.2 4.8,4.6 9.8,6.4"
            fill={color}
          />
          <Path
            d="M12 17 L12 23.5"
            stroke={VEIN}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </>
      )}
      {shape === 'snowflake' && (
        <G stroke={color} strokeWidth={1.9} strokeLinecap="round" fill="none">
          {[0, 60, 120].map((angle) => (
            <G key={angle} rotation={angle} origin="12, 12">
              <Path d="M12 2 V22 M12 6.5 l-3 -3 M12 6.5 l3 -3 M12 17.5 l-3 3 M12 17.5 l3 3" />
            </G>
          ))}
        </G>
      )}
      {shape === 'blossom' && (
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const angle = (i * 72 - 90) * (Math.PI / 180);
            return (
              <Circle
                key={i}
                cx={12 + 6.2 * Math.cos(angle)}
                cy={12 + 6.2 * Math.sin(angle)}
                r={4.6}
                fill={color}
              />
            );
          })}
          <Circle cx={12} cy={12} r={2.6} fill={accent} />
        </>
      )}
    </Svg>
  );
}
