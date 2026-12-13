import { useMemo, type ReactNode } from "react";
import { Shape, TubeGeometry, type ExtrudeGeometryOptions } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { PartStateContext, useViewer } from "./partContext";
import { highlightFor, type ModelSlot } from "./slots";
import { between, HelixCurve, smoothCurve } from "./geometry";
import type { Vec3 } from "./dimensions";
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
  return (
    <PartStateContext.Provider value={state}>
      <group
        name={slot}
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

interface RodProps {
  from: Vec3;
  to: Vec3;
  radius: number;
  color: string;
  metalness?: number;
  roughness?: number;
  sides?: number;
  shell?: boolean;
}

/** Cylinder between two points. */
export function Rod({
  from,
  to,
  radius,
  color,
  metalness,
  roughness,
  sides = 20,
  shell,
}: RodProps) {
  const { position, quaternion, length } = useMemo(() => between(from, to), [from, to]);
  return (
    <mesh position={position} quaternion={quaternion} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, length, sides]} />
      <Mat
        color={color}
        {...(metalness !== undefined ? { metalness } : {})}
        {...(roughness !== undefined ? { roughness } : {})}
        {...(shell ? { shell } : {})}
      />
    </mesh>
  );
}

/** Coil spring between two points. */
export function Spring({
  from,
  to,
  radius,
  wire,
  turns,
  color,
}: {
  from: Vec3;
  to: Vec3;
  radius: number;
  wire: number;
  turns: number;
  color: string;
}) {
  const { position, quaternion, length } = useMemo(() => between(from, to), [from, to]);
  const geometry = useMemo(
    () => new TubeGeometry(new HelixCurve(radius, length, turns), turns * 24, wire, 8, false),
    [radius, length, turns, wire],
  );
  return (
    <mesh position={position} quaternion={quaternion} geometry={geometry} castShadow>
      <Mat color={color} metalness={0.3} roughness={0.4} />
    </mesh>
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

/** Side profile (x/y polygon) extruded symmetrically across z. */
export function Profile({
  points,
  depth,
  z = 0,
  color,
  bevel = 0.006,
  shell,
  metalness,
}: {
  points: readonly [number, number][];
  depth: number;
  z?: number;
  color: string;
  bevel?: number;
  shell?: boolean;
  metalness?: number;
}) {
  const [shape, options] = useMemo(() => {
    const s = new Shape();
    points.forEach(([x, y], i) => {
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
    s.closePath();
    const o: ExtrudeGeometryOptions = {
      depth: depth - 2 * bevel,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    };
    return [s, o] as const;
  }, [points, depth, bevel]);
  return (
    <mesh position={[0, 0, z - depth / 2 + bevel]} castShadow receiveShadow>
      <extrudeGeometry args={[shape, options]} />
      <Mat
        color={color}
        {...(shell ? { shell } : {})}
        {...(metalness !== undefined ? { metalness } : {})}
      />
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
