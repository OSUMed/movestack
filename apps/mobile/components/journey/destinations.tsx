import Svg, { Path } from 'react-native-svg';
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

/**
 * The end of the trail: the same small sun that ends the greeting's day,
 * in the theme's own ornament color. One shape for every theme, so the
 * journey always reads as "toward a new day" and the six themes carry the
 * same visual weight; their personality is in the colors and the sparks.
 */
export function Destination({ size, q }: { size: number; q: QuietPalette }) {
  return <Motif kind="sun" color={q.motif} size={size} />;
}
