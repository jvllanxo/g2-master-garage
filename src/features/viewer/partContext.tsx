import { createContext, useContext } from "react";
import type { Highlight, ModelSlot } from "./slots";

export interface ViewerInteraction {
  selectedSlotKey: string | null;
  changedSlotKeys: ReadonlySet<string>;
  hoveredSlot: ModelSlot | null;
  xray: boolean;
  /** KuKirin logo on the deck sides lights up. */
  logoGlow: boolean;
  onHover: (slot: ModelSlot | null) => void;
  onSelect: (slot: ModelSlot) => void;
}

export const ViewerContext = createContext<ViewerInteraction | null>(null);

export function useViewer(): ViewerInteraction {
  const ctx = useContext(ViewerContext);
  if (!ctx) throw new Error("useViewer must be used inside <ViewerContext.Provider>");
  return ctx;
}

export interface PartState {
  highlight: Highlight;
  hovered: boolean;
  xray: boolean;
}

export const PartStateContext = createContext<PartState>({
  highlight: "none",
  hovered: false,
  xray: false,
});
