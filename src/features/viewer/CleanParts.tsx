import {
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import { COLORS } from "./colors";
import { Mat } from "./materials";
import { Part } from "./primitives";
import {
  caliperSpot,
  DISC_R,
  FRONT_CALIPER_ANGLE,
  FRONT_DISC_Z,
  FX,
  FY,
  REAR_CALIPER_ANGLE,
  REAR_DISC_Z,
  RX,
  RY,
} from "./cleanPartsLayout";
import type { Vec3 } from "./stlSegments";

/**
 * Clean, exactly built replacements for parts that came out messy in the STL
 * (brake discs, calipers, shocks, headlight). Positions and sizes are measured
 * on the STL and on Julian's product photos; they are estimates for the picture,
 * not part specs.
 *
 * Measured:
 * - Rear brake disc on the left (photos), plane z ≈ −0.063 (STL flat faces).
 *   Front disc on the right side (right-side product photo).
 * - Disc diameter ≈ 0.56 × tyre diameter in the side photos → ≈ 140 mm.
 * - Front shock: STL coil centre (0.393, 0.259), vertical, 0.193–0.334 m, coil radius ≈ 22 mm.
 * - Rear shock: side photo, under the rear foot rest at x ≈ −0.34, y ≈ 0.19–0.26.
 * - Headlight: STL x 0.471–0.544, y 0.411–0.497, |z| < 0.03.
 */

/* ---------- brake disc ---------- */

const DISC_INNER = 0.047; // inner edge of the braking ring
const DISC_HUB = 0.022; // carrier ring with the bolts
const DISC_THICK = 0.0018;

function discGeometry(): BufferGeometry {
  const waves = 18;
  const outer = new Shape();
  const steps = 360;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Wavy ("petal") edge like the stock disc.
    const r = DISC_R - 0.0028 * (0.5 - 0.5 * Math.cos(a * waves));
    if (i === 0) outer.moveTo(r * Math.cos(a), r * Math.sin(a));
    else outer.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  // Centre hole.
  const centre = new Path();
  centre.absarc(0, 0, DISC_HUB - 0.008, 0, Math.PI * 2, true);
  outer.holes.push(centre);
  // Five windows between carrier and braking ring, leaving curved spokes.
  const windows = 5;
  for (let w = 0; w < windows; w++) {
    const a0 = (w / windows) * Math.PI * 2 + 0.18;
    const a1 = a0 + (Math.PI * 2) / windows - 0.5;
    const win = new Path();
    const r0 = DISC_HUB + 0.004;
    const r1 = DISC_INNER - 0.003;
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      if (i === 0) win.moveTo(r1 * Math.cos(a), r1 * Math.sin(a));
      else win.lineTo(r1 * Math.cos(a), r1 * Math.sin(a));
    }
    for (let i = n; i >= 0; i--) {
      // Inner edge is shifted, so the spokes curve.
      const a = a0 + 0.25 + ((a1 - a0 - 0.1) * i) / n;
      win.lineTo(r0 * Math.cos(a), r0 * Math.sin(a));
    }
    win.closePath();
    outer.holes.push(win);
  }
  // Two staggered rings of cooling holes in the braking surface.
  const rings = [
    { r: DISC_INNER + 0.007, count: 30, offset: 0 },
    { r: DISC_INNER + 0.015, count: 30, offset: Math.PI / 30 },
  ];
  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const a = ring.offset + (i / ring.count) * Math.PI * 2;
      const h = new Path();
      h.absarc(ring.r * Math.cos(a), ring.r * Math.sin(a), 0.0019, 0, Math.PI * 2, true);
      outer.holes.push(h);
    }
  }
  // Bolt holes in the carrier.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const h = new Path();
    h.absarc(DISC_HUB * Math.cos(a), DISC_HUB * Math.sin(a), 0.0026, 0, Math.PI * 2, true);
    outer.holes.push(h);
  }
  const g = new ExtrudeGeometry(outer, {
    depth: DISC_THICK,
    bevelEnabled: true,
    bevelThickness: 0.0003,
    bevelSize: 0.0003,
    bevelSegments: 1,
    curveSegments: 10,
  });
  g.translate(0, 0, -DISC_THICK / 2);
  return g;
}

const DISC = discGeometry();
const DISC_BOLT = new CylinderGeometry(0.0034, 0.0034, 0.004, 6);
const BOLT_ANGLES = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);

