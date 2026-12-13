import type { ModelSlot } from "./slots";
import type { Vec3 } from "./stlSegments";

/**
 * Maps the parts of Julian's locally assembled GLB model to parts-tree slots.
 *
 * The GLB has named nodes in groups (Vorderrad, Hinterrad, Bremsen, Vorderachse,
 * Hinterachse, Deck, Rahmen, Lenkstange, Cockpit, Kabel). A node is matched by
 * keywords in its own name and its parents' names (German and English), then by
 * its group. Front or rear comes from the name ("vorne", "hinten", ...) or, if the
 * name does not say, from where the part sits (x > 0 is the front half).
 */

/** Lower case, umlauts and ß spelled out, separators removed, so "Rücklicht_hinten" → "ruecklichthinten". */
export function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss")
    .replace(/[^a-z0-9]/g, "");
}

type End = "front" | "rear";

function endOf(text: string, centre: Vec3): End {
  if (/(vorn|vorder|front)/.test(text)) return "front";
  if (/(hint|heck|rear|back)/.test(text)) return "rear";
  return centre[0] >= 0 ? "front" : "rear";
}

function sideOf(text: string, centre: Vec3): "left" | "right" {
  if (/(links|left)/.test(text)) return "left";
  if (/(rechts|right)/.test(text)) return "right";
  return centre[2] >= 0 ? "right" : "left";
}

type Rule = readonly [pattern: RegExp, slot: (end: End, text: string, centre: Vec3) => ModelSlot];

/** First matching rule wins, so more specific words come first. */
const RULES: readonly Rule[] = [
  [/(logo|schriftzug)/, () => "chassis.deck"],
  [/(schraube|screw|bolt|unterleg|washer)/, () => "chassis.screws"],
  [/(ruecklicht|bremslicht|taillight|rearlight|blinker)/, () => "electrics.lighting.rear_light"],
  [
    /(bremsscheibe|scheibe|disc|disk|rotor)/,
    (e) => (e === "front" ? "brakes.front.rotor" : "brakes.rear.rotor"),
  ],
  [
    /(bremssattel|sattel|caliper|zange)/,
    (e) => (e === "front" ? "brakes.front.caliper" : "brakes.rear.caliper"),
  ],
  [/(belag|pad)/, (e) => (e === "front" ? "brakes.front.pads" : "brakes.rear.pads")],
  [
    /(bremshebel|hebel|lever)/,
    (_e, t, c) =>
      sideOf(t, c) === "left" ? "controls.brake_lever_left" : "controls.brake_lever_right",
  ],
  [
    /(feder|daempfer|stossdaempfer|shock|spring|federbein)/,
    (e) => (e === "front" ? "suspension.front" : "suspension.rear"),
  ],
  [
    /(reifen|mantel|tire|tyre|schlauch)/,
    (e) => (e === "front" ? "wheels.front_tire" : "wheels.rear_tire"),
  ],
  [
    /(felge|nabe|motor|hub|rim)/,
    (e) => (e === "front" ? "drivetrain.front_motor.hub_motor" : "drivetrain.rear_motor.hub_motor"),
  ],
  [
    /(achsmutter|mutter|achse|axle|nut)/,
    (e) => (e === "front" ? "drivetrain.front_motor.axle" : "drivetrain.rear_motor.axle"),
  ],
  [
    /(kotfluegel|schutzblech|fender|mudguard)/,
    (e) => (e === "front" ? "chassis.fenders.front" : "chassis.fenders.rear"),
  ],
  [/(scheinwerfer|headlight|frontlicht|lampe)/, () => "electrics.lighting.front_light"],
  [/(hupe|horn|klingel)/, () => "electrics.lighting.horn"],
  [/(display|tacho|cockpit|anzeige)/, () => "controls.display"],
  [/(gasgriff|daumengas|gas|throttle)/, () => "controls.throttle"],
  [/(modusschalter|schalter|switch)/, () => "drivetrain.drive_mode_switch"],
  [/(klapp|fold|verschluss|lock|spannhebel)/, () => "chassis.stem.folding_lock"],
  [/(ladebuchse|ladeport|charg)/, () => "energy.charging.port"],
  [/(kabel|cable|leitung|wire)/, () => "electrics.wiring.cables"],
  [/(trittbrett|deck|board|gummimatte)/, () => "chassis.deck"],
  [/(lenkstange|lenker|stem|griff|grip|handlebar|vorbau)/, () => "chassis.stem.stem"],
];

/** Group defaults when no keyword matched. Group names are only matched here. */
const GROUPS: readonly Rule[] = [
  [/^(vorderachse|hinterachse|rahmen|g2master)$/, () => "chassis.frame"],
  [/^logo(links|rechts)$/, () => "chassis.deck"],
  [/^vorderrad$/, () => "drivetrain.front_motor.hub_motor"],
  [/^hinterrad$/, () => "drivetrain.rear_motor.hub_motor"],
  [/^bremsen$/, (e) => (e === "front" ? "brakes.front.caliper" : "brakes.rear.caliper")],
  [/^deck$/, () => "chassis.deck"],
  [/^lenkstange$/, () => "chassis.stem.stem"],
  [/^cockpit$/, () => "controls.display"],
  [/^kabel$/, () => "electrics.wiring.cables"],
];

