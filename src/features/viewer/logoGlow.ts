import { Color } from "three";
import type { Vec3 } from "./stlSegments";

/** Colour of the logo light (purple, like the LED logo on Julian's scooter). */
export const LOGO_GLOW_HEX = "#a43cff";

/**
 * Logo light uniforms shared by every photo material: `on.value` 0 = off, 1 = on.
 * Changing `.value` updates the picture without recompiling shaders.
 */
export const LOGO_GLOW = {
  on: { value: 0 },
  color: { value: new Color(LOGO_GLOW_HEX) },
};

/**
 * Where the logo sits on the bundled model's deck sides (from the side photo:
 * logo pixels 424–586 × 805–826 mapped onto the model), for the purple light glow.
 */
export const STL_LOGO_SPOTS: readonly Vec3[] = [
  [0.02, 0.21, 0.16],
  [0.02, 0.21, -0.16],
];