function BrakeDisc({ centre }: { centre: Vec3 }) {
  return (
    <group position={centre}>
      <mesh geometry={DISC} castShadow receiveShadow>
        <Mat color="#c9ccd1" metalness={0.9} roughness={0.32} doubleSide />
      </mesh>
      {BOLT_ANGLES.map((a) => (
        <mesh
          key={a}
          geometry={DISC_BOLT}
          position={[DISC_HUB * Math.cos(a), DISC_HUB * Math.sin(a), 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <Mat color="#1d1e20" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- caliper (mechanical, cable operated as in the photos) ---------- */

function caliperGeometry(): BufferGeometry {
  // Side profile of the caliper body, extruded across the disc.
  const s = new Shape();
  s.moveTo(-0.022, -0.012);
  s.lineTo(0.02, -0.012);
  s.quadraticCurveTo(0.028, -0.012, 0.028, -0.004);
  s.lineTo(0.026, 0.012);
  s.quadraticCurveTo(0.024, 0.018, 0.016, 0.018);
  s.lineTo(-0.016, 0.018);
  s.quadraticCurveTo(-0.026, 0.018, -0.026, 0.008);
  s.lineTo(-0.026, -0.006);
  s.quadraticCurveTo(-0.026, -0.012, -0.022, -0.012);
  const g = new ExtrudeGeometry(s, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 8,
  });
  g.translate(0, 0, -0.013);
  return g;
}

const CALIPER = caliperGeometry();
const CALIPER_ARM = new CylinderGeometry(0.003, 0.003, 0.03, 8);
const CALIPER_BOLT = new CylinderGeometry(0.0045, 0.0045, 0.004, 6);

/** Caliper straddling the disc at `angle` (radians from +x) around the axle. */
function Caliper({
  axle,
  z,
  angle,
}: {
  axle: readonly [number, number];
  z: number;
  angle: number;
}) {
  return (
    <group position={caliperSpot(axle, z, angle)} rotation={[0, 0, angle - Math.PI / 2]}>
      <mesh geometry={CALIPER} castShadow>
        <Mat color="#17181a" metalness={0.55} roughness={0.38} />
      </mesh>
      {[-0.012, 0.012].map((x) => (
        <mesh
          key={x}
          geometry={CALIPER_BOLT}
          position={[x, 0.004, Math.sign(z) * 0.016]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <Mat color="#8e9298" metalness={0.85} roughness={0.3} />
        </mesh>
      ))}
      {/* Cable lever on the outside. */}
      <mesh
        geometry={CALIPER_ARM}
        position={[0.012, 0.03, Math.sign(z) * 0.016]}
        rotation={[0, 0, -0.5]}
      >
        <Mat color="#17181a" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

/* ---------- coil-over shock ---------- */

function coilGeometry(length: number, radius: number, wire: number, turns: number): BufferGeometry {
  const pts: Vector3[] = [];
  const steps = turns * 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    // Closed (flat) end coils like a real spring.
    const ease = t < 0.06 ? t * 0.6 : t > 0.94 ? 1 - (1 - t) * 0.6 : 0.036 + (t - 0.06) * 1.083;
    pts.push(new Vector3(radius * Math.cos(a), ease * length - length / 2, radius * Math.sin(a)));
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), steps * 2, wire, 10, false);
}

interface ShockSpec {
  bottom: Vec3;
  top: Vec3;
  coilRadius: number;
}

const FRONT_SHOCK: ShockSpec = {
  bottom: [0.396, 0.193, 0],
  top: [0.39, 0.334, 0],
  coilRadius: 0.019,
};
const REAR_SHOCK: ShockSpec = {
  bottom: [-0.343, 0.186, 0],
  top: [-0.343, 0.268, 0],
  coilRadius: 0.018,
};

function shockParts(spec: ShockSpec) {
  const [bx, by, bz] = spec.bottom;
  const [tx, ty, tz] = spec.top;
  const length = Math.hypot(tx - bx, ty - by, tz - bz);
  const tilt = Math.atan2(-(tx - bx), ty - by);
  return {
    centre: [(bx + tx) / 2, (by + ty) / 2, (bz + tz) / 2] as Vec3,
    tilt,
    coil: coilGeometry(length * 0.72, spec.coilRadius, 0.0032, 7),
    body: new CylinderGeometry(0.011, 0.011, length * 0.55, 20),
    rod: new CylinderGeometry(0.0045, 0.0045, length * 0.5, 12),
    collar: new CylinderGeometry(spec.coilRadius + 0.005, spec.coilRadius + 0.005, 0.006, 24),
    eye: new TorusGeometry(0.0065, 0.0028, 8, 16),
    length,
  };
}

const SHOCKS = [
  { slot: "suspension.front" as const, parts: shockParts(FRONT_SHOCK) },
  { slot: "suspension.rear" as const, parts: shockParts(REAR_SHOCK) },
];

function Shock({ parts }: { parts: ReturnType<typeof shockParts> }) {
  const half = parts.length / 2;
  return (
    <group position={parts.centre} rotation={[0, 0, parts.tilt]}>
      <mesh geometry={parts.coil} castShadow>
        <Mat color={COLORS.orange} metalness={0.25} roughness={0.38} />
      </mesh>
      <mesh geometry={parts.body} position={[0, -half * 0.3, 0]} castShadow>
        <Mat color="#1a1b1d" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh geometry={parts.rod} position={[0, half * 0.4, 0]}>
        <Mat color="#d5d8dc" metalness={0.95} roughness={0.15} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={parts.collar} position={[0, s * half * 0.74, 0]}>
          <Mat color="#1a1b1d" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`eye${String(s)}`} geometry={parts.eye} position={[0, s * (half - 0.005), 0]}>
          <Mat color="#1a1b1d" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- headlight (finned round lamp with four LEDs, as in the photo) ---------- */

const LAMP_CENTRE: Vec3 = [0.508, 0.454, 0];
const LAMP_R = 0.029;
const LAMP_BODY = new CylinderGeometry(LAMP_R * 0.86, LAMP_R * 0.8, 0.038, 32);
const LAMP_FIN = new CylinderGeometry(LAMP_R, LAMP_R, 0.0022, 32);
const LAMP_BEZEL = new TorusGeometry(LAMP_R * 0.93, 0.0028, 10, 40);
const LAMP_LENS = new CylinderGeometry(LAMP_R * 0.9, LAMP_R * 0.9, 0.002, 32);
const LAMP_LED = new CylinderGeometry(0.0085, 0.0085, 0.003, 20);
const FIN_OFFSETS = [-0.014, -0.009, -0.004, 0.001, 0.006];
const LED_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0.0105],
  [0, -0.0105],
  [0.0105, 0],
  [-0.0105, 0],
];

function Headlight() {
  // Lamp axis along +x: cylinders are built along y, so rotate by −90° about z.
  return (
    <group position={LAMP_CENTRE} rotation={[0, 0, -Math.PI / 2]}>
      <mesh geometry={LAMP_BODY} castShadow>
        <Mat color="#141516" metalness={0.5} roughness={0.45} />
      </mesh>
      {FIN_OFFSETS.map((y) => (
        <mesh key={y} geometry={LAMP_FIN} position={[0, y, 0]}>
          <Mat color="#141516" metalness={0.5} roughness={0.45} />
        </mesh>
      ))}
      <mesh geometry={LAMP_BEZEL} position={[0, 0.019, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <Mat color="#7b7f85" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh geometry={LAMP_LENS} position={[0, 0.0185, 0]}>
        <Mat color="#dfe3e8" metalness={0.2} roughness={0.08} />
      </mesh>
      {LED_OFFSETS.map(([x, z]) => (
        <mesh key={`${String(x)}${String(z)}`} geometry={LAMP_LED} position={[x, 0.0195, z]}>
          <Mat color="#f6f8ff" roughness={0.2} glow={0.55} />
        </mesh>
      ))}
    </group>
  );
}

export function CleanParts() {
  return (
    <group>
      <Part slot="brakes.rear.rotor">
        <BrakeDisc centre={[RX, RY, REAR_DISC_Z]} />
      </Part>
      <Part slot="brakes.front.rotor">
        <BrakeDisc centre={[FX, FY, FRONT_DISC_Z]} />
      </Part>
      <Part slot="brakes.rear.caliper">
        <Caliper axle={[RX, RY]} z={REAR_DISC_Z} angle={REAR_CALIPER_ANGLE} />
      </Part>
      <Part slot="brakes.front.caliper">
        <Caliper axle={[FX, FY]} z={FRONT_DISC_Z} angle={FRONT_CALIPER_ANGLE} />
      </Part>
      {SHOCKS.map(({ slot, parts }) => (
        <Part key={slot} slot={slot}>
          <Shock parts={parts} />
        </Part>
      ))}
      <Part slot="electrics.lighting.front_light">
        <Headlight />
      </Part>
    </group>
  );
}
