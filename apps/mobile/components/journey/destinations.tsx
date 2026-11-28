import Svg, { Circle, Path } from 'react-native-svg';
import { Motif } from '@/components/quiet/Motif';
import type { QuietPalette } from '@/theme/quietJoy';

/** A four-point star: the sparkle used for glints and the arrival burst.
 * Drawn in a 32 x 32 box. */
export const STAR_PATH =
  'M16 2 Q18 14 30 16 Q18 18 16 30 Q14 18 2 16 Q14 14 16 2 Z';

export function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Path d={STAR_PATH} fill={color} />
    </Svg>
  );
}

const ornaments = {
  'warm-forest': 'M16 2L23 12H20L26 21H21L28 26H18V30H14V26H4L11 21H6L12 12H9Z',
  'autumn-cafe':
    'M5 25Q3 15 13 10L25 4Q30 16 22 23Q15 30 9 26L5 30L3 28L19 13Z',
  'coastal-night':
    'M10 29L13 13H19L22 29Z M11 11V7H21V11Z M9 6L16 2L23 6Z M2 8H8V10H2Z M24 8H30V10H24Z',
  'golden-grove':
    'M14 29V21Q6 22 4 16Q1 10 7 8Q6 2 13 3Q18 0 22 5Q29 4 29 11Q34 18 26 21Q22 23 18 21V29Z',
  'mint-lilac':
    'M16 2L21 10L28 7L27 16L30 22L21 23L16 30L11 23L2 22L5 16L4 7L11 10Z M16 8L11 16L16 24L21 16Z',
  starlight: STAR_PATH,
} as const;

/** Keeps the original artwork slot, anchor, and arrival animation. */
export function Destination({
  size,
  q,
  themeId,
}: {
  size: number;
  q: QuietPalette;
  themeId: string;
}) {
  if (!Object.hasOwn(ornaments, themeId))
    return <Motif kind="sun" color={q.motif} size={size} />;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      accessible={false}
      pointerEvents="none"
    >
      <Circle cx={16} cy={16} r={16} fill={q.background} opacity={0.85} />
      <Path
        d={ornaments[themeId as keyof typeof ornaments]}
        fill={q.motif}
        fillRule="evenodd"
      />
      {themeId === 'golden-grove' && (
        <>
          <Circle cx={11} cy={12} r={2} fill={q.background} />
          <Circle cx={22} cy={11} r={2} fill={q.background} />
        </>
      )}
    </Svg>
  );
}
