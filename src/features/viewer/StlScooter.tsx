import { useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry } from "three";
import { OVERALL_LENGTH } from "./dimensions";
import { COLORS } from "./colors";
import { Mat } from "./materials";
import {
  buildSlotMeshes,
  MeshBinLoader,
  splitByFacing,
  splitWhere,
  triangleCentre,
  type SlotMesh,
} from "./meshBin";
import { Part } from "./primitives";
import type { ModelSlot } from "./slots";
import { fitStlToScooter, type Vec3 } from "./stlSegments";

/**
 * Julian's G2 Master model: the uploaded STL, lightly smoothed and reduced to
 * 400k triangles by scripts/prepare_model.py.
 */
export const MODEL_URL = "/models/g2-master.bin";

interface Look {
  color: string;
  metalness?: number;
  roughness?: number;
  shell?: boolean;
  glow?: number;
}

/** Materials per slot; the STL itself has no colours. Values follow the product photos. */
const LOOKS: Partial<Record<ModelSlot, Look>> = {
  "chassis.frame": { color: COLORS.frame, metalness: 0.2, roughness: 0.62, shell: true },
  "chassis.deck": { color: "#1a1b1d", roughness: 0.92, shell: true },
  "chassis.fenders.front": { color: COLORS.frame, metalness: 0.1, roughness: 0.6, shell: true },
  "chassis.fenders.rear": { color: COLORS.frame, metalness: 0.1, roughness: 0.6, shell: true },
  "chassis.stem.stem": { color: COLORS.frame, metalness: 0.2, roughness: 0.62 },
  "chassis.stem.folding_lock": { color: "#3d4046", metalness: 0.7, roughness: 0.32 },
  "wheels.front_tire": { color: COLORS.rubber, roughness: 0.9 },
  "wheels.rear_tire": { color: COLORS.rubber, roughness: 0.9 },
  "drivetrain.front_motor.hub_motor": {
    color: COLORS.frameDark,
    metalness: 0.35,
    roughness: 0.4,
    shell: true,
  },
  "drivetrain.rear_motor.hub_motor": {
    color: COLORS.frameDark,
    metalness: 0.35,
    roughness: 0.4,
    shell: true,
  },
  "drivetrain.front_motor.axle": { color: COLORS.metal, metalness: 0.9, roughness: 0.25 },
  "drivetrain.rear_motor.axle": { color: COLORS.metal, metalness: 0.9, roughness: 0.25 },
  "brakes.front.rotor": { color: COLORS.metal, metalness: 0.95, roughness: 0.22 },
  "brakes.rear.rotor": { color: COLORS.metal, metalness: 0.95, roughness: 0.22 },
  "brakes.front.caliper": { color: "#2b2d31", metalness: 0.7, roughness: 0.35 },
  "brakes.rear.caliper": { color: "#2b2d31", metalness: 0.7, roughness: 0.35 },
  "suspension.front": { color: COLORS.orange, metalness: 0.35, roughness: 0.35 },
  "suspension.rear": { color: COLORS.orange, metalness: 0.35, roughness: 0.35 },
  "controls.display": { color: "#202226", metalness: 0.3, roughness: 0.5 },
  "controls.throttle": { color: COLORS.frameDark, roughness: 0.6 },
  "controls.brake_lever_left": { color: COLORS.steel, metalness: 0.8, roughness: 0.3 },
  "controls.brake_lever_right": { color: COLORS.steel, metalness: 0.8, roughness: 0.3 },
  "electrics.lighting.front_light": { color: "#2a2c30", metalness: 0.6, roughness: 0.35 },
  "electrics.lighting.rear_light": { color: "#202125", metalness: 0.3, roughness: 0.4 },
  "electrics.wiring.cables": { color: "#121212", roughness: 0.7 },
  "energy.charging.port": { color: "#2a2c30", metalness: 0.6 },
};

const DEFAULT_LOOK: Look = { color: COLORS.frame };

/**
 * Glass and screens are the faces of a slot that point a certain way: the
 * headlight lens points forward (+x), the tail-light lens backward, the display
 * up and toward the rider.
 */
const FACING: Partial<
  Record<ModelSlot, { dir: Vec3; minDot: number; maxDepth?: number; look: Look }>
> = {
  "electrics.lighting.front_light": {
    dir: [1, 0, 0],
    minDot: 0.55,
    maxDepth: 0.012,
    look: { color: "#dfe7f2", metalness: 0.1, roughness: 0.12, glow: 0.35 },
  },
  "electrics.lighting.rear_light": {
    dir: [-1, 0, 0],
    minDot: 0.5,
    maxDepth: 0.012,
    look: { color: COLORS.red, roughness: 0.2, glow: 0.9 },
  },
  "controls.display": {
    dir: [-0.6, 0.8, 0],
    minDot: 0.75,
    look: { color: COLORS.screen, roughness: 0.1, metalness: 0.2, glow: 0.35 },
  },
};

/** Areas inside a slot with their own material, e.g. the rubber grips on the handlebar. */
const ZONES: Partial<Record<ModelSlot, { inside: (c: Vec3) => boolean; look: Look }>> = {
  "chassis.stem.stem": {
    inside: (c) => c[1] > 1.24 && Math.abs(c[2]) > 0.235,
    look: { color: COLORS.rubber, roughness: 0.85 },
  },
};

function toGeometry(mesh: SlotMesh): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(mesh.position, 3));
  g.setAttribute("normal", new BufferAttribute(mesh.normal, 3));
  g.computeBoundingSphere();
  return g;
}

interface Piece {
  key: string;
  geometry: BufferGeometry;
  look: Look;
}

export function StlScooter() {
  const loaded = useLoader(MeshBinLoader, MODEL_URL);
  const parts = useMemo(() => {
    const positions = fitStlToScooter(Float32Array.from(loaded.positions), OVERALL_LENGTH);
    const slots = buildSlotMeshes({ positions, indices: loaded.indices });
    return [...slots].map(([slot, mesh]) => {
      const look = LOOKS[slot] ?? DEFAULT_LOOK;
      const facing = FACING[slot];
      const zone = ZONES[slot];
      const pieces: Piece[] = [];
      if (zone) {
        const split = splitWhere(mesh, (t) => zone.inside(triangleCentre(mesh, t)));
        pieces.push({ key: "zone", geometry: toGeometry(split.facing), look: zone.look });
        pieces.push({ key: "body", geometry: toGeometry(split.rest), look });
      } else if (facing) {
        const split = splitByFacing(mesh, facing.dir, facing.minDot, facing.maxDepth);
        pieces.push({ key: "glass", geometry: toGeometry(split.facing), look: facing.look });
        pieces.push({ key: "body", geometry: toGeometry(split.rest), look });
      } else {
        pieces.push({ key: "body", geometry: toGeometry(mesh), look });
      }
      return { slot, pieces };
    });
  }, [loaded]);

  return (
    <group>
      {parts.map(({ slot, pieces }) => (
        <Part key={slot} slot={slot}>
          {pieces.map(({ key, geometry, look }) => (
            <mesh key={key} geometry={geometry} castShadow receiveShadow>
              <Mat
                color={look.color}
                {...(look.metalness !== undefined ? { metalness: look.metalness } : {})}
                {...(look.roughness !== undefined ? { roughness: look.roughness } : {})}
                {...(look.shell ? { shell: true } : {})}
                {...(look.glow !== undefined ? { glow: look.glow } : {})}
                doubleSide
              />
            </mesh>
          ))}
        </Part>
      ))}
    </group>
  );
}
