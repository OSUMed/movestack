import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

/** Autumn Café, the theme the tour is recorded in (Quiet Joy tokens in
 * apps/web/src/themes/definitions/autumn-cafe.json). */
export const AUTUMN = {
  base: "#fff2e6",
  baseDeep: "#f7e4d2",
  structure: "#6b4030",
  primary: "#d78c69",
  achievement: "#eac08c",
  warm: "#a4a17b",
  ink: "#3d2a22",
  muted: "#8a6a5a",
  bezel: "#2b1d17",
};

/** The app's own fonts: Lora for headings, Inter for text. */
export const FONTS = { serif: "Lora", sans: "Inter" };

// loadFont holds the render (delayRender) until each file has loaded.
for (const font of [
  {
    family: "Lora",
    url: staticFile("fonts/Lora_400Regular.ttf"),
    weight: "400",
  },
  {
    family: "Inter",
    url: staticFile("fonts/Inter_400Regular.ttf"),
    weight: "400",
  },
  {
    family: "Inter",
    url: staticFile("fonts/Inter_500Medium.ttf"),
    weight: "500",
  },
  {
    family: "Inter",
    url: staticFile("fonts/Inter_600SemiBold.ttf"),
    weight: "600",
  },
]) {
  loadFont(font);
}
