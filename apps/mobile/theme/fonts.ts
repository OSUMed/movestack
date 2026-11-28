/** Bundled font files, loaded once at startup (see app/_layout.tsx). Kept
 * apart from quietJoy.ts so tests can import the tokens without the assets. */
export const FONT_FILES = {
  Lora_400Regular: require('../assets/fonts/Lora_400Regular.ttf'),
  Inter_400Regular: require('../assets/fonts/Inter_400Regular.ttf'),
  Inter_500Medium: require('../assets/fonts/Inter_500Medium.ttf'),
  Inter_600SemiBold: require('../assets/fonts/Inter_600SemiBold.ttf'),
};
