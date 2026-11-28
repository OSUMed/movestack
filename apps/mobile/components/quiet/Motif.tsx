import { useThemeStore } from '@/stores/themeStore';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Mask, Path, Rect } from 'react-native-svg';
import { component } from '@/theme/quietJoy';

const RAY = 'M0 -15 Q8 -32 0 -42 Q-8 -32 0 -15 Z';
const RAYS = component.motif.rays;
const editionMotifs: Record<string, string> = {
  'ink-paper':
    'M12 57Q30 20 55 20Q74 21 74 40Q73 63 46 69Q26 73 14 62 M21 73Q51 85 76 58',
  kyoto:
    'M35 74L44 15M47 74L52 24M40 53Q19 54 15 35Q36 34 40 53M49 48Q56 27 74 29Q69 46 49 48',
  alpine: 'M9 63L30 38L40 49L54 25L76 63M44 43L54 35L63 43M15 69H69',
  rosewood:
    'M40 74Q48 52 44 35M44 56Q25 56 22 44Q37 43 44 56M45 49Q52 35 65 38Q61 49 45 49M44 35Q29 27 35 17Q42 12 47 21Q56 13 61 23Q62 33 44 35',
};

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
  const themeId = useThemeStore((s) => s.themeId);
  const editionMotif = editionMotifs[themeId];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 84 84">
        {kind === 'sun' && editionMotif ? (
          <Path
            d={editionMotif}
            stroke={color}
            strokeWidth={3.5}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : kind === 'sun' ? (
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
