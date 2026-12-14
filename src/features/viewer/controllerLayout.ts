/**
 * Layout of the stock KuKirin G2 Master dual-motor controller (Lenzod, "C version",
 * label date 202501), rebuilt from Julian's top-down photo.
 *
 * Nothing here is a measured or published dimension (no seller lists one). Scale comes
 * from the signal headers, assumed to be 3.0 mm pitch (Micro-Fit style, to verify):
 * that gives ~13.9 px/mm in the 1920 × 2560 photo and a board of about 93 × 97 mm.
 * It also fits 16 mm capacitors (a common 470 µF / 100 V size) and a ~9 mm EC5 barrel.
 * Heights are guesses from the angled photos. One ruler measurement of the board
 * would fix the scale of everything here.
 *
 * Frame, in millimetres, with the photo lying flat:
 *   u = across the board, + = right in the photo (front-drive plug side)
 *   v = along the board,  + = up in the photo (power plugs), − = signal headers
 *   h = height above the bottom of the aluminium tray
 */

/** One axis-aligned box: centre (u, v), bottom h0, size du × dv × dh. */
export interface BoxSpec {
  u: number;
  v: number;
  h0: number;
  du: number;
  dv: number;
  dh: number;
}

export const TRAY = { du: 96, dv: 100, wall: 1.5, height: 10 } as const;
/** Base plate under the tray; it sticks out at both ends as slotted mounting flanges. */
export const PLATE = { du: 76, dv: 110, thickness: 1.5 } as const;
export const FLANGE_SLOTS: { u: number; v: number; du: number; dv: number }[] = [-1, 1].flatMap(
  (end) => [-19, 19].map((u) => ({ u, v: end * 51.5, du: 32, dv: 4 })),
);

export const PCB = { du: 92, dv: 96, h0: 4, thickness: 1.6 } as const;
export const PCB_TOP = PCB.h0 + PCB.thickness;

/** Power MOSFETs (TO-263 style) along both long edges, under the cover edge. */
export const MOSFETS: BoxSpec[] = [-39.5, 39.5].flatMap((u) =>
  [43, 33, 23].map((v) => ({ u, v, h0: PCB_TOP, du: 9, dv: 9, dh: 4.5 })),
);

/** Clear acrylic cover over the power section, with the GND tab below it. */
export const COVER: BoxSpec[] = [
  { u: 0, v: 33, h0: PCB_TOP, du: 59.5, dv: 33, dh: 6.5 },
  { u: 0, v: 11.4, h0: PCB_TOP, du: 24.5, dv: 10.5, dh: 6.5 },
];
export const COVER_TOP = PCB_TOP + 6.5;
/** Black bus plate seen through the cover. */
export const BUS_PLATE = { v: 33, du: 51, dv: 30 } as const;

/** The 8 screws visible on the cover. */
export const COVER_SCREWS: [number, number][] = [
  [-26, 39.7],
  [-26, 31.3],
  [-26, 20],
  [26, 39.7],
  [26, 31.3],
  [26, 20],
  [-7.5, 12.5],
  [7.5, 12.5],
];

/** Yellow 3-pin motor plugs: left = rear drive (后驱), right = front drive (前驱). */
export const MOTOR_PLUGS = [
  { side: "rear" as const, u: -16.2, v: 33.3 },
  { side: "front" as const, u: 16.2, v: 33.3 },
];
export const MOTOR_PLUG = { du: 11.5, dv: 19.4, dh: 16, pinPitch: 6.1 } as const;

/** Blue 2-pole battery input (EC5 style, marked BAT), two barrels in a row. */
export const BAT_PLUG = { u: 0, v: [44.2, 31.9] as const, diameter: 9.2, dh: 19 } as const;

/** 4 × 470 µF / 100 V bus capacitors, standing; the left pair carries a white band label. */
export const BULK_CAPS: { u: number; v: number; banded: boolean }[] = [
  { u: -37.8, v: 9.4, banded: true },
  { u: -19.4, v: 9.4, banded: true },
  { u: 19.4, v: 9.4, banded: false },
  { u: 36.8, v: 9.4, banded: false },
];
export const BULK_CAP = { diameter: 16, height: 31.5 } as const;

/** Small electrolytics: 2 × 22 µF / 100 V and 1 × 330 µF / 16 V (values from the photo print). */
export const SMALL_CAPS: { u: number; v: number; diameter: number; height: number }[] = [
  { u: 36.8, v: -12, diameter: 8, height: 11.5 },
  { u: -38.9, v: -28.4, diameter: 8, height: 11.5 },
  { u: 39.5, v: -30.5, diameter: 6.3, height: 8 },
];

/** "101" power inductor next to the small caps. */
export const INDUCTOR: BoxSpec = { u: 33.7, v: -23.3, h0: PCB_TOP, du: 10, dv: 10, dh: 5 };

/** ICs (driver chips and the MCU), as seen around the serial sticker. */
export const CHIPS: BoxSpec[] = [
  { u: -18, v: -3.5, h0: PCB_TOP, du: 8, dv: 4.5, dh: 1.6 },
  { u: -7, v: -3.5, h0: PCB_TOP, du: 8, dv: 4.5, dh: 1.6 },
  { u: 5, v: -3.5, h0: PCB_TOP, du: 10, dv: 4.5, dh: 1.6 },
  { u: -24, v: -10, h0: PCB_TOP, du: 5.5, dv: 5.5, dh: 1.2 },
  { u: 19.5, v: -10.5, h0: PCB_TOP, du: 5.5, dv: 3.5, dh: 1.2 },
  { u: -1, v: -20, h0: PCB_TOP, du: 10.5, dv: 10.5, dh: 1.4 },
];

/** White serial/firmware sticker with QR code (lies on top of the MCU). */
export const STICKER: BoxSpec = { u: -1, v: -20, h0: PCB_TOP + 1.4, du: 27.4, dv: 13.7, dh: 0.3 };

/**
 * Signal headers (3.0 mm pitch assumed): 2×12 main, 2×3 rear drive (后驱),
 * 2×3 front drive (前驱), 2×4 lights (灯控).
 */
export const HEADERS: { u: number; cols: number; label: string }[] = [
  { u: -22.2, cols: 12, label: "main" },
  { u: 7.8, cols: 3, label: "rear" },
  { u: 21.8, cols: 3, label: "front" },
  { u: 37.2, cols: 4, label: "lights" },
];
/** Housing width = cols × pitch + extra (walls and latches). */
export const HEADER = { v: -41.6, pitch: 3, extra: 4.2, dv: 10.8, dh: 10 } as const;

/** Where the controller sits in the deck (app metres). Position is an estimate. */
export const CONTROLLER_POSE = {
  position: [0.215, 0.163, 0] as [number, number, number],
  /**
   * No rotation: u runs along the scooter (front-drive plug towards the front wheel)
   * and the long side v runs across the deck, so the board fits in front of the pack.
   */
  rotationY: 0,
} as const;
