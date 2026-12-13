import { useMemo, type ReactNode } from "react";
import { TubeGeometry } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { PartStateContext, useViewer } from "./partContext";
import { highlightFor, MODEL_SLOTS, type ModelSlot } from "./slots";
import { smoothCurve } from "./geometry";
import type { Vec3 } from "./stlSegments";
import { Mat } from "./materials";

/**
 * One clickable component group. Every mesh inside belongs to `slot`, so a click
 * anywhere on it selects that slot in the parts tree.
 */
export function Part({ slot, children }: { slot: ModelSlot; children: ReactNode }) {
  const viewer = useViewer();
  const state = useMemo(
    () => ({
      highlight: highlightFor(slot, viewer.selectedSlotKey, viewer.changedSlotKeys),
      hovered: viewer.hoveredSlot === slot,
      xray: viewer.xray,
    }),
    [slot, viewer.selectedSlotKey, viewer.changedSlotKeys, viewer.hoveredSlot, viewer.xray],
  );
  const stop = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    e.stopPropagation();
  };
  // Parts inside the housing only show in X-ray or while selected, so nothing
  // drawn in code pokes through the STL surface.
  const visible = MODEL_SLOTS[slot] !== "internal" || state.xray || state.highlight === "selected";
  return (
    <PartStateContext.Provider value={state}>
      <group
        name={slot}
        visible={visible}
        onClick={(e) => {
          stop(e);
          viewer.onSelect(slot);
        }}
        onPointerOver={(e) => {
          stop(e);
          viewer.onHover(slot);
        }}
        onPointerOut={(e) => {
          stop(e);
          viewer.onHover(null);
        }}
      >
        {children}
      </group>
    </PartStateContext.Provider>
  );
}

/** Smooth cable through a list of points. */
export function Cable({
  points,
  radius,
  color = "#101010",
}: {
  points: readonly Vec3[];
  radius: number;
  color?: string;
}) {
  const geometry = useMemo(
    () => new TubeGeometry(smoothCurve(points), points.length * 12, radius, 8, false),
    [points, radius],
  );
  return (
    <mesh geometry={geometry} castShadow>
      <Mat color={color} roughness={0.8} />
    </mesh>
  );
}

/** Hex bolt head facing along ±z. */
export function Bolt({ at, size = 0.009, side = 1 }: { at: Vec3; size?: number; side?: 1 | -1 }) {
  return (
    <mesh
      position={[at[0], at[1], at[2] + (side * size) / 2]}
      rotation={[Math.PI / 2, 0, 0]}
      castShadow
    >
      <cylinderGeometry args={[size, size, size * 0.8, 6]} />
      <Mat color="#2b2d31" metalness={0.6} roughness={0.35} />
    </mesh>
  );
}
