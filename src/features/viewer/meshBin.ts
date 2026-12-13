import { FileLoader, Loader } from "three";
import type { ModelSlot } from "./slots";
import { classifyStlPoint, type Vec3 } from "./stlSegments";

/**
 * Compact indexed mesh written by scripts/prepare_model.py:
 * "G2M1", uint32 vertexCount, uint32 triangleCount, float32 positions, uint32 indices.
 * "G2M2" (scripts/bake_photo_colors.py) adds, per vertex, float32 (u, v) into the
 * side photo, float32 (u, v) into the deck top photo and uint8 (left, right, top)
 * weights: how much of each photo to show there.
 */
export interface MeshBin {
  positions: Float32Array;
  indices: Uint32Array;
  photoUv?: Float32Array;
  photoWeight?: Uint8Array;
}

export function parseMeshBin(buffer: ArrayBuffer): MeshBin {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(
    view.getUint8(0),
    view.getUint8(1),
    view.getUint8(2),
    view.getUint8(3),
  );
  if (magic !== "G2M1" && magic !== "G2M2")
    throw new Error(`Not a G2M1 mesh file (found "${magic}")`);
  const vertexCount = view.getUint32(4, true);
  const triangleCount = view.getUint32(8, true);
  const posBytes = vertexCount * 12;
  const photoBytes = magic === "G2M2" ? vertexCount * (16 + 3) : 0;
  const expected = 12 + posBytes + triangleCount * 12 + photoBytes;
  if (buffer.byteLength < expected)
    throw new Error(`Mesh file is truncated (${String(buffer.byteLength)} < ${String(expected)})`);
  // Copy so the arrays are aligned and independent of the file buffer.
  const positions = new Float32Array(buffer.slice(12, 12 + posBytes));
  const indicesEnd = 12 + posBytes + triangleCount * 12;
  const indices = new Uint32Array(buffer.slice(12 + posBytes, indicesEnd));
  if (photoBytes === 0) return { positions, indices };
  const uvEnd = indicesEnd + vertexCount * 16;
  return {
    positions,
    indices,
    photoUv: new Float32Array(buffer.slice(indicesEnd, uvEnd)),
    photoWeight: new Uint8Array(buffer.slice(uvEnd, expected)),
  };
}

/** Area-weighted vertex normals over the whole mesh, so slot borders shade without seams. */
export function vertexNormals(positions: Float32Array, indices: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = (indices[t] ?? 0) * 3;
    const b = (indices[t + 1] ?? 0) * 3;
    const c = (indices[t + 2] ?? 0) * 3;
    const n = faceNormal(positions, a, b, c, false);
    for (const v of [a, b, c]) {
      normals[v] = (normals[v] ?? 0) + n[0];
      normals[v + 1] = (normals[v + 1] ?? 0) + n[1];
      normals[v + 2] = (normals[v + 2] ?? 0) + n[2];
    }
  }
  for (let v = 0; v < normals.length; v += 3) {
    const x = normals[v] ?? 0;
    const y = normals[v + 1] ?? 0;
    const z = normals[v + 2] ?? 0;
    const len = Math.hypot(x, y, z) || 1;
    normals[v] = x / len;
    normals[v + 1] = y / len;
    normals[v + 2] = z / len;
  }
  return normals;
}

/** Cross product of two triangle edges; unit length when `unit` is true, else 2× area. */
function faceNormal(p: Float32Array, a: number, b: number, c: number, unit: boolean): Vec3 {
  const ux = (p[b] ?? 0) - (p[a] ?? 0);
  const uy = (p[b + 1] ?? 0) - (p[a + 1] ?? 0);
  const uz = (p[b + 2] ?? 0) - (p[a + 2] ?? 0);
  const vx = (p[c] ?? 0) - (p[a] ?? 0);
  const vy = (p[c + 1] ?? 0) - (p[a + 1] ?? 0);
  const vz = (p[c + 2] ?? 0) - (p[a + 2] ?? 0);
  const n: Vec3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  if (!unit) return n;
  const len = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / len, n[1] / len, n[2] / len];
}

export interface SlotMesh {
  /** Non-indexed: 9 floats per triangle. */
  position: Float32Array;
  normal: Float32Array;
  /** Unit face normal per triangle (3 floats), used to split lenses from housings. */
  faceNormal: Float32Array;
  /**
   * Per corner (PHOTO_STRIDE floats): side u, v, top u, v, then the left, right and
   * top photo weights (0..1). All zero when the model has no photo.
   */
  photo: Float32Array;
}

