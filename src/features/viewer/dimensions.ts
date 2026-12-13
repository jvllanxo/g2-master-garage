/**
 * Official G2 Master dimensions in metres (still "to verify").
 *
 * Sources:
 *   [manual]   https://manuals.plus/m/27c44b263cfbd7b3e8f4a0ba9e59053f49201db19fb2ea316aadd8e65fc9227a
 *              unfolded 1260 × 595 × 1315 mm, folded 1260 × 595 × 595 mm
 *   [retailer] https://innercityscooters.com/collections/all/products/kukirin-g2-master-2025-model-electric-scooter
 *              same sizes, deck 550 × 190 mm
 *
 * The 3D model (Julian's STL) is scaled so its length matches OVERALL_LENGTH.
 * After scaling it measures about 1353 mm high and 700 mm across the handlebar,
 * so the STL is 3 % taller and 18 % wider than the official numbers.
 */
export const OVERALL_LENGTH = 1.26;
export const OVERALL_WIDTH = 0.595;
export const OVERALL_HEIGHT = 1.315;
export const DECK_PLATE_LENGTH = 0.55;
export const DECK_PLATE_WIDTH = 0.19;
