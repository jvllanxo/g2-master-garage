import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { arcPoints, between, HelixCurve } from "./geometry";
import { FRONT_AXLE, OVERALL_LENGTH, REAR_AXLE, TIRE_RADIUS, WHEELBASE } from "./dimensions";

describe("between", () => {
  it("places a y-axis primitive between two points", () => {
    const { position, quaternion, length } = between([0, 0, 0], [3, 4, 0]);
    expect(length).toBeCloseTo(5);
    expect(position).toEqual([1.5, 2, 0]);
    const tip = new Vector3(0, length / 2, 0)
      .applyQuaternion(quaternion)
      .add(new Vector3(...position));
    expect(tip.x).toBeCloseTo(3);
    expect(tip.y).toBeCloseTo(4);
  });
});

describe("HelixCurve", () => {
  it("spans the requested length", () => {
    const curve = new HelixCurve(0.02, 0.1, 5);
    expect(curve.getPoint(0).y).toBeCloseTo(-0.05);
    expect(curve.getPoint(1).y).toBeCloseTo(0.05);
    expect(Math.hypot(curve.getPoint(0.3).x, curve.getPoint(0.3).z)).toBeCloseTo(0.02);
  });
});

describe("arcPoints", () => {
  it("goes from start to end angle", () => {
    const pts = arcPoints([0, 0, 0], 1, 0, 90, 2);
    expect(pts).toHaveLength(3);
    expect(pts[0]?.[0]).toBeCloseTo(1);
    expect(pts[2]?.[1]).toBeCloseTo(1);
  });
});

describe("model dimensions", () => {
  it("fit the official overall length of 1260 mm", () => {
    const length = FRONT_AXLE[0] - REAR_AXLE[0] + 2 * TIRE_RADIUS;
    expect(length).toBeCloseTo(OVERALL_LENGTH, 6);
    expect(WHEELBASE).toBeGreaterThan(0.99);
    expect(WHEELBASE).toBeLessThan(1.01);
  });
});