/** Float32Array that grows while triangles are appended. */
class Grow {
  private data = new Float32Array(4096);
  private size = 0;
  push(...values: number[]): void {
    if (this.size + values.length > this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    for (const v of values) this.data[this.size++] = v;
  }
  result(): Float32Array {
    return this.data.slice(0, this.size);
  }
}

/** Floats per corner in SlotMesh.photo. */
export const PHOTO_STRIDE = 7;

/** side u, v, top u, v, left weight, right weight, top weight. */
type PhotoCorner = readonly number[];

interface Corner {
  p: Vec3;
  n: Vec3;
  c: PhotoCorner;
}

function mid(a: Corner, b: Corner): Corner {
  const nx = a.n[0] + b.n[0];
  const ny = a.n[1] + b.n[1];
  const nz = a.n[2] + b.n[2];
  const len = Math.hypot(nx, ny, nz) || 1;
  return {
    p: [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2],
    n: [nx / len, ny / len, nz / len],
    c: a.c.map((v, i) => (v + (b.c[i] ?? 0)) / 2),
  };
}

const NO_PHOTO: PhotoCorner = [0, 0, 0, 0, 0, 0, 0];

/**
 * How often a triangle that crosses a part border is cut into four smaller ones,
 * so borders between parts follow the region edges instead of zig-zagging along
 * the original triangles.
 */
const BORDER_REFINE_DEPTH = 3;

/**
 * Splits an indexed mesh into one non-indexed mesh per slot.
 * Triangles whose corners fall into different slots are subdivided near the border
 * (up to BORDER_REFINE_DEPTH times); the smallest pieces go by their centre.
 * Each corner uses the smooth vertex normal unless the face bends away from it by
 * more than `creaseDeg`; then the face normal keeps the edge crisp.
 */
export function buildSlotMeshes(
  mesh: MeshBin,
  classify: (c: Vec3) => ModelSlot = classifyStlPoint,
  creaseDeg = 50,
): Map<ModelSlot, SlotMesh> {
  const { positions: p, indices } = mesh;
  const smooth = vertexNormals(p, indices);
  const cosCrease = Math.cos((creaseDeg * Math.PI) / 180);
  const vertexCount = p.length / 3;
  const vertexSlot = new Array<ModelSlot>(vertexCount);
  for (let v = 0; v < vertexCount; v++) {
    vertexSlot[v] = classify([p[v * 3] ?? 0, p[v * 3 + 1] ?? 0, p[v * 3 + 2] ?? 0]);
  }

  const { photoUv, photoWeight } = mesh;
  const out = new Map<ModelSlot, { position: Grow; normal: Grow; faceNormal: Grow; photo: Grow }>();
  const emit = (slot: ModelSlot, a: Corner, b: Corner, c: Corner, fn: Vec3) => {
    let target = out.get(slot);
    if (!target) {
      target = {
        position: new Grow(),
        normal: new Grow(),
        faceNormal: new Grow(),
        photo: new Grow(),
      };
      out.set(slot, target);
    }
    for (const k of [a, b, c]) {
      target.position.push(k.p[0], k.p[1], k.p[2]);
      target.normal.push(k.n[0], k.n[1], k.n[2]);
      target.photo.push(...k.c);
    }
    target.faceNormal.push(fn[0], fn[1], fn[2]);
  };
  const refine = (
    a: Corner,
    b: Corner,
    c: Corner,
    sa: ModelSlot,
    sb: ModelSlot,
    sc: ModelSlot,
    fn: Vec3,
    depth: number,
  ): void => {
    if (sa === sb && sb === sc) {
      emit(sa, a, b, c, fn);
      return;
    }
    if (depth >= BORDER_REFINE_DEPTH) {
      const centre: Vec3 = [
        (a.p[0] + b.p[0] + c.p[0]) / 3,
        (a.p[1] + b.p[1] + c.p[1]) / 3,
        (a.p[2] + b.p[2] + c.p[2]) / 3,
      ];
      emit(classify(centre), a, b, c, fn);
      return;
    }
    const ab = mid(a, b);
    const bc = mid(b, c);
    const ca = mid(c, a);
    const sab = classify(ab.p);
    const sbc = classify(bc.p);
    const sca = classify(ca.p);
    refine(a, ab, ca, sa, sab, sca, fn, depth + 1);
    refine(ab, b, bc, sab, sb, sbc, fn, depth + 1);
    refine(ca, bc, c, sca, sbc, sc, fn, depth + 1);
    refine(ab, bc, ca, sab, sbc, sca, fn, depth + 1);
  };

  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t] ?? 0;
    const i1 = indices[t + 1] ?? 0;
    const i2 = indices[t + 2] ?? 0;
    const fn = faceNormal(p, i0 * 3, i1 * 3, i2 * 3, true);
    const corner = (vi: number): Corner => {
      const v = vi * 3;
      const sn: Vec3 = [smooth[v] ?? 0, smooth[v + 1] ?? 0, smooth[v + 2] ?? 0];
      const sharp = sn[0] * fn[0] + sn[1] * fn[1] + sn[2] * fn[2] < cosCrease;
      const c: PhotoCorner =
        photoUv && photoWeight
          ? [
              photoUv[vi * 4] ?? 0,
              photoUv[vi * 4 + 1] ?? 0,
              photoUv[vi * 4 + 2] ?? 0,
              photoUv[vi * 4 + 3] ?? 0,
              (photoWeight[vi * 3] ?? 0) / 255,
              (photoWeight[vi * 3 + 1] ?? 0) / 255,
              (photoWeight[vi * 3 + 2] ?? 0) / 255,
            ]
          : NO_PHOTO;
      return { p: [p[v] ?? 0, p[v + 1] ?? 0, p[v + 2] ?? 0], n: sharp ? fn : sn, c };
    };
    refine(
      corner(i0),
      corner(i1),
      corner(i2),
      vertexSlot[i0] as ModelSlot,
      vertexSlot[i1] as ModelSlot,
      vertexSlot[i2] as ModelSlot,
      fn,
      0,
    );
  }

  const result = new Map<ModelSlot, SlotMesh>();
  for (const [slot, g] of out) {
    result.set(slot, {
      position: g.position.result(),
      normal: g.normal.result(),
      faceNormal: g.faceNormal.result(),
      photo: g.photo.result(),
    });
  }
  return result;
}

