import { describe, expect, it } from "vitest";
import { isEstimatedNode, isLogoNode, nodeKey, normaliseName, slotForNode } from "./glbSlots";
import type { ModelSlot } from "./slots";

describe("normaliseName / nodeKey", () => {
  it("spells out umlauts and drops separators", () => {
    expect(normaliseName("Rücklicht_hinten")).toBe("ruecklichthinten");
  });
  it("reads <Group>_<id> names, with or without _geschaetzt", () => {
    expect(nodeKey("Bremsen_16685_geschaetzt")).toBe("bremsen_16685");
    expect(nodeKey("Logo_Links_16848")).toBeNull();
  });
});

describe("slotForNode with Julian's GLB node names", () => {
  // Centres are in app coordinates (x forward, z right); the table decides first.
  it.each<[string[], ModelSlot]>([
    [["Bremsen_16721", "Bremsen", "G2_Master"], "brakes.rear.rotor"],
    [["Bremsen_16940", "Bremsen", "G2_Master"], "brakes.front.rotor"],
    [["Bremsen_16722_geschaetzt", "Bremsen"], "brakes.front.caliper"],
    [["Vorderrad_16637", "Vorderrad"], "wheels.front_tire"],
    [["Hinterrad_16637", "Hinterrad"], "wheels.rear_tire"],
    [["Hinterachse_16846", "Hinterachse"], "suspension.rear"],
    [["Hinterachse_16817", "Hinterachse"], "electrics.lighting.rear_light"],
    [["Vorderachse_16712", "Vorderachse"], "drivetrain.front_motor.axle"],
    [["Lenkstange_16811_geschaetzt", "Lenkstange"], "electrics.lighting.front_light"],
    [["Cockpit_16750", "Cockpit"], "controls.brake_lever_left"],
    [["Cockpit_16735_geschaetzt", "Cockpit"], "controls.throttle"],
    [["Rahmen_16878", "Rahmen"], "chassis.frame"],
    [["Kabel_16770", "Kabel"], "electrics.wiring.cables"],
    [["Logo_Links_16848", "Logo_Links", "Deck"], "chassis.deck"],
  ])("%j", (path, slot) => {
    expect(slotForNode(path, [0, 0.5, 0])).toBe(slot);
  });

  it("falls back to keywords and position for other models", () => {
    expect(slotForNode(["Reifen"], [0.5, 0.12, 0])).toBe("wheels.front_tire");
    expect(slotForNode(["Reifen"], [-0.5, 0.12, 0])).toBe("wheels.rear_tire");
    expect(slotForNode(["Bremshebel_links"], [0.3, 1.3, -0.2])).toBe("controls.brake_lever_left");
    expect(slotForNode(["Unterlegscheibe"], [0, 0, 0])).toBe("chassis.screws");
    expect(slotForNode(["Mesh_1"], [0, 0, 0])).toBe("chassis.frame");
  });
});

describe("flags", () => {
  it("finds the logo and estimated nodes", () => {
    expect(isLogoNode(["Logo_Rechts_16859", "Logo_Rechts", "Deck"])).toBe(true);
    expect(isLogoNode(["Deck_16630", "Deck"])).toBe(false);
    expect(isEstimatedNode(["Cockpit_16764_geschaetzt"])).toBe(true);
  });
});
