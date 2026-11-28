import Svg, { Circle, Path } from 'react-native-svg';
import tokens from '@/theme/quietJoy.tokens.json';

const silhouettes = {
  'ink-paper': [
    'M0 86L30 63 51 73 83 39 112 62 140 43 180 77V120H0Z',
    'M0 99Q32 61 64 91T118 87T180 80V120H0Z',
    'M0 112Q40 86 70 106T130 101T180 92V120H0Z',
  ],
  kyoto: [
    'M0 96Q24 60 56 80T114 79T180 69V120H0Z',
    'M8 120L16 21H19L16 120ZM26 120L30 40H33L34 120ZM17 55Q0 44 4 39Q16 40 17 55ZM31 70Q47 49 51 55Q46 67 31 70Z',
    'M0 120Q27 94 54 107Q71 90 89 102Q112 90 129 101Q154 93 180 106V120Z',
  ],
  alpine: [
    'M0 93L40 61 57 76 96 22 126 62 145 45 180 79V120H0Z',
    'M63 66L96 22 126 62 104 48 96 53 90 45Z',
    'M0 119L15 87 30 119 44 93 55 121 61 104 72 120 180 102V120Z',
  ],
  rosewood: [
    'M0 93Q43 78 74 92T126 85T180 88V120H0Z',
    'M13 120Q30 59 57 42Q47 63 36 73Q51 60 63 66Q52 80 31 83L19 120ZM144 120Q133 66 113 50Q131 53 139 76Q145 58 156 56Q157 75 143 88L151 120Z',
    'M0 115Q52 91 88 110Q121 98 180 106V120H0Z',
  ],
} satisfies Record<keyof typeof tokens.editions, string[]>;

export function ThemeLandscape({
  themeId,
  dark,
}: {
  themeId: string;
  dark: boolean;
}) {
  const id = themeId as keyof typeof tokens.editions;
  const colors = tokens.editions[id]?.[dark ? 'dark' : 'light'].palette;
  if (!colors) return null;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 180 120"
      preserveAspectRatio="xMidYMax slice"
      accessible={false}
      pointerEvents="none"
    >
      <Path d="M0 0H180V120H0Z" fill={colors.background} />
      <Circle
        cx="122"
        cy="38"
        r="15"
        fill={colors.expressiveAccent}
        opacity={0.78}
      />
      {silhouettes[id].map((path, i) => (
        <Path
          key={path}
          d={path}
          fill={i === 1 ? colors.accent : colors.text}
          opacity={[0.28, 0.52, 0.62][i]}
        />
      ))}
    </Svg>
  );
}
