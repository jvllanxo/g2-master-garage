import { COLORS } from "./colors";
import type { ModelSlot } from "./slots";

export interface Look {
  color: string;
  metalness?: number;
  roughness?: number;
  shell?: boolean;
  glow?: number;
}

/** Materials per slot; the STL itself has no colours. Values follow the product photos. */
export const LOOKS: Partial<Record<ModelSlot, Look>> = {
  "chassis.frame": { color: COLORS.frame, metalness: 0.2, roughness: 0.62, shell: true },
  "chassis.deck": { color: "#1a1b1d", roughness: 0.92, shell: true },
  "chassis.fenders.front": { color: COLORS.frame, metalness: 0.1, roughness: 0.6, shell: true },
  "chassis.fenders.rear": { color: COLORS.frame, metalness: 0.1, roughness: 0.6, shell: true },
  "chassis.stem.stem": { color: COLORS.frame, metalness: 0.2, roughness: 0.62 },
  "chassis.stem.folding_lock": { color: "#3d4046", metalness: 0.7, roughness: 0.32 },
  "wheels.front_tire": { color: COLORS.rubber, roughness: 0.9 },
  "wheels.rear_tire": { color: COLORS.rubber, roughness: 0.9 },
  "drivetrain.front_motor.hub_motor": {
    color: COLORS.frameDark,
    metalness: 0.35,
    roughness: 0.4,
    shell: true,
  },
  "drivetrain.rear_motor.hub_motor": {
    color: COLORS.frameDark,
    metalness: 0.35,
    roughness: 0.4,
    shell: true,
  },
  "drivetrain.front_motor.axle": { color: COLORS.metal, metalness: 0.9, roughness: 0.25 },
  "drivetrain.rear_motor.axle": { color: COLORS.metal, metalness: 0.9, roughness: 0.25 },
  "brakes.front.rotor": { color: COLORS.metal, metalness: 0.95, roughness: 0.22 },
  "brakes.rear.rotor": { color: COLORS.metal, metalness: 0.95, roughness: 0.22 },
  "brakes.front.caliper": { color: "#2b2d31", metalness: 0.7, roughness: 0.35 },
  "brakes.rear.caliper": { color: "#2b2d31", metalness: 0.7, roughness: 0.35 },
  "suspension.front": { color: COLORS.orange, metalness: 0.35, roughness: 0.35 },
  // Estimated location: plain frame colour, the photo paints the visible spring.
  "suspension.rear": { color: COLORS.frameDark, metalness: 0.3, roughness: 0.5 },
  "controls.display": { color: "#202226", metalness: 0.3, roughness: 0.5 },
  "controls.throttle": { color: COLORS.frameDark, roughness: 0.6 },
  "controls.brake_lever_left": { color: COLORS.steel, metalness: 0.8, roughness: 0.3 },
  "controls.brake_lever_right": { color: COLORS.steel, metalness: 0.8, roughness: 0.3 },
  "electrics.lighting.front_light": { color: "#2a2c30", metalness: 0.6, roughness: 0.35 },
  "electrics.lighting.rear_light": { color: "#202125", metalness: 0.3, roughness: 0.4 },
  "electrics.wiring.cables": { color: "#121212", roughness: 0.7 },
  "energy.charging.port": { color: "#2a2c30", metalness: 0.6 },
};

export const DEFAULT_LOOK: Look = { color: COLORS.frame };
