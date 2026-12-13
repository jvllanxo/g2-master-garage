import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry } from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { OVERALL_LENGTH } from "./dimensions";
import { COLORS } from "./colors";
import { Mat } from "./materials";
import { Part } from "./primitives";
import type { ModelSlot } from "./slots";
import { fitStlToScooter, splitTrianglesBySlot } from "./stlSegments";

/** Julian's G2 Master STL, reduced to 200k triangles (see scripts/decimate_stl.py). */
export const STL_URL = "/models/g2-master.stl";

interface Look {
  color: string;
  metalness?: number;
  roughness?: number;
  shell?: boolean;
  glow?: number;
}

/** Colours per slot; the STL itself has none. */
const LOOKS: Partial<Record<ModelSlot, Look>> = {
  "chassis.frame": { color: COLORS.frame, metalness: 0.35, roughness: 0.55, shell: true },
  "chassis.deck": { color: "#151618", roughness: 0.95, shell: true },
  "chassis.fenders.front": { color: COLORS.frame, metalness: 0.2, roughness: 0.6, shell: true },
  "chassis.fenders.rear": { color: COLORS.frame, metalness: 0.2, roughness: 0.6, shell: true },
  "chassis.stem.stem": { color: COLORS.frame, metalness: 0.4, roughness: 0.5 },
  "chassis.stem.folding_lock": { color: "#3b3e44", metalness: 0.5, roughness: 0.4 },
  "wheels.front_tire": { color: COLORS.rubber, roughness: 0.95 },
  "wheels.rear_tire": { color: COLORS.rubber, roughness: 0.95 },
  "drivetrain.front_motor.hub_motor": {
    color: COLORS.frameDark,
    metalness: 0.5,
    roughness: 0.45,
    shell: true,
  },
  "drivetrain.rear_motor.hub_motor": {
    color: COLORS.frameDark,
    metalness: 0.5,
    roughness: 0.45,
    shell: true,
  },
  "drivetrain.front_motor.axle": { color: COLORS.metal, metalness: 0.8, roughness: 0.25 },
  "drivetrain.rear_motor.axle": { color: COLORS.metal, metalness: 0.8, roughness: 0.25 },
  "brakes.front.rotor": { color: COLORS.metal, metalness: 0.85, roughness: 0.3 },
  "brakes.rear.rotor": { color: COLORS.metal, metalness: 0.85, roughness: 0.3 },
  "brakes.front.caliper": { color: "#2b2d31", metalness: 0.5, roughness: 0.4 },
  "brakes.rear.caliper": { color: "#2b2d31", metalness: 0.5, roughness: 0.4 },
  "suspension.front": { color: COLORS.orange, metalness: 0.3, roughness: 0.4 },
  "suspension.rear": { color: COLORS.orange, metalness: 0.3, roughness: 0.4 },
  "controls.display": { color: COLORS.screen, roughness: 0.3, glow: 0.15 },
  "controls.throttle": { color: COLORS.frameDark },
  "controls.brake_lever_left": { color: COLORS.steel, metalness: 0.6, roughness: 0.35 },
  "controls.brake_lever_right": { color: COLORS.steel, metalness: 0.6, roughness: 0.35 },
  "electrics.lighting.front_light": {
    color: "#d9dde4",
    metalness: 0.4,
    roughness: 0.3,
    glow: 0.25,
  },
  "electrics.lighting.rear_light": { color: COLORS.red, roughness: 0.3, glow: 0.7 },
  "electrics.wiring.cables": { color: "#111111", roughness: 0.8 },
  "energy.charging.port": { color: "#2a2c30", metalness: 0.5 },
};

const DEFAULT_LOOK: Look = { color: COLORS.frame };

/** Smooth-shaded geometry from a flat list of triangle positions. */
function toGeometry(positions: Float32Array): BufferGeometry {
  const flat = new BufferGeometry();
  flat.setAttribute("position", new BufferAttribute(positions, 3));
  const merged = mergeVertices(flat, 1e-5);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  flat.dispose();
  return merged;
}

export function StlScooter() {
  const loaded = useLoader(STLLoader, STL_URL);
  const parts = useMemo(() => {
    const source = loaded.getAttribute("position");
    const positions = fitStlToScooter(Float32Array.from(source.array), OVERALL_LENGTH);
    return [...splitTrianglesBySlot(positions)].map(([slot, tris]) => ({
      slot,
      geometry: toGeometry(tris),
    }));
  }, [loaded]);

  return (
    <group>
      {parts.map(({ slot, geometry }) => {
        const look = LOOKS[slot] ?? DEFAULT_LOOK;
        return (
          <Part key={slot} slot={slot}>
            <mesh geometry={geometry} castShadow receiveShadow>
              <Mat
                color={look.color}
                {...(look.metalness !== undefined ? { metalness: look.metalness } : {})}
                {...(look.roughness !== undefined ? { roughness: look.roughness } : {})}
                {...(look.shell ? { shell: true } : {})}
                {...(look.glow !== undefined ? { glow: look.glow } : {})}
                doubleSide
              />
            </mesh>
          </Part>
        );
      })}
    </group>
  );
}