/**
 * Splits a slot mesh into triangles facing `dir` (dot ≥ minDot) and the rest.
 * With `maxDepth`, only facing triangles within that distance (metres, along
 * `dir`) of the slot's outermost point count, e.g. the lens at the front of a lamp.
 */
export function splitByFacing(
  mesh: SlotMesh,
  dir: Vec3,
  minDot: number,
  maxDepth = Infinity,
): { facing: SlotMesh; rest: SlotMesh } {
  const triangles = mesh.faceNormal.length / 3;
  const along = (t: number) => {
    const c = triangleCentre(mesh, t);
    return c[0] * dir[0] + c[1] * dir[1] + c[2] * dir[2];
  };
  let outermost = -Infinity;
  for (let t = 0; t < triangles; t++) outermost = Math.max(outermost, along(t));
  return splitWhere(mesh, (t) => {
    const d =
      (mesh.faceNormal[t * 3] ?? 0) * dir[0] +
      (mesh.faceNormal[t * 3 + 1] ?? 0) * dir[1] +
      (mesh.faceNormal[t * 3 + 2] ?? 0) * dir[2];
    return d >= minDot && outermost - along(t) <= maxDepth;
  });
}

/** Centre of triangle `t` of a slot mesh. */
export function triangleCentre(mesh: SlotMesh, t: number): Vec3 {
  const o = t * 9;
  const pos = mesh.position;
  return [
    ((pos[o] ?? 0) + (pos[o + 3] ?? 0) + (pos[o + 6] ?? 0)) / 3,
    ((pos[o + 1] ?? 0) + (pos[o + 4] ?? 0) + (pos[o + 7] ?? 0)) / 3,
    ((pos[o + 2] ?? 0) + (pos[o + 5] ?? 0) + (pos[o + 8] ?? 0)) / 3,
  ];
}

/** Splits a slot mesh into the triangles for which `test(index)` is true and the rest. */
export function splitWhere(
  mesh: SlotMesh,
  test: (t: number) => boolean,
): { facing: SlotMesh; rest: SlotMesh } {
  const triangles = mesh.faceNormal.length / 3;
  const hit: boolean[] = [];
  let n = 0;
  for (let t = 0; t < triangles; t++) {
    const ok = test(t);
    hit.push(ok);
    if (ok) n++;
  }
  const make = (count: number): SlotMesh => ({
    position: new Float32Array(count * 9),
    normal: new Float32Array(count * 9),
    faceNormal: new Float32Array(count * 3),
    photo: new Float32Array(count * 3 * PHOTO_STRIDE),
  });
  const facing = make(n);
  const rest = make(triangles - n);
  let fi = 0;
  let ri = 0;
  for (let t = 0; t < triangles; t++) {
    const target = hit[t] ? facing : rest;
    const k = hit[t] ? fi++ : ri++;
    target.position.set(mesh.position.subarray(t * 9, t * 9 + 9), k * 9);
    target.normal.set(mesh.normal.subarray(t * 9, t * 9 + 9), k * 9);
    target.faceNormal.set(mesh.faceNormal.subarray(t * 3, t * 3 + 3), k * 3);
    const n = 3 * PHOTO_STRIDE;
    target.photo.set(mesh.photo.subarray(t * n, t * n + n), k * n);
  }
  return { facing, rest };
}

/** three.js loader so the file works with React Three Fiber's `useLoader`. */
export class MeshBinLoader extends Loader<MeshBin> {
  override load(
    url: string,
    onLoad: (data: MeshBin) => void,
    onProgress?: Parameters<FileLoader["load"]>[2],
    onError?: (err: unknown) => void,
  ): void {
    const file = new FileLoader(this.manager);
    file.setPath(this.path);
    file.setResponseType("arraybuffer");
    file.load(
      url,
      (data) => {
        try {
          onLoad(parseMeshBin(data as ArrayBuffer));
        } catch (err) {
          if (onError) onError(err);
          else throw err;
        }
      },
      onProgress,
      onError,
    );
  }
}
