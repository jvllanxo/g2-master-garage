/**
 * Which tree slots the 3D model draws and how sure we are about where they sit.
 *   model     – cut out of Julian's STL model of the scooter
 *   estimated – region in the STL or position on the scooter is a guess
 *   internal  – inside the deck or hub; drawn so it can be clicked (use X-ray)
 *   external  – not mounted on the scooter (e.g. the charger), drawn beside it
 */
export type Placement = "model" | "estimated" | "internal" | "external";

export const MODEL_SLOTS = {
  "drivetrain.front_motor.hub_motor": "model",
  "drivetrain.front_motor.hall_sensors": "internal",
  "drivetrain.front_motor.phase_wires": "internal",
  "drivetrain.front_motor.axle": "model",
  "drivetrain.front_motor.bearings": "internal",
  "drivetrain.rear_motor.hub_motor": "model",
  "drivetrain.rear_motor.hall_sensors": "internal",
  "drivetrain.rear_motor.phase_wires": "internal",
  "drivetrain.rear_motor.axle": "model",
  "drivetrain.rear_motor.bearings": "internal",
  "drivetrain.drive_mode_switch": "estimated",
  "energy.battery.pack": "internal",
  "energy.battery.cells": "internal",
  "energy.battery.bms": "internal",
  "energy.charging.charger": "external",
  "energy.charging.port": "estimated",
  "electrics.controllers.front": "internal",
  "electrics.controllers.rear": "internal",
  "electrics.lighting.front_light": "model",
  "electrics.lighting.rear_light": "estimated",
  "electrics.lighting.horn": "estimated",
  "electrics.wiring.harness": "internal",
  "electrics.wiring.cables": "estimated",
  "controls.display": "model",
  "controls.throttle": "model",
  "controls.brake_lever_left": "model",
  "controls.brake_lever_right": "model",
  "wheels.front_tire": "model",
  "wheels.rear_tire": "model",
  "brakes.front.rotor": "estimated",
  "brakes.front.caliper": "estimated",
  "brakes.front.pads": "internal",
  "brakes.rear.rotor": "model",
  "brakes.rear.caliper": "estimated",
  "brakes.rear.pads": "internal",
  "suspension.front": "model",
  "suspension.rear": "estimated",
  "chassis.frame": "model",
  "chassis.stem.stem": "model",
  "chassis.stem.folding_lock": "model",
  "chassis.deck": "model",
  "chassis.fenders.front": "model",
  "chassis.fenders.rear": "model",
  "chassis.screws": "estimated",
} as const satisfies Record<string, Placement>;

export type ModelSlot = keyof typeof MODEL_SLOTS;

export function isModelSlot(slotKey: string): slotKey is ModelSlot {
  return Object.hasOwn(MODEL_SLOTS, slotKey);
}

/** True if `slotKey` is `ancestor` itself or lies below it ("brakes" contains "brakes.front.rotor"). */
export function slotWithin(slotKey: string, ancestor: string): boolean {
  return slotKey === ancestor || slotKey.startsWith(`${ancestor}.`);
}

export type Highlight = "selected" | "changed" | "none";

/**
 * How a 3D part is coloured. Selection wins over "changed vs stock".
 * Selecting a system (e.g. "brakes") highlights every part inside it.
 */
export function highlightFor(
  slotKey: string,
  selectedSlotKey: string | null,
  changedSlotKeys: ReadonlySet<string>,
): Highlight {
  if (selectedSlotKey !== null && slotWithin(slotKey, selectedSlotKey)) return "selected";
  if (changedSlotKeys.has(slotKey)) return "changed";
  return "none";
}
