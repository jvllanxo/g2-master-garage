import { useContext } from "react";
import { DoubleSide, FrontSide, type Material, type Texture } from "three";
import { LOGO_GLOW } from "./logoGlow";
import { PartStateContext } from "./partContext";
import { COLORS } from "./colors";

export { COLORS };

const HIGHLIGHT_EMISSIVE = {
  selected: "#2aa7ff",
  changed: "#ff9a2e",
  none: "#000000",
} as const;

interface MatProps {
  color: string;
  metalness?: number;
  roughness?: number;
  /** Outer shell (deck housing, fenders): becomes see-through in X-ray mode. */
  shell?: boolean;
  /** Self-lit parts such as LEDs and the display. */
  glow?: number;
  doubleSide?: boolean;
  /**
   * Side photo projected onto the surface: the geometry needs `photoUv` and
   * `photoWeight` attributes (see StlScooter). Where the weight is 0 the plain
   * `color` shows.
   */
  photoMap?: Texture | undefined;
  /** Plain colour texture (e.g. a label drawn on a canvas); multiplied with `color`. */
  map?: Texture | undefined;
  /** Below 1 for clear parts such as the controller's acrylic cover. */
  opacity?: number;
}

/**
 * Standard material that reacts to the part it belongs to:
 * blue when selected, orange when changed vs. stock, brighter on hover.
 */
export function Mat({
  color,
  metalness = 0.15,
  roughness = 0.65,
  shell = false,
  glow = 0,
  doubleSide = false,
  photoMap,
  map,
  opacity = 1,
}: MatProps) {
  const { highlight, hovered, xray } = useContext(PartStateContext);
  const see = xray && shell;
  const emissive =
    highlight !== "none" ? HIGHLIGHT_EMISSIVE[highlight] : glow > 0 ? color : "#ffffff";
  const emissiveIntensity =
    highlight !== "none" ? (hovered ? 1.1 : 0.85) : glow > 0 ? glow : hovered ? 0.12 : 0;
  return (
    <meshStandardMaterial
      color={color}
      {...(photoMap ? photoProps(photoMap) : {})}
      metalness={metalness}
      roughness={roughness}
      emissive={emissive}
      emissiveIntensity={emissiveIntensity}
      {...(map ? { map } : {})}
      transparent={see || opacity < 1}
      opacity={see ? Math.min(0.12, opacity) : opacity}
      depthWrite={!see && opacity >= 1}
      side={doubleSide || see ? DoubleSide : FrontSide}
    />
  );
}

const PHOTO_VERTEX = /* glsl */ `
attribute vec4 photoUv;
attribute vec3 photoWeight;
varying vec4 vPhotoUv;
varying vec3 vPhotoWeight;
`;

/**
 * KuKirin logo on the deck side, in side-photo coordinates (u, v). Must match
 * LOGO_RECT in scripts/bake_photo_colors.py (pixels 424–586 × 805–826 of 1000).
 */
const LOGO_RECT = { u0: 0.424, u1: 0.586, v0: 0.174, v1: 0.195 };

const PHOTO_FRAGMENT = /* glsl */ `
uniform sampler2D photoMap;
uniform float logoGlow;
uniform vec3 logoColor;
varying vec4 vPhotoUv;
varying vec3 vPhotoWeight;
`;

/**
 * Blends the projected photos into the material colour. The atlas has three panels:
 * the sharp side photo (left side of the scooter), a blurred copy (right side, where
 * the photo would be mirrored; only its strongly coloured parts such as the orange
 * springs and reflectors are used) and the top photo of the deck.
 */
const PHOTO_BLEND = /* glsl */ `
#include <color_fragment>
{
  vec4 sharpPhoto = texture2D(photoMap, vec2(vPhotoUv.x / 3.0, vPhotoUv.y));
  vec4 softPhoto = texture2D(photoMap, vec2((vPhotoUv.x + 1.0) / 3.0, vPhotoUv.y));
  // Inside the logo the right side uses the sharp photo mirrored within the logo,
  // so "KuKirin" reads the right way round from that side too.
  float inLogo = step(${(LOGO_RECT.u0 - 0.004).toFixed(4)}, vPhotoUv.x) * step(vPhotoUv.x, ${(LOGO_RECT.u1 + 0.004).toFixed(4)})
    * step(${(LOGO_RECT.v0 - 0.003).toFixed(4)}, vPhotoUv.y) * step(vPhotoUv.y, ${(LOGO_RECT.v1 + 0.003).toFixed(4)});
  vec4 mirroredLogo = texture2D(photoMap, vec2((${(LOGO_RECT.u0 + LOGO_RECT.u1).toFixed(4)} - vPhotoUv.x) / 3.0, vPhotoUv.y));
  softPhoto = mix(softPhoto, mirroredLogo, inLogo);
  vec4 topPhoto = texture2D(photoMap, vec2((clamp(vPhotoUv.z, 0.002, 0.998) + 2.0) / 3.0, vPhotoUv.w));
  float softMax = max(softPhoto.r, max(softPhoto.g, softPhoto.b));
  float softSat = (softMax - min(softPhoto.r, min(softPhoto.g, softPhoto.b))) / max(softMax, 1e-4);
  float wl = vPhotoWeight.x * sharpPhoto.a;
  float wr = vPhotoWeight.y * softPhoto.a * max(smoothstep(0.35, 0.6, softSat), inLogo);
  float wt = vPhotoWeight.z * topPhoto.a;
  vec3 photoColor = (sharpPhoto.rgb * wl + softPhoto.rgb * wr + topPhoto.rgb * wt) / max(wl + wr + wt, 1e-4);
  float photoAmount = clamp(max(wl, max(wr, wt)), 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, photoColor, photoAmount);
  // Logo light: the light letters and arrows of the logo glow in logoColor.
  float letters = inLogo * photoAmount * smoothstep(0.32, 0.55, dot(photoColor, vec3(0.299, 0.587, 0.114)));
  diffuseColor.rgb = mix(diffuseColor.rgb, logoColor, letters * logoGlow * 0.6);
  totalEmissiveRadiance += logoColor * letters * logoGlow * 2.5;
}
`;

function photoProps(map: Texture) {
  return {
    onBeforeCompile: (shader: Parameters<Material["onBeforeCompile"]>[0]) => {
      shader.uniforms.photoMap = { value: map };
      shader.uniforms.logoGlow = LOGO_GLOW.on;
      shader.uniforms.logoColor = LOGO_GLOW.color;
      shader.vertexShader =
        PHOTO_VERTEX +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n  vPhotoUv = photoUv;\n  vPhotoWeight = photoWeight;",
        );
      shader.fragmentShader =
        PHOTO_FRAGMENT + shader.fragmentShader.replace("#include <color_fragment>", PHOTO_BLEND);
    },
    customProgramCacheKey: () => "g2-photo",
  };
}
