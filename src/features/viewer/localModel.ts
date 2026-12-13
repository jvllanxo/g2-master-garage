import { invoke } from "@tauri-apps/api/core";
import {
  Box3,
  BufferGeometry,
  Color,
  Matrix4,
  Mesh,
  type Material,
  type Object3D,
  Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { isEstimatedNode, isLogoNode, slotForNode } from "./glbSlots";
import type { ModelSlot } from "./slots";
import type { Vec3 } from "./stlSegments";

/**
 * Julian's locally assembled GLB model. It may only be used on his own PC, so it
 * is never part of the (public) repository:
 * - in the app: %APPDATA%\dev.g2garage.desktop\models\g2-master.glb (read by the
 *   Rust command `read_local_model`)
 * - in the browser preview: public/local-models/g2-master.glb (gitignored)
 * If the file is missing the viewer uses the bundled STL-based model.
 */
export const LOCAL_PREVIEW_URL = "/local-models/g2-master.glb";

export interface LocalPart {
  slot: ModelSlot;
  name: string;
  geometry: BufferGeometry;
  /** Colour from the GLB material (the model is coloured part by part); null if it has none. */
  color: string | null;
  logo: boolean;
  estimated: boolean;
}

export interface LocalModel {
  parts: LocalPart[];
}

/** glTF files start with the ASCII magic "glTF". */
export function isGlb(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const v = new DataView(buffer);
  return v.getUint32(0, true) === 0x46546c67;
}

async function readBytes(): Promise<ArrayBuffer | null> {
  if ("__TAURI_INTERNALS__" in globalThis) {
    try {
      const data = await invoke<ArrayBuffer | number[]>("read_local_model");
      return data instanceof ArrayBuffer ? data : new Uint8Array(data).buffer;
    } catch {
      return null; // file missing: use the bundled model
    }
  }
  try {
    const response = await fetch(LOCAL_PREVIEW_URL);
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    return isGlb(buffer) ? buffer : null; // the dev server answers missing files with index.html
  } catch {
    return null;
  }
}

/**
 * GLB axes (metres, Y up, front = +Z) to app axes (x forward, y up, z = rider's right):
 * app.x = glb.z, app.y = glb.y, app.z = −glb.x. A proper rotation, no mirroring.
 */
export const GLB_TO_APP = new Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1);

/** Names from a node up to the root, e.g. ["Bremsscheibe_hinten", "Bremsen", "G2_Master"]. */
function namePath(object: Object3D): string[] {
  const names: string[] = [];
  for (let o: Object3D | null = object; o; o = o.parent) if (o.name) names.push(o.name);
  return names;
}

function materialColor(material: Material | Material[]): string | null {
  const m = Array.isArray(material) ? material[0] : material;
  const color = (m as { color?: Color } | undefined)?.color;
  if (!color) return null;
  return `#${color.getHexString()}`;
}

export async function parseLocalModel(buffer: ArrayBuffer): Promise<LocalModel> {
  const gltf = await new GLTFLoader().parseAsync(buffer, "");
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof Mesh) meshes.push(o as Mesh);
  });

  const geometries = meshes.map((mesh) => {
    const g = mesh.geometry.clone();
    g.applyMatrix4(new Matrix4().multiplyMatrices(GLB_TO_APP, mesh.matrixWorld));
    return g;
  });

  // Centre front/back and left/right, stand on the ground (y = 0).
  const box = new Box3();
  for (const g of geometries) {
    g.computeBoundingBox();
    if (g.boundingBox) box.union(g.boundingBox);
  }
  const shift = new Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);

  const parts = meshes.map((mesh, i): LocalPart => {
    const g = geometries[i] as BufferGeometry;
    g.translate(shift.x, shift.y, shift.z);
    g.computeBoundingBox();
    if (!g.hasAttribute("normal")) g.computeVertexNormals();
    g.computeBoundingSphere();
    const c = g.boundingBox?.getCenter(new Vector3()) ?? new Vector3();
    const centre: Vec3 = [c.x, c.y, c.z];
    const path = namePath(mesh);
    return {
      slot: slotForNode(path, centre),
      name: mesh.name,
      geometry: g,
      color: materialColor(mesh.material),
      logo: isLogoNode(path),
      estimated: isEstimatedNode(path),
    };
  });
  return { parts };
}

let cached: Promise<LocalModel | null> | null = null;

/** Loads the local model once per session; resolves to null when it is not there. */
export function localModelPromise(): Promise<LocalModel | null> {
  cached ??= readBytes().then(async (bytes) => {
    if (!bytes) return null;
    try {
      return await parseLocalModel(bytes);
    } catch (err) {
      console.error("Local G2 model could not be read, using the bundled model", err);
      return null;
    }
  });
  return cached;
}
