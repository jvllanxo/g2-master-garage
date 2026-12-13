import { CatmullRomCurve3, Curve, Quaternion, Vector3 } from "three";
import type { Vec3 } from "./dimensions";

const UP = new Vector3(0, 1, 0);

/** Position, rotation and length that place a y-axis primitive (cylinder, helix) between two points. */
export function between(
  a: Vec3,
  b: Vec3,
): { position: Vec3; quaternion: Quaternion; length: number } {
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const dir = vb.clone().sub(va);
  const length = dir.length();
  const quaternion = new Quaternion().setFromUnitVectors(UP, dir.normalize());
  const mid = va.add(vb).multiplyScalar(0.5);
  return { position: [mid.x, mid.y, mid.z], quaternion, length };
}

/** Coil spring centred on the y axis, from -length/2 to +length/2. */
export class HelixCurve extends Curve<Vector3> {
  constructor(
    private readonly radius: number,
    private readonly length: number,
    private readonly turns: number,
  ) {
    super();
  }

  override getPoint(t: number, target = new Vector3()): Vector3 {
    const angle = t * this.turns * Math.PI * 2;
    return target.set(
      Math.cos(angle) * this.radius,
      (t - 0.5) * this.length,
      Math.sin(angle) * this.radius,
    );
  }
}

export function smoothCurve(points: readonly Vec3[]): CatmullRomCurve3 {
  return new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
}

/** Points on a circle in the x/y plane around `center` (angles in degrees, 0 = forward, 90 = up). */
export function arcPoints(
  center: Vec3,
  radius: number,
  fromDeg: number,
  toDeg: number,
  steps: number,
  z = 0,
): Vec3[] {
  const points: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    points.push([center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius, z]);
  }
  return points;
}