/**
 * Exact assignment for Julian's GLB (node names "<Group>_<id>", optionally
 * "_geschaetzt"), from the node map the assembling session wrote
 * (glb-node-map.txt in the project files, 177 parts). Groups not listed here
 * (Rahmen, Kabel, Logo_*) and unknown ids fall back to the keyword and group rules.
 * Note: the GLB's X axis is the rider's left, so the rear disc sits at +X (left)
 * and the front disc at −X (right), as on the product photos.
 */
const NODE_TABLE: Record<string, Partial<Record<ModelSlot, readonly number[]>>> = {
  Vorderrad: {
    "wheels.front_tire": [16637, 16655],
    "drivetrain.front_motor.hub_motor": [16642, 16605, 16639, 16935, 16698, 16683],
  },
  Hinterrad: {
    "wheels.rear_tire": [16637, 16655],
    "drivetrain.rear_motor.hub_motor": [16642, 16602, 16604, 16692, 16675, 16802],
  },
  Bremsen: {
    "brakes.rear.rotor": [16721],
    "brakes.front.rotor": [16940],
    "brakes.rear.caliper": [16685, 16673],
    "brakes.front.caliper": [16722, 16700],
  },
  Hinterachse: {
    "chassis.frame": [
      16697, 16679, 16670, 16663, 16687, 16688, 16662, 16681, 16677, 16672, 16955, 16638, 16956,
      16958, 16892,
    ],
    "drivetrain.rear_motor.axle": [16690, 16678],
    "suspension.rear": [16841, 16842, 16846, 16849, 16854, 16855, 16825],
    "chassis.fenders.rear": [16609, 16612, 16598, 16597, 16619, 16596],
    "electrics.lighting.rear_light": [16817],
  },
  Vorderachse: {
    "chassis.frame": [16861, 16723, 16656, 16716, 16708, 16719, 16686, 16705, 16710, 16709],
    "drivetrain.front_motor.axle": [16712, 16713],
    "suspension.front": [16786, 16792, 16796, 16793, 16801, 16807, 100002],
    "chassis.fenders.front": [16520],
  },
  Deck: {
    "chassis.frame": [16653, 16647, 16978, 16651, 16652, 16643, 16648, 16645, 16872, 16971],
    "chassis.deck": [16630, 16625, 16952, 16941, 16933],
  },
  Lenkstange: {
    "chassis.frame": [17008],
    "chassis.stem.folding_lock": [16830, 16819, 16820],
    "chassis.stem.stem": [16798, 16845, 16775, 16661, 16783, 16785, 16788, 16791],
    "electrics.lighting.front_light": [16992, 16813, 16809, 16816, 16811],
  },
  Cockpit: {
    "chassis.stem.stem": [16900, 16628, 16756, 16769, 16781, 16776],
    "controls.display": [16768, 16773, 16765, 16764, 16777],
    "controls.brake_lever_left": [16750, 16753],
    "controls.brake_lever_right": [16760, 16754],
    "controls.throttle": [16735, 16728],
    "drivetrain.drive_mode_switch": [16739, 16732, 16730, 16733, 16731, 16734, 16729, 16725],
    "electrics.lighting.horn": [
      16751, 16743, 16747, 16741, 16742, 16737, 16738, 16749, 16740, 16736,
    ],
  },
};

const NODE_SLOTS: ReadonlyMap<string, ModelSlot> = new Map(
  Object.entries(NODE_TABLE).flatMap(([group, slots]) =>
    Object.entries(slots).flatMap(([slot, ids]) =>
      ids.map((id): [string, ModelSlot] => [
        `${normaliseName(group)}_${String(id)}`,
        slot as ModelSlot,
      ]),
    ),
  ),
);

/** "Bremsen_16721_geschaetzt" → "bremsen_16721"; null if the name has no "<Group>_<id>" form. */
export function nodeKey(name: string): string | null {
  const m = /^([A-Za-zÄÖÜäöüß]+)_(\d+)/.exec(name);
  return m ? `${normaliseName(m[1] ?? "")}_${m[2] ?? ""}` : null;
}

const GROUP_NAMES = new Set([
  "g2master",
  "vorderrad",
  "hinterrad",
  "bremsen",
  "vorderachse",
  "hinterachse",
  "deck",
  "rahmen",
  "lenkstange",
  "cockpit",
  "kabel",
  "logolinks",
  "logorechts",
]);

/**
 * Slot for a mesh, given its own name first and then its parents' names up to
 * the root (e.g. ["Bremsscheibe_hinten", "Bremsen", "G2_Master"]) and the centre
 * of its bounding box in app coordinates.
 */
export function slotForNode(path: readonly string[], centre: Vec3): ModelSlot {
  for (const raw of path) {
    const key = nodeKey(raw);
    const slot = key ? NODE_SLOTS.get(key) : undefined;
    if (slot) return slot;
  }
  const names = path.map(normaliseName);
  const all = names.join(" ");
  const end = endOf(all, centre);
  for (const name of names) {
    if (GROUP_NAMES.has(name)) continue;
    for (const [pattern, slot] of RULES) if (pattern.test(name)) return slot(end, all, centre);
  }
  for (const name of names) {
    for (const [pattern, slot] of GROUPS) if (pattern.test(name)) return slot(end, all, centre);
  }
  return "chassis.frame";
}

/** The KuKirin logo on the deck sides, which can light up. */
export function isLogoNode(path: readonly string[]): boolean {
  return path.some((n) => /(logo|schriftzug)/.test(normaliseName(n)));
}

/** Nodes whose position was estimated when the model was assembled ("…_geschaetzt"). */
export function isEstimatedNode(path: readonly string[]): boolean {
  return path.some((n) => normaliseName(n).includes("geschaetzt"));
}
