import { create } from "zustand";
import type { Db } from "../db/types";

export type LoadState =
  { kind: "loading" } | { kind: "ready"; db: Db } | { kind: "error"; message: string };

interface AppState {
  load: LoadState;
  vehicleId: string | null;
  buildId: string | null;
  selectedNodeId: string | null;
  /** Bumped after every write so views reload their data. */
  dataVersion: number;
  setLoad: (load: LoadState) => void;
  selectVehicle: (vehicleId: string | null) => void;
  selectBuild: (buildId: string | null) => void;
  selectNode: (nodeId: string | null) => void;
  dataChanged: () => void;
}

export const useAppStore = create<AppState>()((set) => ({
  load: { kind: "loading" },
  vehicleId: null,
  buildId: null,
  selectedNodeId: null,
  dataVersion: 0,
  setLoad: (load) => {
    set({ load });
  },
  selectVehicle: (vehicleId) => {
    set({ vehicleId, buildId: null, selectedNodeId: null });
  },
  selectBuild: (buildId) => {
    set({ buildId, selectedNodeId: null });
  },
  selectNode: (selectedNodeId) => {
    set({ selectedNodeId });
  },
  dataChanged: () => {
    set((s) => ({ dataVersion: s.dataVersion + 1 }));
  },
}));

/** The open database. Only call this from components rendered after loading finished. */
export function useDb(): Db {
  const load = useAppStore((s) => s.load);
  if (load.kind !== "ready") throw new Error("Database is not ready");
  return load.db;
}
