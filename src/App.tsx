import { lazy, Suspense, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getSetting, listBuilds, listVehicles, loadBuildNodes } from "./db/repo";
import { openTauriDb } from "./db/tauriDb";
import { buildTree } from "./domain/tree";
import { useAppStore, useDb } from "./store/appStore";
import { useQuery } from "./store/useQuery";
import { DetailsPanel } from "./components/DetailsPanel";
import { PartsTree } from "./components/PartsTree";
import { TopBar } from "./components/TopBar";

// three.js is large: load the 3D view only when the workspace is shown.
const ScooterViewer = lazy(() => import("./features/viewer/ScooterViewer"));

export default function App() {
  const { t, i18n } = useTranslation();
  const load = useAppStore((s) => s.load);
  const setLoad = useAppStore((s) => s.setLoad);

  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) {
      setLoad({ kind: "error", message: t("app.tauriOnly") });
      return;
    }
    openTauriDb()
      .then(async (db) => {
        const language = await getSetting(db, "language");
        if (language === "de" || language === "en") await i18n.changeLanguage(language);
        setLoad({ kind: "ready", db });
      })
      .catch((error: unknown) => {
        setLoad({ kind: "error", message: `${t("app.dbError")} ${String(error)}` });
      });
  }, [setLoad, t, i18n]);

  if (load.kind === "loading") return <Centered>{t("app.loading")}</Centered>;
  if (load.kind === "error") return <Centered>{load.message}</Centered>;
  return <Workspace />;
}

function Workspace() {
  const { t } = useTranslation();
  const db = useDb();
  const {
    vehicleId,
    buildId,
    selectedNodeId,
    dataVersion,
    selectVehicle,
    selectBuild,
    selectNode,
  } = useAppStore();

  const vehicles = useQuery(() => listVehicles(db), [db]);
  const builds = useQuery(
    () => (vehicleId ? listBuilds(db, vehicleId) : Promise.resolve([])),
    [db, vehicleId],
  );
  const nodes = useQuery(
    () => (buildId ? loadBuildNodes(db, buildId) : Promise.resolve([])),
    [db, buildId, dataVersion],
  );

  // Pick the first vehicle and its stock build on start.
  useEffect(() => {
    if (vehicles.status === "ok" && vehicleId === null && vehicles.data[0])
      selectVehicle(vehicles.data[0].id);
  }, [vehicles, vehicleId, selectVehicle]);
  useEffect(() => {
    if (builds.status === "ok" && buildId === null && builds.data[0])
      selectBuild(builds.data[0].id);
  }, [builds, buildId, selectBuild]);

  const tree = useMemo(() => (nodes.status === "ok" ? buildTree(nodes.data) : []), [nodes]);
  const toVerifyTotal = tree.reduce((sum, n) => sum + n.toVerifyTotal, 0);
  const selectedRow =
    nodes.status === "ok" ? (nodes.data.find((n) => n.id === selectedNodeId) ?? null) : null;
  const vehicle =
    vehicles.status === "ok" ? (vehicles.data.find((v) => v.id === vehicleId) ?? null) : null;

  return (
    <div className="flex h-full flex-col">
      <TopBar
        vehicles={vehicles.status === "ok" ? vehicles.data : []}
        builds={builds.status === "ok" ? builds.data : []}
        toVerifyTotal={toVerifyTotal}
      />
      <main className="flex min-h-0 flex-1">
        <PartsTree roots={tree} />
        <section className="relative min-w-0 flex-1">
          {nodes.status === "error" ? (
            <Centered>
              <span className="text-red-400">{nodes.error}</span>
            </Centered>
          ) : (
            <Suspense fallback={<Centered>{t("viewer.loading")}</Centered>}>
              <ScooterViewer
                nodes={nodes.status === "ok" ? nodes.data : []}
                selectedNodeId={selectedNodeId}
                onSelectNode={selectNode}
              />
            </Suspense>
          )}
        </section>
        <DetailsPanel node={selectedRow} vehicle={vehicle} />
      </main>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center p-8 text-center text-zinc-400">
      {children}
    </div>
  );
}
