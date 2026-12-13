import { useContext } from "react";
import { DoubleSide, FrontSide } from "three";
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
      metalness={metalness}
      roughness={roughness}
      emissive={emissive}
      emissiveIntensity={emissiveIntensity}
      transparent={see}
      opacity={see ? 0.12 : 1}
      depthWrite={!see}
      side={doubleSide || see ? DoubleSide : FrontSide}
    />
  );
}
