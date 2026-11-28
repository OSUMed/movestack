import { View } from 'react-native';
import Svg, { Circle, Defs, G, Mask, Path, Rect } from 'react-native-svg';
import { component } from '@/theme/quietJoy';

const RAY = 'M0 -15 Q8 -32 0 -42 Q-8 -32 0 -15 Z';
const RAYS = component.motif.rays;

export type MotifKind = 'sun' | 'crescent';

/**
 * The greeting's ornament (design doc, "Motif geometry"): a sun of twelve
 * rays around a disc for the day, a crescent for the evening. Alternate rays
 * sit at 72% and the disc at 80%. Purely decorative: hidden from screen
 * readers and never takes a touch.
 */
export function Motif({
  kind,
  color,
  size = component.motif.size,
}: {
  kind: MotifKind;
  color: string;
  size?: number;
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 84 84">
        {kind === 'sun' ? (
          <G transform="translate(42 42)">
            {Array.from({ length: RAYS }, (_, i) => (
              <Path
                key={i}
                d={RAY}
                fill={color}
                opacity={i % 2 === 0 ? 1 : 0.72}
                transform={`rotate(${(360 / RAYS) * i})`}
              />
            ))}
            <Circle r={13} fill={color} opacity={0.8} />
          </G>
        ) : (
          <>
            <Defs>
              {/* The doc gives the crescent's outer circle (r 28) and the
                  cutout's offset (10, -8); the cutout radius is ours. */}
              <Mask id="crescent">
                <Rect width="84" height="84" fill="white" />
                <Circle cx={52} cy={34} r={24} fill="black" />
              </Mask>
            </Defs>
            <Circle
              cx={42}
              cy={42}
              r={28}
              fill={color}
              opacity={0.9}
              mask="url(#crescent)"
            />
          </>
        )}
      </Svg>
    </View>
  );
}
