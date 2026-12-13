import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OVERALL_LENGTH } from "./dimensions";
import { parseMeshBin } from "./meshBin";
import { MODEL_SLOTS, type ModelSlot } from "./slots";
import {
  boundsOf,
  classifyStlPoint,
  distToSegment,
  fitStlToScooter,
  splitTrianglesBySlot,
  STL_LANDMARKS,
  STL_SLOTS,
} from "./stlSegments";

const MODEL_PATH = join(import.meta.dirname, "..", "..", "..", "public", "models", "g2-master.bin");

/** The bundled model as a flat triangle list (9 floats per triangle). */
function readModelTriangles(path: string): Float32Array {
  const file = readFileSync(path);
  const { positions, indices } = parseMeshBin(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
  );
  const out = new Float32Array(indices.length * 3);
  indices.forEach((v, i) => {
    out.set(positions.subarray(v * 3, v * 3 + 3), i * 3);
  });
  return out;
}

describe("fitStlToScooter", () => {
  it("rotates Z-up STL axes into app axes and scales to the given length", () => {
    // Two points: front-bottom-left and rear-top-right in STL axes.
    const pts = new Float32Array([10, 0, 0, 0, 100, 50]);
    fitStlToScooter(pts, 1);
    // STL y=0 is the front → app x = +0.5; STL z=0 → app y = 0; STL x=10 (left) → app z = −0.05
    expect([...pts].map((v) => Number(v.toFixed(3)))).toEqual([0.5, 0, -0.05, -0.5, 0.5, 0.05]);
  });
});

describe("distToSegment", () => {
  it("measures to the nearest point of the segment", () => {
    expect(distToSegment([0, 1, 0], [-1, 0], [1, 0])).toBeCloseTo(1);
    expect(distToSegment([3, 0, 0], [-1, 0], [1, 0])).toBeCloseTo(2);
  });
});

describe("classifyStlPoint", () => {
  const [fx, fy] = STL_LANDMARKS.frontAxle;
  const [rx, ry] = STL_LANDMARKS.rearAxle;
  it.each<[string, readonly [number, number, number], ModelSlot]>([
    ["front axle", [fx, fy, 0.06], "drivetrain.front_motor.axle"],
    ["front hub", [fx + 0.05, fy, 0.02], "drivetrain.front_motor.hub_motor"],
    ["front tyre tread", [fx, fy - 0.115, 0], "wheels.front_tire"],
    ["rear tyre tread", [rx, ry - 0.115, 0], "wheels.rear_tire"],
    ["rear disc area stays hub shell", [rx + 0.07, ry, -0.075], "drivetrain.rear_motor.hub_motor"],
    ["deck plate", [0, 0.267, 0], "chassis.deck"],
    ["stem middle", [0.37, 0.9, 0], "chassis.stem.stem"],
    ["display", [0.28, 1.33, 0], "controls.display"],
    ["front spring", [0.395, 0.26, 0], "suspension.front"],
    ["headlight", [0.5, 0.45, 0], "electrics.lighting.front_light"],
    ["deck underside", [0, 0.16, 0], "chassis.frame"],
  ])("%s", (_name, point, slot) => {
    expect(classifyStlPoint(point)).toBe(slot);
  });

  it("only returns slots listed in STL_SLOTS", () => {
    const seen = new Set<string>();
    for (let x = -0.65; x <= 0.65; x += 0.02)
      for (let y = 0; y <= 1.36; y += 0.02)
        for (let z = -0.35; z <= 0.35; z += 0.035) seen.add(classifyStlPoint([x, y, z]));
    for (const slot of seen) expect(STL_SLOTS as readonly string[]).toContain(slot);
  });
});

describe("splitTrianglesBySlot", () => {
  it("keeps every triangle exactly once, grouped by slot", () => {
    const tris = new Float32Array([
      0,
      0,
      0,
      1,
      0,
      0,
      0,
      1,
      0, // centre x ≈ 0.33 → "a"
      -3,
      0,
      0,
      -2,
      0,
      0,
      -3,
      1,
      0, // centre x < 0 → "b"
      2,
      0,
      0,
      3,
      0,
      0,
      2,
      1,
      0, // → "a"
    ]);
    const parts = splitTrianglesBySlot(tris, (c) => (c[0] > 0 ? "chassis.deck" : "chassis.frame"));
    expect(parts.get("chassis.deck")?.length).toBe(18);
    expect(parts.get("chassis.frame")?.length).toBe(9);
    expect([...(parts.get("chassis.frame") ?? [])].slice(0, 3)).toEqual([-3, 0, 0]);
  });
});

describe("bundled G2 Master model", () => {
  const positions = fitStlToScooter(readModelTriangles(MODEL_PATH), OVERALL_LENGTH);
  const parts = splitTrianglesBySlot(positions);

  it("is scaled to the official length and stands on the ground", () => {
    const { min, max } = boundsOf(positions);
    expect(max[0] - min[0]).toBeCloseTo(OVERALL_LENGTH, 3);
    expect(min[1]).toBeCloseTo(0, 6);
  });

  it("gives every STL slot a visible piece of the mesh", () => {
    for (const slot of STL_SLOTS)
      expect(parts.get(slot)?.length ?? 0, slot).toBeGreaterThan(50 * 9);
  });

  it("wheelbase from the STL axles matches the official length minus one tyre (≈ 1.0 m)", () => {
    const wheelbase = STL_LANDMARKS.frontAxle[0] - STL_LANDMARKS.rearAxle[0];
    expect(wheelbase).toBeGreaterThan(0.98);
    expect(wheelbase).toBeLessThan(1.03);
  });

  it("covers every model slot either from the STL or with a drawn internal part", () => {
    const procedural = Object.keys(MODEL_SLOTS).filter(
      (s) => !(STL_SLOTS as readonly string[]).includes(s),
    );
    expect(procedural.sort()).toEqual(
      [
        "brakes.front.rotor",
        "brakes.rear.rotor",
        "chassis.screws",
        "drivetrain.drive_mode_switch",
        "drivetrain.front_motor.bearings",
        "drivetrain.front_motor.hall_sensors",
        "drivetrain.front_motor.phase_wires",
        "drivetrain.rear_motor.bearings",
        "drivetrain.rear_motor.hall_sensors",
        "drivetrain.rear_motor.phase_wires",
        "electrics.controllers.front",
        "electrics.controllers.rear",
        "electrics.lighting.horn",
        "electrics.wiring.harness",
        "energy.battery.bms",
        "energy.battery.cells",
        "energy.battery.pack",
        "energy.charging.charger",
        "brakes.front.pads",
        "brakes.rear.pads",
      ].sort(),
    );
  });
});
