import type { ModelSlot } from "./slots";

/**
 * Splits the single-surface G2 Master STL into part slots.
 *
 * The STL is one connected surface without part names, so each triangle is
 * assigned to a slot by where its centre lies. The regions below were measured
 * on the STL after `fitStlToScooter` (app coordinates, metres: x forward,
 * y up, z to the rider's right). They are approximate: a few triangles near
 * borders can land in the neighbouring slot. Anything not matched is frame.
 */

export type Vec3 = readonly [number, number, number];

/** Slots that the classifier can return, i.e. that come from the STL surface. */
export const STL_SLOTS = [
  "drivetrain.front_motor.hub_motor",
  "drivetrain.front_motor.axle",
  "drivetrain.rear_motor.hub_motor",
  "drivetrain.rear_motor.axle",
  "energy.charging.port",
  "electrics.lighting.front_light",
  "electrics.lighting.rear_light",
  "electrics.wiring.cables",
  "controls.display",
  "controls.throttle",
  "controls.brake_lever_left",
  "controls.brake_lever_right",
  "wheels.front_tire",
  "wheels.rear_tire",
  "brakes.front.caliper",
  "brakes.rear.caliper",
  "suspension.front",
  "suspension.rear",
  "chassis.frame",
  "chassis.stem.stem",
  "chassis.stem.folding_lock",
  "chassis.deck",
  "chassis.fenders.front",
  "chassis.fenders.rear",
] as const satisfies readonly ModelSlot[];

/** Landmarks measured on the STL after fitting. */
export const STL_LANDMARKS = {
  frontAxle: [0.515, 0.115] as const,
  rearAxle: [-0.49, 0.118] as const,
  /** Tyres are not perfectly round in the STL: radius below / above the axle. */
  tireOuter: 0.128,
  tireOuterTop: { front: 0.142, rear: 0.149 },
  hubOuter: 0.085,
  rotorOuter: 0.098,
  stemBottom: [0.435, 0.56] as const,
  stemTop: [0.305, 1.235] as const,
  frontArm: [
    [0.3, 0.2],
    [0.515, 0.115],
  ] as const,
  rearArm: [
    [-0.28, 0.22],
    [-0.52, 0.13],
  ] as const,
  deck: { front: 0.26, rear: -0.3, top: 0.258, plateTop: 0.285, halfWidth: 0.105 },
} as const;

type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];

function inBox(c: Vec3, b: Box): boolean {
  return (
    c[0] >= b[0] && c[0] <= b[1] && c[1] >= b[2] && c[1] <= b[3] && c[2] >= b[4] && c[2] <= b[5]
  );
}

function dist2d(c: Vec3, p: readonly [number, number]): number {
  return Math.hypot(c[0] - p[0], c[1] - p[1]);
}

/** Distance from point to segment in the side (x/y) plane. */
export function distToSegment(
  c: Vec3,
  a: readonly [number, number],
  b: readonly [number, number],
): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(c[0] - (a[0] + t * dx), c[1] - (a[1] + t * dy));
}

/** How far a point lies in front (+x) of the stem axis at the same height. */
function aheadOfStem(c: Vec3): number {
  const [bx, by] = STL_LANDMARKS.stemBottom;
  const [tx, ty] = STL_LANDMARKS.stemTop;
  const axisX = bx + ((c[1] - by) / (ty - by)) * (tx - bx);
  return c[0] - axisX;
}

