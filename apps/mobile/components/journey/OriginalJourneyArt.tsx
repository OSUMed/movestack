import Svg, { Circle, G, Path } from 'react-native-svg';
import type { QuietPalette } from '@/theme/quietJoy';

const scenes = {
  'warm-forest': [
    'M0 91Q44 35 88 66T170 68Q219 39 263 68T320 49V150H0Z',
    'M0 109L11 82H4L14 61H9L21 36L33 61H28L39 82H32L45 109ZM39 110L54 79H48L62 52L76 79H69L85 110ZM249 132L272 85H261L280 48H274L292 14L309 48H303L321 85H313L335 132Z',
    'M0 143Q24 112 50 123Q80 138 115 138T187 137Q242 125 271 133T320 112V150H0Z',
  ],
  'autumn-cafe': [
    'M0 93Q29 64 70 76Q117 90 156 68T233 65T320 82V150H0Z',
    'M0 11Q38 36 85 29Q122 18 156 31Q118 25 90 36Q45 47 0 23ZM31 27Q31 17 42 9Q48 21 31 27ZM55 34Q68 43 47 51Q42 39 55 34ZM94 30Q94 16 111 13Q109 25 94 30ZM124 28Q143 28 144 43Q128 44 124 28Z',
    'M0 129Q27 113 67 119T142 124Q187 100 224 115T320 104V150H0Z M215 132Q237 115 266 123Q249 139 215 132Z',
  ],
  'coastal-night': [
    'M0 64Q98 46 160 63T320 48V150H0Z',
    'M0 79Q42 55 85 81T167 88Q213 68 254 87T320 78V97Q292 111 252 99T163 100Q116 122 75 100T0 100Z',
    'M0 150V113L18 105L39 108L52 122L78 126L98 145Q167 123 212 130Q266 141 320 110V150Z M237 139L260 115L277 117L291 92L320 82V150Z',
  ],
  'golden-grove': [
    'M0 97Q54 41 117 76Q148 96 187 77T262 57Q284 57 320 72V150H0Z',
    'M15 125V95Q-8 88 4 72Q-2 57 16 53Q25 38 42 54Q62 48 66 67Q77 88 47 94L35 125ZM112 135V109Q94 103 102 90Q104 77 118 80Q131 69 143 79Q157 77 162 92Q170 107 132 112V135ZM261 123V85Q238 85 237 66Q238 48 258 47Q270 35 286 47Q310 43 316 63Q322 84 284 87V123Z',
    'M0 150V138Q44 113 90 126Q129 139 184 127T253 122Q287 124 320 104V150Z',
  ],
  'mint-lilac': [
    'M13 42Q15 28 34 31Q39 16 55 20Q68 14 81 27Q101 27 100 41Z M172 32Q173 19 187 22Q195 5 213 17Q232 11 243 26Q261 23 267 35Z',
    'M0 111Q31 75 68 92T137 98Q184 68 226 82Q265 96 320 74V150H0Z',
    'M0 150V137Q42 120 76 132T141 136Q189 122 228 132T320 113V150Z M37 144Q43 122 41 112Q28 99 35 91Q48 92 47 112Q53 99 63 103Q63 115 48 120L45 144Z M261 145Q270 114 265 99Q252 94 254 82Q268 82 271 99Q281 82 293 85Q292 100 276 104L271 145Z',
  ],
  starlight: [
    'M9 78C60 -5 201 -18 276 37C190 -8 65 12 9 78Z M142 61C186 17 254 14 291 48C246 21 189 28 142 61Z',
    'M0 121L43 83L60 101L92 60L134 98L160 89L195 122L227 100L247 115L288 69L320 94V150H0Z',
    'M0 150V134L45 119L66 128L111 109L142 122L175 119L227 139L273 112L320 105V150Z',
  ],
} as const;

type SceneId = keyof typeof scenes;

export function OriginalJourneyLandscape({
  themeId,
  q,
  dark,
}: {
  themeId: string;
  q: QuietPalette;
  dark: boolean;
}) {
  const scene = Object.hasOwn(scenes, themeId)
    ? scenes[themeId as SceneId]
    : undefined;
  if (!scene) return null;

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 320 150"
      pointerEvents="none"
      accessible={false}
    >
      <G>
        {scene.map((path, index) => (
          <Path
            key={path}
            d={path}
            fill={[q.motif, q.accent, q.text][index]}
            opacity={(dark ? [0.41, 0.45, 0.42] : [0.45, 0.68, 0.52])[index]}
          />
        ))}
        {themeId === 'starlight' && (
          <G fill={q.motif}>
            <Circle cx={29} cy={24} r={2} />
            <Circle cx={99} cy={33} r={1.4} />
            <Circle cx={170} cy={13} r={1.7} />
            <Circle cx={206} cy={51} r={1.8} />
            <Circle cx={263} cy={22} r={2} />
            <Circle cx={314} cy={56} r={1.4} />
          </G>
        )}
      </G>
    </Svg>
  );
}
