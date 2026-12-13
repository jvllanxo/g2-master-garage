import { CatmullRomCurve3, Vector3 } from "three";
import type { Vec3 } from "./stlSegments";

export function smoothCurve(points: readonly Vec3[]): CatmullRomCurve3 {
  return new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
}
