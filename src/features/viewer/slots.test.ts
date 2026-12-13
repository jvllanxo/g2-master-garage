import { describe, expect, it } from "vitest";
import { createTestDb } from "../../test/nodeSqliteDb";
import { loadBuildNodes } from "../../db/repo";
import { highlightFor, isModelSlot, MODEL_SLOTS, slotWithin } from "./slots";

describe("3D model slot coverage", () => {
  it("draws every part slot of the stock build, and nothing else", async () => {
    const { db } = createTestDb();
    const rows = await loadBuildNodes(db, "build-stock");
    const partSlots = rows
      .filter((r) => r.kind === "part")
      .map((r) => r.slot_key)
      .sort();
    expect(Object.keys(MODEL_SLOTS).sort()).toEqual(partSlots);
  });

  it("recognises model slots", () => {
    expect(isModelSlot("wheels.front_tire")).toBe(true);
    expect(isModelSlot("wheels")).toBe(false);
    expect(isModelSlot("toString")).toBe(false);
  });
});

describe("slotWithin", () => {
  it("matches the slot itself and its descendants only", () => {
    expect(slotWithin("brakes.front.rotor", "brakes")).toBe(true);
    expect(slotWithin("brakes.front.rotor", "brakes.front")).toBe(true);
    expect(slotWithin("brakes.front", "brakes.front")).toBe(true);
    expect(slotWithin("brakes.frontier", "brakes.front")).toBe(false);
    expect(slotWithin("brakes", "brakes.front")).toBe(false);
  });
});

describe("highlightFor", () => {
  const changed = new Set(["controls.display"]);
  it("highlights a selected system's parts", () => {
    expect(highlightFor("brakes.rear.pads", "brakes", changed)).toBe("selected");
  });
  it("marks changed parts when not selected", () => {
    expect(highlightFor("controls.display", "brakes", changed)).toBe("changed");
    expect(highlightFor("controls.display", null, changed)).toBe("changed");
  });
  it("prefers selection over changed", () => {
    expect(highlightFor("controls.display", "controls", changed)).toBe("selected");
  });
  it("returns none otherwise", () => {
    expect(highlightFor("wheels.front_tire", null, new Set())).toBe("none");
  });
});
