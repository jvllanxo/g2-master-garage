/**
 * Dimensions used to build the G2 Master 3D model, in metres.
 *
 * Coordinate system: x = forward (front wheel at +x), y = up (ground at 0),
 * z = sideways (rider's right at +z). Origin: on the ground, midway between the axles.
 *
 * Every number is tagged:
 *   OFFICIAL  – published by KuKirin or a retailer (still "to verify", sources below)
 *   DERIVED   – calculated from official numbers
 *   ESTIMATE  – measured from product photos; proportions only, NOT a spec
 *
 * Sources:
 *   [manual]   https://manuals.plus/m/27c44b263cfbd7b3e8f4a0ba9e59053f49201db19fb2ea316aadd8e65fc9227a
 *              unfolded 1260 × 595 × 1315 mm, folded 1260 × 595 × 595 mm
 *   [retailer] https://innercityscooters.com/collections/all/products/kukirin-g2-master-2025-model-electric-scooter
 *              same unfolded/folded size, deck 550 × 190 mm
 *   [photo]    side-view product photo: tyre diameter 150 px ≈ 250 mm, scale ≈ 1.67 mm/px.
 *              The photo-based wheelbase (≈ 998 mm) and height (≈ 1315 mm) agree with the official size.
 */

// OFFICIAL [manual] [retailer]
export const OVERALL_LENGTH = 1.26;
export const OVERALL_WIDTH = 0.595; // handlebar width
export const OVERALL_HEIGHT = 1.315;
export const DECK_PLATE_LENGTH = 0.55; // [retailer]
export const DECK_PLATE_WIDTH = 0.19; // [retailer]

// ESTIMATE [photo]: 10" tyre, outside diameter and width
export const TIRE_DIAMETER = 0.255;
export const TIRE_WIDTH = 0.076;
export const TIRE_RADIUS = TIRE_DIAMETER / 2;

// DERIVED: wheelbase = overall length − one tyre diameter (≈ 1.005 m; photo says ≈ 0.998 m)
export const WHEELBASE = OVERALL_LENGTH - TIRE_DIAMETER;
export const FRONT_AXLE: Vec3 = [WHEELBASE / 2, TIRE_RADIUS, 0];
export const REAR_AXLE: Vec3 = [-WHEELBASE / 2, TIRE_RADIUS, 0];

// ESTIMATE [photo]: hub motor shell inside the tyre
export const HUB_RADIUS = 0.082;
export const HUB_WIDTH = 0.07;
export const ROTOR_RADIUS = 0.07; // rotor size unknown; drawn to look right only
export const ROTOR_OFFSET_Z = -0.052; // brake side (left)

// ESTIMATE [photo]: deck housing (battery compartment) seen from the side
export const DECK_BODY = {
  front: 0.248,
  rear: -0.27,
  bottom: 0.142,
  top: 0.262,
  width: 0.215,
} as const;

// ESTIMATE [photo]: steering head (bottom of stem) and stem top (handlebar clamp)
export const STEM_BOTTOM: Vec3 = [0.39, 0.41, 0];
export const STEM_TOP: Vec3 = [0.273, 1.245, 0];
export const STEM_RADIUS = 0.024;

// ESTIMATE [photo]: front suspension link and spring
export const FRONT_ARM_PIVOT: Vec3 = [0.35, 0.28, 0];
export const FRONT_SPRING_TOP: Vec3 = [0.37, 0.39, 0];
export const FRONT_SPRING_BOTTOM: Vec3 = [0.415, 0.215, 0];

// ESTIMATE [photo]: rear swing arm, spring and raised foot plate
export const REAR_ARM_PIVOT: Vec3 = [-0.27, 0.175, 0];
export const REAR_SPRING_TOP: Vec3 = [-0.345, 0.3, 0];
export const REAR_SPRING_BOTTOM: Vec3 = [-0.36, 0.17, 0];
export const FOOT_PLATE = { front: -0.25, rear: -0.405, y: 0.305 } as const;

// ESTIMATE [photo]: lights and folding lock
export const HEADLIGHT: Vec3 = [0.47, 0.43, 0];
export const FOLDING_LOCK: Vec3 = [0.43, 0.53, 0];
export const TAIL_LIGHT: Vec3 = [-0.628, 0.22, 0];

// ESTIMATE [photo]: kickstand on the left side
export const KICKSTAND_PIVOT: Vec3 = [0.16, 0.15, -0.09];

export type Vec3 = [number, number, number];

/** Point at fraction t (0..1) along the stem axis. */
export function alongStem(t: number): Vec3 {
  return [
    STEM_BOTTOM[0] + (STEM_TOP[0] - STEM_BOTTOM[0]) * t,
    STEM_BOTTOM[1] + (STEM_TOP[1] - STEM_BOTTOM[1]) * t,
    0,
  ];
}

/** Stem tilt from vertical in radians (top leans towards the rear). */
export const STEM_TILT = Math.atan2(STEM_BOTTOM[0] - STEM_TOP[0], STEM_TOP[1] - STEM_BOTTOM[1]);
