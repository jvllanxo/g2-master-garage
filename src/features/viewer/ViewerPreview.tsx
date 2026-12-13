import { useState } from "react";
import type { BuildNodeRow } from "../../db/types";
import ScooterViewer, { type CameraView } from "./ScooterViewer";

const VIEWS: readonly CameraView[] = ["iso", "side", "front", "rear", "top"];
import { MODEL_SLOTS } from "./slots";
import type { Vec3 } from "./stlSegments";

/**
 * Browser-only preview of the 3D model without the database, for quick visual checks:
 *   npm run dev  →  http://localhost:1420/?preview3d
 * Optional: &select=<slot_key> highlights a part, &view=side|front|rear|top, &xray,
 *   &cam=px,py,pz,tx,ty,tz sets a custom camera position and target.
 */
/** Part slots plus every parent prefix ("brakes", "brakes.front"), so groups can be selected too. */
function previewSlots(): string[] {
  const all = new Set<string>();
  for (const slot of Object.keys(MODEL_SLOTS)) {
    const parts = slot.split(".");
    for (let i = 1; i <= parts.length; i++) all.add(parts.slice(0, i).join("."));
  }
  return [...all];
}

const PREVIEW_NODES: BuildNodeRow[] = previewSlots().map((slot) => ({
  id: slot,
  parent_id: null,
  slot_key: slot,
  kind: slot in MODEL_SLOTS ? "part" : "system",
  name: slot,
  part_id: null,
  status: "stock",
  quantity: 1,
  sort_order: 0,
  part_name: null,
  category_key: null,
  spec_count: 0,
  to_verify_count: 0,
}));

/** Parses "&cam=px,py,pz,tx,ty,tz" into a camera position and target. */
function parseCamera(raw: string | null): { position: Vec3; target: Vec3 } | undefined {
  const n = raw?.split(",").map(Number) ?? [];
  if (n.length !== 6 || n.some((v) => !Number.isFinite(v))) return undefined;
  const [px = 0, py = 0, pz = 0, tx = 0, ty = 0, tz = 0] = n;
  return { position: [px, py, pz], target: [tx, ty, tz] };
}

export default function ViewerPreview() {
  const params = new URLSearchParams(window.location.search);
  const [selected, setSelected] = useState<string | null>(params.get("select"));
  return (
    <div className="h-full">
      <ScooterViewer
        nodes={PREVIEW_NODES}
        selectedNodeId={selected}
        onSelectNode={setSelected}
        initialView={VIEWS.find((v) => v === params.get("view")) ?? "iso"}
        initialXray={params.has("xray")}
        initialCamera={parseCamera(params.get("cam"))}
      />
    </div>
  );
}
