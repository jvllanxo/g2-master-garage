import { STL_LANDMARKS, type Vec3 } from "./stlSegments";

/** Positions shared by CleanParts and InternalParts (see CleanParts.tsx for sources). */
export const [FX, FY] = STL_LANDMARKS.frontAxle;
export const [RX, RY] = STL_LANDMARKS.rearAxle;

/** Brake disc radius: ≈ 140 mm disc, estimated from the product photos. */
export const DISC_R = 0.07;

/** Rear disc on the left, front disc on the right (as on the product photos). */
export const REAR_DISC_Z = -0.063;
export const FRONT_DISC_Z = 0.052;
export const REAR_CALIPER_ANGLE = 1.0;
export const FRONT_CALIPER_ANGLE = 2.1;

export function caliperSpot(axle: readonly [number, number], z: number, angle: number): Vec3 {
  const r = DISC_R - 0.011;
  return [axle[0] + r * Math.cos(angle), axle[1] + r * Math.sin(angle), z];
}

/** Where the brake pads sit (inside the calipers), for the X-ray view. */
export const PAD_SPOTS: Record<"front" | "rear", Vec3> = {
  front: caliperSpot([FX, FY], FRONT_DISC_Z, FRONT_CALIPER_ANGLE),
  rear: caliperSpot([RX, RY], REAR_DISC_Z, REAR_CALIPER_ANGLE),
};

/** STL slots that CleanParts draws instead; their STL pieces are not shown. */
export const REPLACED_STL_SLOTS = new Set<string>([
  "brakes.rear.caliper",
  "brakes.front.caliper",
  "suspension.front",
  "suspension.rear",
  "electrics.lighting.front_light",
]);
