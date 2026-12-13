import { Suspense, use, useEffect, useMemo, useRef, useState } from "react";
import type { Vec3 } from "./stlSegments";
import { Canvas, useThree } from "@react-three/fiber";
import {
  Bvh,
  ContactShadows,
  Environment,
  Grid,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useTranslation } from "react-i18next";
import type { BuildNodeRow } from "../../db/types";
import { currentLocale, nodeLabel } from "../../i18n";
import { InternalParts } from "./InternalParts";
import { CleanParts } from "./CleanParts";
import { GlbScooter } from "./GlbScooter";
import { localModelPromise } from "./localModel";
import { LOGO_GLOW, LOGO_GLOW_HEX, STL_LOGO_SPOTS } from "./logoGlow";
import { StlScooter } from "./StlScooter";
import { ViewerContext, type ViewerInteraction } from "./partContext";
import { isModelSlot, MODEL_SLOTS, type ModelSlot } from "./slots";

export type CameraView = "iso" | "side" | "front" | "top" | "rear";

/** Studio backdrop: mid grey-blue so the mostly black scooter stands out. */
const BACKDROP = "#4b5260";
const TARGET: [number, number, number] = [0, 0.64, 0];
const VIEWS: Record<CameraView, [number, number, number]> = {
  iso: [1.8, 1.25, 2.1],
  side: [0, 0.66, 2.9],
  front: [2.9, 0.7, 0],
  rear: [-2.9, 0.7, 0],
  top: [0.001, 2.9, 0.001],
};