const BOXES = {
  rearLight: [-0.635, -0.6, 0.205, 0.25, -0.028, 0.028],
  frontLight: [0.47, 0.545, 0.415, 0.49, -0.05, 0.05],
  foldingLock: [0.41, 0.505, 0.49, 0.625, -0.07, 0.07],
  frontSpring: [0.365, 0.428, 0.19, 0.335, -0.03, 0.03],
  // The STL shows no rear coil; this is the block between the swing-arm plates where
  // the rear shock most likely sits (placement "estimated").
  rearSpring: [-0.375, -0.265, 0.205, 0.255, -0.045, 0.045],
  frontCaliper: [0.39, 0.455, 0.16, 0.22, -0.12, -0.04],
  rearCaliper: [-0.565, -0.465, 0.17, 0.245, -0.12, -0.045],
  chargePort: [0.225, 0.28, 0.205, 0.262, 0.09, 0.14],
  display: [0.22, 0.36, 1.29, 1.4, -0.055, 0.055],
  // Thumb throttle and its clamp on the right grip.
  throttle: [0.255, 0.345, 1.24, 1.34, 0.135, 0.235],
  // Lever blades sit in front of the bar (bar front edge ≈ x 0.335).
  leverLeft: [0.337, 0.45, 1.25, 1.33, -0.3, -0.04],
  leverRight: [0.337, 0.45, 1.22, 1.33, 0.04, 0.3],
} as const satisfies Record<string, Box>;

export function classifyStlPoint(c: Vec3): ModelSlot {
  const L = STL_LANDMARKS;
  const [x, y, z] = c;

  if (inBox(c, BOXES.rearLight)) return "electrics.lighting.rear_light";

  // Wheels: axle, hub motor, tyre, rotor (left side) — per wheel.
  for (const side of ["front", "rear"] as const) {
    const axle = side === "front" ? L.frontAxle : L.rearAxle;
    const arm = side === "front" ? L.frontArm : L.rearArm;
    const motor = side === "front" ? "drivetrain.front_motor" : "drivetrain.rear_motor";
    const d = dist2d(c, axle);
    if (d < 0.018 && Math.abs(z) < 0.08) return `${motor}.axle`;
    const hubHalfWidth = side === "front" ? 0.044 : 0.047;
    if (Math.abs(z) < hubHalfWidth && y < 0.3) {
      if (d < L.hubOuter) return `${motor}.hub_motor`;
      const tyre = y > axle[1] ? L.tireOuterTop[side] : L.tireOuter;
      if (d < tyre) return side === "front" ? "wheels.front_tire" : "wheels.rear_tire";
    }
    const onArm = distToSegment(c, arm[0], arm[1]) < 0.022;
    // The STL's brake-disc area is lumpy; it stays part of the hub shell and a
    // clean disc is drawn in front of it (CleanParts.tsx).
    if (z < -hubHalfWidth + 0.002 && d < L.rotorOuter && !onArm) return `${motor}.hub_motor`;
  }

  if (inBox(c, BOXES.frontCaliper)) return "brakes.front.caliper";
  if (inBox(c, BOXES.rearCaliper)) return "brakes.rear.caliper";
  if (inBox(c, BOXES.frontSpring)) return "suspension.front";
  if (inBox(c, BOXES.rearSpring)) return "suspension.rear";

  // Fenders: shells just outside the tyres.
  const dFront = dist2d(c, L.frontAxle);
  if (dFront >= 0.125 && dFront < 0.21 && y > L.frontAxle[1] + 0.05 && Math.abs(z) < 0.065) {
    return "chassis.fenders.front";
  }
  const dRear = dist2d(c, L.rearAxle);
  const onFootPlate = x > -0.42 && y > 0.27;
  if (
    x < -0.4 &&
    dRear >= 0.125 &&
    dRear < 0.22 &&
    y > 0.16 &&
    Math.abs(z) < 0.08 &&
    !onFootPlate
  ) {
    return "chassis.fenders.rear";
  }

  if (inBox(c, BOXES.chargePort)) return "energy.charging.port";
  if (
    x > L.deck.rear &&
    x < L.deck.front &&
    y > L.deck.top &&
    y < L.deck.plateTop &&
    Math.abs(z) < L.deck.halfWidth
  ) {
    return "chassis.deck";
  }

  if (inBox(c, BOXES.frontLight)) return "electrics.lighting.front_light";
  if (inBox(c, BOXES.foldingLock)) return "chassis.stem.folding_lock";

  // Handlebar area.
  if (inBox(c, BOXES.display)) return "controls.display";
  if (inBox(c, BOXES.throttle)) return "controls.throttle";
  if (inBox(c, BOXES.leverLeft)) return "controls.brake_lever_left";
  if (inBox(c, BOXES.leverRight)) return "controls.brake_lever_right";
  if (y > 1.2) return "chassis.stem.stem";

  // Cables hang in front of the stem and loop out beside the neck.
  const ahead = aheadOfStem(c);
  if (y > 0.25 && y < 1.2 && ahead > 0.05) return "electrics.wiring.cables";
  if (y > 0.28 && y < 0.62 && x > 0.3 && Math.abs(z) > 0.05) return "electrics.wiring.cables";

  if (y >= 0.6 && Math.abs(ahead) < 0.045) return "chassis.stem.stem";

  return "chassis.frame";
}

