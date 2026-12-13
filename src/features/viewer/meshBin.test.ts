import { describe, expect, it } from "vitest";
import {
  buildSlotMeshes,
  parseMeshBin,
  PHOTO_STRIDE,
  splitByFacing,
  vertexNormals,
} from "./meshBin";

function encode(positions: number[], indices: number[]): ArrayBuffer {
  const buf = new ArrayBuffer(12 + positions.length * 4 + indices.length * 4);
  const view = new DataView(buf);
  "G2M1".split("").forEach((ch, i) => {
    view.setUint8(i, ch.charCodeAt(0));
  });
  view.setUint32(4, positions.length / 3, true);
  view.setUint32(8, indices.length / 3, true);
  positions.forEach((v, i) => {
    view.setFloat32(12 + i * 4, v, true);
  });
  indices.forEach((v, i) => {
    view.setUint32(12 + positions.length * 4 + i * 4, v, true);
  });
  return buf;
}

// Two triangles forming a unit square in the z=0 plane, facing +z.
const SQUARE_POS = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
const SQUARE_IDX = [0, 1, 2, 0, 2, 3];

describe("parseMeshBin", () => {
  it("reads positions and indices", () => {
    const mesh = parseMeshBin(encode(SQUARE_POS, SQUARE_IDX));
    expect([...mesh.positions]).toEqual(SQUARE_POS);
    expect([...mesh.indices]).toEqual(SQUARE_IDX);
  });

  it("rejects other files", () => {
    expect(() => parseMeshBin(new ArrayBuffer(16))).toThrow(/G2M1/);
  });

  it("rejects truncated files", () => {
    expect(() => parseMeshBin(encode(SQUARE_POS, SQUARE_IDX).slice(0, 40))).toThrow(/truncated/);
  });
});

describe("vertexNormals", () => {
  it("points flat surfaces along their face normal", () => {
    const n = vertexNormals(new Float32Array(SQUARE_POS), new Uint32Array(SQUARE_IDX));
    for (let v = 0; v < 4; v++) expect([n[v * 3], n[v * 3 + 1], n[v * 3 + 2]]).toEqual([0, 0, 1]);
  });
});

describe("buildSlotMeshes", () => {
  const mesh = {
    positions: new Float32Array(SQUARE_POS),
    indices: new Uint32Array(SQUARE_IDX),
  };

  it("keeps triangles whole when all corners share a slot", () => {
    const parts = buildSlotMeshes(mesh, () => "chassis.deck");
    expect(parts.get("chassis.deck")?.position.length).toBe(18);
  });

  it("refines triangles at a border and keeps the total area", () => {
    const parts = buildSlotMeshes(mesh, (c) => (c[0] < 0.5 ? "chassis.deck" : "chassis.frame"));
    const area = (pos: Float32Array) => {
      let sum = 0;
      for (let o = 0; o < pos.length; o += 9) {
        const ux = (pos[o + 3] ?? 0) - (pos[o] ?? 0);
        const uy = (pos[o + 4] ?? 0) - (pos[o + 1] ?? 0);
        const vx = (pos[o + 6] ?? 0) - (pos[o] ?? 0);
        const vy = (pos[o + 7] ?? 0) - (pos[o + 1] ?? 0);
        sum += Math.abs(ux * vy - uy * vx) / 2;
      }
      return sum;
    };
    const deck = parts.get("chassis.deck")?.position ?? new Float32Array();
    const frame = parts.get("chassis.frame")?.position ?? new Float32Array();
    expect(area(deck) + area(frame)).toBeCloseTo(1, 5);
    // The border at x = 0.5 is followed closely: each side gets about half.
    expect(area(deck)).toBeGreaterThan(0.45);
    expect(area(deck)).toBeLessThan(0.55);
  });
});

describe("splitByFacing", () => {
  it("separates faces pointing one way", () => {
    const parts = buildSlotMeshes(
      { positions: new Float32Array(SQUARE_POS), indices: new Uint32Array(SQUARE_IDX) },
      () => "chassis.deck",
    );
    const deck = parts.get("chassis.deck");
    if (!deck) throw new Error("no deck");
    expect(splitByFacing(deck, [0, 0, 1], 0.9).facing.position.length).toBe(18);
    expect(splitByFacing(deck, [0, 0, -1], 0.9).facing.position.length).toBe(0);
  });
});

describe("photo projection data (G2M2)", () => {
  it("reads per-vertex photo coordinates and weights and carries them to the slot meshes", () => {
    const base = encode(SQUARE_POS, SQUARE_IDX);
    const uv = new Float32Array(4 * 4).map((_, i) => i / 16);
    const weight = new Uint8Array(4 * 3).fill(255);
    const buf = new Uint8Array(base.byteLength + uv.byteLength + weight.byteLength);
    buf.set(new Uint8Array(base), 0);
    buf.set(new TextEncoder().encode("G2M2"), 0);
    buf.set(new Uint8Array(uv.buffer), base.byteLength);
    buf.set(weight, base.byteLength + uv.byteLength);
    const mesh = parseMeshBin(buf.buffer);
    expect([...(mesh.photoUv ?? [])]).toEqual([...uv]);
    const deck = buildSlotMeshes(mesh, () => "chassis.deck").get("chassis.deck");
    // First corner of the first triangle is vertex 0: uv 0..3, weights 1, 1, 1.
    expect(
      [...(deck?.photo.subarray(0, PHOTO_STRIDE) ?? [])].map((v) => Number(v.toFixed(4))),
    ).toEqual([0, 0.0625, 0.125, 0.1875, 1, 1, 1]);
  });
});