interface Props {
  nodes: readonly BuildNodeRow[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  initialView?: CameraView;
  initialXray?: boolean;
  /** Custom start camera (preview/debugging): position and orbit target in metres. */
  initialCamera?: { position: Vec3; target: Vec3 } | undefined;
}

/** Remembers the logo light between app starts. */
const LOGO_GLOW_KEY = "g2garage.viewer.logoGlow";

export default function ScooterViewer({
  nodes,
  selectedNodeId,
  onSelectNode,
  initialView = "iso",
  initialXray = false,
  initialCamera,
}: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  // Julian's local GLB if it is on this PC, otherwise null → bundled model.
  const localModel = use(localModelPromise());
  const [logoGlow, setLogoGlow] = useState(() => localStorage.getItem(LOGO_GLOW_KEY) === "1");
  useEffect(() => {
    LOGO_GLOW.on.value = logoGlow ? 1 : 0;
    localStorage.setItem(LOGO_GLOW_KEY, logoGlow ? "1" : "0");
  }, [logoGlow]);
  const [hoveredSlot, setHoveredSlot] = useState<ModelSlot | null>(null);
  const [xray, setXray] = useState(initialXray);
  const [view, setView] = useState<CameraView>(initialView);
  const [viewVersion, setViewVersion] = useState(0);

  const bySlot = useMemo(() => new Map(nodes.map((n) => [n.slot_key, n])), [nodes]);
  const selectedSlotKey = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId)?.slot_key ?? null,
    [nodes, selectedNodeId],
  );
  const changedSlotKeys = useMemo(
    () =>
      new Set(
        nodes.filter((n) => n.status !== null && n.status !== "stock").map((n) => n.slot_key),
      ),
    [nodes],
  );

  const interaction: ViewerInteraction = useMemo(
    () => ({
      selectedSlotKey,
      changedSlotKeys,
      hoveredSlot,
      xray,
      logoGlow,
      onHover: setHoveredSlot,
      onSelect: (slot) => {
        const node = bySlot.get(slot);
        if (node) onSelectNode(node.id);
      },
    }),
    [selectedSlotKey, changedSlotKeys, hoveredSlot, xray, logoGlow, bySlot, onSelectNode],
  );

  const hoveredNode = hoveredSlot ? bySlot.get(hoveredSlot) : undefined;
  const selectedIsHidden =
    selectedSlotKey !== null &&
    isModelSlot(selectedSlotKey) &&
    MODEL_SLOTS[selectedSlotKey] === "internal";

  const chooseView = (v: CameraView) => {
    setView(v);
    setViewVersion((n) => n + 1);
  };

  return (
    <div className="relative h-full w-full" style={{ cursor: hoveredSlot ? "pointer" : "grab" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: VIEWS[initialView], fov: 35, near: 0.01, far: 50 }}
      >
        <color attach="background" args={[BACKDROP]} />
        <fog attach="fog" args={[BACKDROP, 5, 11]} />
        <Environment resolution={256} environmentIntensity={1.8}>
          {/* Soft studio: big ceiling panel, two side strips, warm rim from behind. */}
          <Lightformer
            intensity={2.2}
            position={[0, 4, 0]}
            rotation-x={Math.PI / 2}
            scale={[6, 3, 1]}
          />
          <Lightformer intensity={1.4} position={[0, 1, 4]} scale={[6, 1.5, 1]} />
          <Lightformer
            intensity={1.4}
            position={[0, 1, -4]}
            rotation-y={Math.PI}
            scale={[6, 1.5, 1]}
          />
          <Lightformer
            intensity={1.2}
            position={[4, 1.2, 0]}
            rotation-y={-Math.PI / 2}
            scale={[3, 1.2, 1]}
          />
          <Lightformer
            intensity={0.9}
            color="#ffd9b0"
            position={[-4, 1.5, 0]}
            rotation-y={Math.PI / 2}
            scale={[3, 1.2, 1]}
          />
        </Environment>
        <hemisphereLight args={["#f2f5ff", "#5a5d63", 1.1]} />
        {/* Fill from the camera side so dark parts (tyres, black frame) keep their shape. */}
        <directionalLight position={[-2, 2.5, 3]} intensity={0.9} />
        <directionalLight
          position={[2.5, 4, 2]}
          intensity={1.8}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.01}
        >
          <orthographicCamera attach="shadow-camera" args={[-1.2, 1.2, 1.6, -0.4, 0.1, 10]} />
        </directionalLight>
        <ViewerContext.Provider value={interaction}>
          <Suspense fallback={null}>
            <Bvh firstHitOnly>
              {localModel ? (
                <GlbScooter model={localModel} />
              ) : (
                <>
                  <StlScooter />
                  <CleanParts />
                  {logoGlow &&
                    STL_LOGO_SPOTS.map((p) => (
                      <pointLight
                        key={p[2]}
                        position={p}
                        color={LOGO_GLOW_HEX}
                        intensity={0.12}
                        distance={0.35}
                      />
                    ))}
                </>
              )}
              <InternalParts bundledExtras={!localModel} />
            </Bvh>
          </Suspense>
        </ViewerContext.Provider>
        <ContactShadows position={[0, 0.001, 0]} scale={3} blur={2.2} opacity={0.5} far={1.4} />
        <Grid
          position={[0, 0, 0]}
          args={[6, 6]}
          cellSize={0.1}
          cellColor="#4a505a"
          sectionSize={0.5}
          sectionColor="#5a616c"
          fadeDistance={6}
          infiniteGrid
        />
        <CameraRig
          view={view}
          version={viewVersion}
          custom={viewVersion === 0 ? initialCamera : undefined}
        />
      </Canvas>

      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3 text-xs">
        <div className="flex min-w-0 max-w-md flex-1 flex-col items-start gap-1">
          <span className="rounded bg-zinc-900/80 px-2 py-1 text-zinc-300">
            {t(localModel ? "viewer.localModelNote" : "viewer.estimateNote")}
          </span>
          {hoveredNode && (
            <span className="rounded bg-sky-900/80 px-2 py-1 text-sky-100">
              {nodeLabel(hoveredNode, locale)}
              {isModelSlot(hoveredNode.slot_key) &&
                MODEL_SLOTS[hoveredNode.slot_key] !== "model" && (
                  <span className="ml-1 text-sky-300">
                    ({t(`viewer.placement.${MODEL_SLOTS[hoveredNode.slot_key]}`)})
                  </span>
                )}
            </span>
          )}
          {selectedIsHidden && !xray && (
            <span className="rounded bg-amber-900/80 px-2 py-1 text-amber-100">
              {t("viewer.hiddenHint")}
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex shrink-0 flex-wrap justify-end gap-1">
          {(["iso", "side", "front", "rear", "top"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                chooseView(v);
              }}
              className={`rounded border px-2 py-1 ${view === v ? "border-sky-600 bg-sky-900 text-white" : "border-zinc-700 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800"}`}
            >
              {t(`viewer.view.${v}`)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setXray((x) => !x);
            }}
            className={`ml-2 rounded border px-2 py-1 ${xray ? "border-amber-600 bg-amber-900 text-white" : "border-zinc-700 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800"}`}
            title={t("viewer.xrayHint")}
          >
            {t("viewer.xray")}
          </button>
          <button
            type="button"
            onClick={() => {
              setLogoGlow((on) => !on);
            }}
            className={`rounded border px-2 py-1 ${logoGlow ? "border-purple-500 bg-purple-900 text-white" : "border-zinc-700 bg-zinc-900/80 text-zinc-300 hover:bg-zinc-800"}`}
            title={t("viewer.logoGlowHint")}
          >
            {t("viewer.logoGlow")}
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 flex gap-3 text-xs text-zinc-400">
        <span className="flex items-center gap-1">
          <i className="inline-block h-2 w-2 rounded-full bg-sky-500" />{" "}
          {t("viewer.legend.selected")}
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-2 w-2 rounded-full bg-orange-400" />{" "}
          {t("viewer.legend.changed")}
        </span>
      </div>
    </div>
  );
}

/** Moves the camera to a preset view whenever the user picks one. */
function CameraRig({
  view,
  version,
  custom,
}: {
  view: CameraView;
  version: number;
  custom: { position: Vec3; target: Vec3 } | undefined;
}) {
  const camera = useThree((s) => s.camera);
  const controls = useRef<OrbitControlsImpl>(null);
  useEffect(() => {
    camera.position.set(...(custom?.position ?? VIEWS[view]));
    controls.current?.target.set(...(custom?.target ?? TARGET));
    controls.current?.update();
  }, [camera, view, version, custom]);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={TARGET}
      enableDamping
      minDistance={0.4}
      maxDistance={6}
      maxPolarAngle={Math.PI / 2 - 0.02}
    />
  );
}