/**
 * Splits a non-indexed triangle position array (9 floats per triangle) into one
 * position array per slot.
 */
export function splitTrianglesBySlot(
  positions: Float32Array,
  classify: (c: Vec3) => ModelSlot = classifyStlPoint,
): Map<ModelSlot, Float32Array> {
  const triangles = Math.floor(positions.length / 9);
  const labels = new Array<ModelSlot>(triangles);
  const counts = new Map<ModelSlot, number>();
  for (let t = 0; t < triangles; t++) {
    const o = t * 9;
    const centre: Vec3 = [
      ((positions[o] ?? 0) + (positions[o + 3] ?? 0) + (positions[o + 6] ?? 0)) / 3,
      ((positions[o + 1] ?? 0) + (positions[o + 4] ?? 0) + (positions[o + 7] ?? 0)) / 3,
      ((positions[o + 2] ?? 0) + (positions[o + 5] ?? 0) + (positions[o + 8] ?? 0)) / 3,
    ];
    const slot = classify(centre);
    labels[t] = slot;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  const out = new Map<ModelSlot, Float32Array>();
  const fill = new Map<ModelSlot, number>();
  for (const [slot, n] of counts) {
    out.set(slot, new Float32Array(n * 9));
    fill.set(slot, 0);
  }
  for (let t = 0; t < triangles; t++) {
    const slot = labels[t] as ModelSlot;
    const target = out.get(slot) as Float32Array;
    const at = fill.get(slot) ?? 0;
    target.set(positions.subarray(t * 9, t * 9 + 9), at);
    fill.set(slot, at + 9);
  }
  return out;
}

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

export function boundsOf(positions: Float32Array): Bounds {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = positions[i + k] ?? 0;
      if (v < (min[k] ?? 0)) min[k] = v;
      if (v > (max[k] ?? 0)) max[k] = v;
    }
  }
  return { min: min as unknown as Vec3, max: max as unknown as Vec3 };
}

/**
 * Converts the STL's own axes to app coordinates in place and scales it so its
 * length matches `length` (official 1.26 m).
 *
 * The STL is Z-up with the front wheel at its smallest Y and the rider's left
 * at +X. Mapping: app.x = −(y − centreY), app.y = z − minZ, app.z = −(x − centreX).
 * This is a proper rotation (no mirroring).
 */
export function fitStlToScooter(positions: Float32Array, length: number): Float32Array {
  const { min, max } = boundsOf(positions);
  const scale = length / (max[1] - min[1]);
  const cy = (min[1] + max[1]) / 2;
  const cx = (min[0] + max[0]) / 2;
  for (let i = 0; i < positions.length; i += 3) {
    const sx = positions[i] ?? 0;
    const sy = positions[i + 1] ?? 0;
    const sz = positions[i + 2] ?? 0;
    positions[i] = -(sy - cy) * scale;
    positions[i + 1] = (sz - min[2]) * scale;
    positions[i + 2] = -(sx - cx) * scale;
  }
  return positions;
}
