/**
 * Which tree slots the 3D model draws and how sure we are about where they sit.
 *   photo     – shape and position taken from product photos
 *   estimated – visible on the scooter, but position or size is a guess
 *   internal  – inside the deck or hub; drawn so it can be clicked (use X-ray)
 *   external  – not mounted on the scooter (e.g. the charger), drawn beside it
 */
export type Placement = "photo" | "estimated" | "internal" | "external";

export const MODEL_SLOTS = {
  "drivetrain.front_motor.hub_motor": "photo",
  "drivetrain.front_motor.hall_sensors": "internal",
  "drivetrain.front_motor.phase_wires": "estimated",
  "drivetrain.front_motor.axle": "photo",
  "drivetrain.front_motor.bearings": "internal",
  "drivetrain.rear_motor.hub_motor": "photo",
  "drivetrain.rear_motor.hall_sensors": "internal",
  "drivetrain.rear_motor.phase_wires": "estimated",
  "drivetrain.rear_motor.axle": "photo",
  "drivetrain.rear_motor.bearings": "internal",
  "drivetrain.drive_mode_switch": "estimated",
  "energy.battery.pack": "internal",
  "energy.battery.cells": "internal",
  "energy.battery.bms": "internal",
  "energy.charging.charger": "external",
  "energy.charging.port": "estimated",
  "electrics.controllers.front": "internal",
  "electrics.controllers.rear": "internal",
  "electrics.lighting.front_light": "photo",
  "electrics.lighting.rear_light": "photo",
  "electrics.lighting.horn": "estimated",
  "electrics.wiring.harness": "internal",
  "electrics.wiring.cables": "photo",
  "controls.display": "photo",
  "controls.throttle": "photo",
  "controls.brake_lever_left": "photo",
  "controls.brake_lever_right": "photo",
  "wheels.front_tire": "photo",
  "wheels.rear_tire": "photo",
  "brakes.front.rotor": "photo",
  "brakes.front.caliper": "photo",
  "brakes.front.pads": "internal",
  "brakes.rear.rotor": "photo",
  "brakes.rear.caliper": "photo",
  "brakes.rear.pads": "internal",
  "suspension.front": "photo",
  "suspension.rear": "photo",
  "chassis.frame": "photo",
  "chassis.stem.stem": "photo",
  "chassis.stem.folding_lock": "photo",
  "chassis.deck": "photo",
  "chassis.fenders.front": "photo",
  "chassis.fenders.rear": "photo",
  "chassis.screws": "photo",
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
