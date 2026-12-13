import { useMemo } from "react";
import { Instance, Instances } from "@react-three/drei";
import {
  alongStem,
  DECK_BODY,
  DECK_PLATE_LENGTH,
  DECK_PLATE_WIDTH,
  FOLDING_LOCK,
  FOOT_PLATE,
  FRONT_ARM_PIVOT,
  FRONT_AXLE,
  FRONT_SPRING_BOTTOM,
  FRONT_SPRING_TOP,
  HEADLIGHT,
  HUB_RADIUS,
  HUB_WIDTH,
  KICKSTAND_PIVOT,
  OVERALL_WIDTH,
  REAR_ARM_PIVOT,
  REAR_AXLE,
  REAR_SPRING_BOTTOM,
  REAR_SPRING_TOP,
  ROTOR_OFFSET_Z,
  ROTOR_RADIUS,
  STEM_BOTTOM,
  STEM_RADIUS,
  STEM_TILT,
  STEM_TOP,
  TAIL_LIGHT,
  TIRE_RADIUS,
  TIRE_WIDTH,
  type Vec3,
} from "./dimensions";
import { arcPoints } from "./geometry";
import { COLORS, Mat } from "./materials";
import { Bolt, Cable, Part, Profile, Rod, Spring } from "./primitives";

/**
 * Procedural 3D model of the KuKirin G2 Master, built from one group per tree slot.
 * Shapes follow the product photos; see dimensions.ts for what is official and
 * what is only an estimate.
 */
export function ScooterModel() {
  return (
    <group>
      <Wheel side="front" />
      <Wheel side="rear" />
      <Frame />
      <Deck />
      <Suspension />
      <Fenders />
      <StemAndBars />
      <Controls />
      <Lights />
      <Wiring />
      <Energy />
      <Controllers />
      <Screws />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Wheels, hub motors and brakes
// ---------------------------------------------------------------------------

const TREAD_BLOCKS = 36;

function Wheel({ side }: { side: "front" | "rear" }) {
  const axle = side === "front" ? FRONT_AXLE : REAR_AXLE;
  const motor = side === "front" ? "drivetrain.front_motor" : "drivetrain.rear_motor";
  const brakes = side === "front" ? "brakes.front" : "brakes.rear";
  // Caliper sits on the swing arm side of the rotor: behind-up at the front, in front-up at the rear.
  const caliperAngle = ((side === "front" ? 115 : 65) * Math.PI) / 180;
  const caliperPos: Vec3 = [
    axle[0] + Math.cos(caliperAngle) * (ROTOR_RADIUS - 0.008),
    axle[1] + Math.sin(caliperAngle) * (ROTOR_RADIUS - 0.008),
    ROTOR_OFFSET_Z,
  ];
  const torusRadius = TIRE_RADIUS - TIRE_WIDTH / 2;

  const blocks = useMemo(() => {
    const list: { position: Vec3; rotation: Vec3 }[] = [];
    for (let i = 0; i < TREAD_BLOCKS; i++) {
      for (const row of [-1, 1] as const) {
        const a = ((i + (row === 1 ? 0.5 : 0)) / TREAD_BLOCKS) * Math.PI * 2;
        const r = TIRE_RADIUS - 0.004;
        list.push({
          position: [Math.cos(a) * r, Math.sin(a) * r, row * 0.017],
          rotation: [0, 0, a],
        });
      }
    }
    return list;
  }, []);

  return (
    <group position={axle}>
      <Part slot={side === "front" ? "wheels.front_tire" : "wheels.rear_tire"}>
        <mesh castShadow receiveShadow scale={[1, 1, 0.9]}>
          <torusGeometry args={[torusRadius, TIRE_WIDTH / 2, 20, 64]} />
          <Mat color={COLORS.rubber} roughness={0.95} />
        </mesh>
        <Instances limit={TREAD_BLOCKS * 2} castShadow>
          <boxGeometry args={[0.014, 0.019, 0.026]} />
          <Mat color={COLORS.rubber} roughness={0.95} />
          {blocks.map((b, i) => (
            <Instance key={i} position={b.position} rotation={b.rotation} />
          ))}
        </Instances>
      </Part>

      <Part slot={`${motor}.hub_motor` as const}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[HUB_RADIUS, HUB_RADIUS, HUB_WIDTH, 40]} />
          <Mat color={COLORS.frameDark} metalness={0.4} roughness={0.5} shell />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, 0, (s * HUB_WIDTH) / 2]}>
            {Array.from({ length: 6 }, (_, i) => (
              <mesh key={i} rotation={[0, 0, (i * Math.PI) / 3]} position={[0, 0, s * 0.002]}>
                <boxGeometry args={[HUB_RADIUS * 1.6, 0.008, 0.004]} />
                <Mat color="#33363b" metalness={0.5} roughness={0.4} />
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, s * 0.003]}>
              <cylinderGeometry args={[0.026, 0.026, 0.006, 24]} />
              <Mat color={COLORS.steel} metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        ))}
      </Part>

      <Part slot={`${motor}.axle` as const}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.15, 16]} />
          <Mat color={COLORS.metal} metalness={0.8} roughness={0.25} />
        </mesh>
      </Part>

      <Part slot={`${motor}.bearings` as const}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, s * 0.026]}>
            <torusGeometry args={[0.015, 0.004, 10, 24]} />
            <Mat color={COLORS.metal} metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </Part>

      <Part slot={`${motor}.hall_sensors` as const}>
        <mesh position={[0, 0.032, 0.012]}>
          <boxGeometry args={[0.018, 0.008, 0.012]} />
          <Mat color={COLORS.internal} />
        </mesh>
      </Part>

      <Part slot={`${brakes}.rotor` as const}>
        <group position={[0, 0, ROTOR_OFFSET_Z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[ROTOR_RADIUS, ROTOR_RADIUS, 0.0025, 48]} />
            <Mat color={COLORS.metal} metalness={0.85} roughness={0.3} />
          </mesh>
          {Array.from({ length: 20 }, (_, i) => {
            const a = (i / 20) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.056, 0, Math.sin(a) * 0.056]}>
                <cylinderGeometry args={[0.0035, 0.0035, 0.003, 8]} />
                <Mat color="#3a3d42" />
              </mesh>
            );
          })}
          <mesh>
            <cylinderGeometry args={[0.034, 0.034, 0.004, 24]} />
            <Mat color={COLORS.orange} metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      </Part>

      <Part slot={`${brakes}.caliper` as const}>
        <mesh
          position={[caliperPos[0] - axle[0], caliperPos[1] - axle[1], ROTOR_OFFSET_Z]}
          rotation={[0, 0, caliperAngle]}
          castShadow
        >
          <boxGeometry args={[0.032, 0.05, 0.026]} />
          <Mat color={COLORS.frameDark} metalness={0.5} roughness={0.4} />
        </mesh>
      </Part>

      <Part slot={`${brakes}.pads` as const}>
        {[-1, 1].map((s) => (
          <mesh
            key={s}
            position={[
              caliperPos[0] - axle[0],
              caliperPos[1] - axle[1],
              ROTOR_OFFSET_Z + s * 0.004,
            ]}
            rotation={[0, 0, caliperAngle]}
          >
            <boxGeometry args={[0.014, 0.034, 0.003]} />
            <Mat color={COLORS.internal} />
          </mesh>
        ))}
      </Part>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Frame: deck housing, neck, swing arms, foot plate, kickstand
// ---------------------------------------------------------------------------

/** Outline of a flat arm plate between two points, with chamfered ends. */
function armOutline(a: Vec3, b: Vec3, width: number, overhang = 0.02): [number, number][] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy * (width / 2);
  const ny = ux * (width / 2);
  const ax = a[0] - ux * overhang;
  const ay = a[1] - uy * overhang;
  const bx = b[0] + ux * overhang;
  const by = b[1] + uy * overhang;
  const c = 0.4; // chamfer fraction of half width
  return [
    [ax + nx * c - ux * 0.01, ay + ny * c - uy * 0.01],
    [ax + nx, ay + ny],
    [bx + nx, by + ny],
    [bx + nx * c + ux * 0.01, by + ny * c + uy * 0.01],
    [bx - nx * c + ux * 0.01, by - ny * c + uy * 0.01],
    [bx - nx, by - ny],
    [ax - nx, ay - ny],
    [ax - nx * c - ux * 0.01, ay - ny * c - uy * 0.01],
  ];
}

const DECK_PROFILE: [number, number][] = [
  [DECK_BODY.front, DECK_BODY.top],
  [DECK_BODY.front + 0.014, DECK_BODY.top - 0.045],
  [DECK_BODY.front - 0.02, DECK_BODY.bottom],
  [DECK_BODY.rear + 0.025, DECK_BODY.bottom],
  [DECK_BODY.rear, DECK_BODY.bottom + 0.035],
  [DECK_BODY.rear, DECK_BODY.top],
];

const NECK_PROFILE: [number, number][] = [
  [0.19, DECK_BODY.top],
  [0.29, DECK_BODY.top],
  [0.4, 0.37],
  [0.425, 0.45],
  [0.37, 0.475],
  [0.335, 0.41],
  [0.26, 0.31],
  [0.19, 0.29],
];

function Frame() {
  const frontArm = armOutline(FRONT_ARM_PIVOT, FRONT_AXLE, 0.05);
  const rearArm = armOutline(REAR_ARM_PIVOT, REAR_AXLE, 0.055, 0.03);
  const reflector = (a: Vec3, b: Vec3, t: number): Vec3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    0,
  ];
  const frontRefl = reflector(FRONT_ARM_PIVOT, FRONT_AXLE, 0.55);
  const rearRefl = reflector(REAR_ARM_PIVOT, REAR_AXLE, 0.45);
  const plateX = (FOOT_PLATE.front + FOOT_PLATE.rear) / 2;

  return (
    <Part slot="chassis.frame">
      {/* Deck housing (battery compartment) */}
      <Profile
        points={DECK_PROFILE}
        depth={DECK_BODY.width}
        color={COLORS.frame}
        bevel={0.01}
        shell
      />
      {/* Orange accent lines and lower vents on both sides */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[-0.01, DECK_BODY.top - 0.025, s * (DECK_BODY.width / 2 + 0.001)]}>
            <boxGeometry args={[0.36, 0.004, 0.002]} />
            <Mat color={COLORS.orange} />
          </mesh>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh
              key={i}
              position={[
                -0.17 + i * 0.012,
                DECK_BODY.bottom + 0.03,
                s * (DECK_BODY.width / 2 + 0.001),
              ]}
            >
              <boxGeometry args={[0.005, 0.03, 0.002]} />
              <Mat color="#101113" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Neck: side plates plus the main tube up to the steering head */}
      {[-1, 1].map((s) => (
        <Profile
          key={s}
          points={NECK_PROFILE}
          depth={0.014}
          z={s * 0.045}
          color={COLORS.frame}
          bevel={0.003}
        />
      ))}
      <Rod from={[0.22, 0.24, 0]} to={STEM_BOTTOM} radius={0.03} color={COLORS.frameDark} />
      <Rod from={alongStem(-0.06)} to={alongStem(0.11)} radius={0.034} color={COLORS.frame} />

      {/* Front suspension link arms with orange reflectors */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Profile
            points={frontArm}
            depth={0.012}
            z={s * 0.05}
            color={COLORS.frame}
            bevel={0.002}
          />
          <mesh
            position={[frontRefl[0], frontRefl[1], s * 0.058]}
            rotation={[
              0,
              0,
              Math.atan2(FRONT_AXLE[1] - FRONT_ARM_PIVOT[1], FRONT_AXLE[0] - FRONT_ARM_PIVOT[0]),
            ]}
          >
            <boxGeometry args={[0.05, 0.022, 0.003]} />
            <Mat color={COLORS.orange} glow={0.15} />
          </mesh>
        </group>
      ))}

      {/* Rear swing arms with orange reflectors */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Profile
            points={rearArm}
            depth={0.012}
            z={s * 0.058}
            color={COLORS.frame}
            bevel={0.002}
          />
          <mesh
            position={[rearRefl[0], rearRefl[1], s * 0.066]}
            rotation={[
              0,
              0,
              Math.atan2(REAR_AXLE[1] - REAR_ARM_PIVOT[1], REAR_AXLE[0] - REAR_ARM_PIVOT[0]),
            ]}
          >
            <boxGeometry args={[0.07, 0.026, 0.003]} />
            <Mat color={COLORS.orange} glow={0.15} />
          </mesh>
        </group>
      ))}
      <Rod
        from={[REAR_ARM_PIVOT[0], REAR_ARM_PIVOT[1], -0.064]}
        to={[REAR_ARM_PIVOT[0], REAR_ARM_PIVOT[1], 0.064]}
        radius={0.012}
        color={COLORS.frameDark}
      />

      {/* Raised rear foot plate and its supports */}
      <mesh position={[plateX, FOOT_PLATE.y, 0]} castShadow>
        <boxGeometry args={[FOOT_PLATE.front - FOOT_PLATE.rear, 0.012, 0.17]} />
        <Mat color={COLORS.frame} />
      </mesh>
      {[-1, 1].map((s) => (
        <Rod
          key={s}
          from={[DECK_BODY.rear + 0.02, DECK_BODY.top - 0.01, s * 0.06]}
          to={[plateX, FOOT_PLATE.y - 0.006, s * 0.06]}
          radius={0.012}
          color={COLORS.frame}
        />
      ))}

      {/* Kickstand, left side */}
      <Rod
        from={KICKSTAND_PIVOT}
        to={[0.04, 0.008, -0.17]}
        radius={0.008}
        color={COLORS.frameDark}
      />
      <mesh position={[0.035, 0.004, -0.172]}>
        <boxGeometry args={[0.03, 0.008, 0.02]} />
        <Mat color={COLORS.frameDark} />
      </mesh>
    </Part>
  );
}

function Deck() {
  const centerX = (DECK_BODY.front + DECK_BODY.rear) / 2;
  const top = DECK_BODY.top + 0.006;
  return (
    <Part slot="chassis.deck">
      <mesh position={[centerX, top, 0]} receiveShadow castShadow>
        <boxGeometry args={[DECK_PLATE_LENGTH, 0.008, DECK_PLATE_WIDTH]} />
        <Mat color="#121314" roughness={0.95} />
      </mesh>
      {/* Orange chevrons and badge from the deck photo */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[centerX - 0.06, top + 0.0045, s * 0.018]}
          rotation={[-Math.PI / 2, 0, s * 0.12]}
        >
          <planeGeometry args={[0.2, 0.006]} />
          <Mat color={COLORS.orange} glow={0.1} />
        </mesh>
      ))}
      <mesh position={[centerX + 0.17, top + 0.0045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.022, 6]} />
        <Mat color={COLORS.orange} glow={0.1} />
      </mesh>
    </Part>
  );
}

function Suspension() {
  return (
    <>
      <Part slot="suspension.front">
        <Rod
          from={FRONT_SPRING_BOTTOM}
          to={FRONT_SPRING_TOP}
          radius={0.011}
          color={COLORS.steel}
          metalness={0.7}
          roughness={0.3}
        />
        <Spring
          from={FRONT_SPRING_BOTTOM}
          to={FRONT_SPRING_TOP}
          radius={0.021}
          wire={0.0042}
          turns={7}
          color={COLORS.orange}
        />
      </Part>
      <Part slot="suspension.rear">
        <Rod
          from={REAR_SPRING_BOTTOM}
          to={REAR_SPRING_TOP}
          radius={0.012}
          color={COLORS.steel}
          metalness={0.7}
          roughness={0.3}
        />
        <Spring
          from={REAR_SPRING_BOTTOM}
          to={REAR_SPRING_TOP}
          radius={0.024}
          wire={0.0048}
          turns={6}
          color={COLORS.orange}
        />
      </Part>
    </>
  );
}

function fenderOutline(
  center: Vec3,
  inner: number,
  outer: number,
  from: number,
  to: number,
): [number, number][] {
  const outerPts = arcPoints(center, outer, from, to, 24);
  const innerPts = arcPoints(center, inner, to, from, 24);
  return [...outerPts, ...innerPts].map(([x, y]) => [x, y]);
}

function Fenders() {
  const front = useMemo(
    () => fenderOutline(FRONT_AXLE, TIRE_RADIUS + 0.012, TIRE_RADIUS + 0.022, 55, 170),
    [],
  );
  const rear = useMemo(
    () => fenderOutline(REAR_AXLE, TIRE_RADIUS + 0.014, TIRE_RADIUS + 0.026, 50, 205),
    [],
  );
  return (
    <>
      <Part slot="chassis.fenders.front">
        <Profile points={front} depth={0.095} color={COLORS.frame} bevel={0.002} shell />
      </Part>
      <Part slot="chassis.fenders.rear">
        <Profile points={rear} depth={0.105} color={COLORS.frame} bevel={0.002} shell />
      </Part>
    </>
  );
}

// ---------------------------------------------------------------------------
// Stem, handlebar and controls
// ---------------------------------------------------------------------------

const BAR_Y = STEM_TOP[1] + 0.02;
const BAR_X = STEM_TOP[0];
const HALF_BAR = OVERALL_WIDTH / 2;

function StemAndBars() {
  const logo = alongStem(0.62);
  const sticker = alongStem(0.42);
  return (
    <>
      <Part slot="chassis.stem.stem">
        <Rod
          from={alongStem(0.11)}
          to={STEM_TOP}
          radius={STEM_RADIUS}
          color={COLORS.frame}
          sides={12}
        />
        {/* Orange lettering strip and yellow warning sticker on the front face */}
        <mesh position={[logo[0] + STEM_RADIUS * 0.98, logo[1], 0]} rotation={[0, 0, STEM_TILT]}>
          <boxGeometry args={[0.002, 0.28, 0.012]} />
          <Mat color={COLORS.orange} glow={0.1} />
        </mesh>
        <mesh position={[sticker[0], sticker[1], 0]} rotation={[0, 0, STEM_TILT]}>
          <cylinderGeometry args={[STEM_RADIUS + 0.0015, STEM_RADIUS + 0.0015, 0.012, 12]} />
          <Mat color={COLORS.yellow} />
        </mesh>
        {/* Handlebar, grips, clamp and orange quick-release */}
        <Rod
          from={[BAR_X, BAR_Y, -HALF_BAR + 0.02]}
          to={[BAR_X, BAR_Y, HALF_BAR - 0.02]}
          radius={0.0125}
          color={COLORS.frameDark}
        />
        {[-1, 1].map((s) => (
          <Rod
            key={s}
            from={[BAR_X, BAR_Y, s * 0.2]}
            to={[BAR_X, BAR_Y, s * HALF_BAR]}
            radius={0.018}
            color={COLORS.rubber}
            roughness={0.95}
          />
        ))}
        <mesh position={[BAR_X, BAR_Y - 0.01, 0]} castShadow>
          <boxGeometry args={[0.05, 0.05, 0.075]} />
          <Mat color={COLORS.frameDark} metalness={0.4} />
        </mesh>
        <mesh position={[BAR_X + 0.03, BAR_Y - 0.075, 0]} rotation={[0, 0, STEM_TILT]}>
          <boxGeometry args={[0.012, 0.05, 0.022]} />
          <Mat color={COLORS.orange} />
        </mesh>
      </Part>

      <Part slot="chassis.stem.folding_lock">
        <group position={[FOLDING_LOCK[0], FOLDING_LOCK[1], -0.045]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.012, 6]} />
            <Mat color="#3b3e44" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0.025, -0.01, 0.01]}>
            <boxGeometry args={[0.03, 0.016, 0.02]} />
            <Mat color={COLORS.metal} metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      </Part>
    </>
  );
}

function Controls() {
  return (
    <>
      <Part slot="controls.display">
        <group position={[BAR_X - 0.005, BAR_Y + 0.045, 0]} rotation={[0, 0, -0.45]}>
          <mesh castShadow>
            <boxGeometry args={[0.026, 0.075, 0.14]} />
            <Mat color={COLORS.frameDark} />
          </mesh>
          <mesh position={[-0.0135, 0, 0]}>
            <boxGeometry args={[0.002, 0.055, 0.11]} />
            <Mat color={COLORS.screen} glow={0.35} roughness={0.2} />
          </mesh>
        </group>
      </Part>

      <Part slot="controls.throttle">
        <Rod
          from={[BAR_X, BAR_Y, 0.16]}
          to={[BAR_X, BAR_Y, 0.19]}
          radius={0.02}
          color={COLORS.frameDark}
        />
        <mesh position={[BAR_X - 0.032, BAR_Y - 0.004, 0.17]} rotation={[0, 0, 0.3]}>
          <boxGeometry args={[0.03, 0.026, 0.008]} />
          <Mat color={COLORS.frameDark} />
        </mesh>
      </Part>

      {(
        [
          ["controls.brake_lever_left", -1],
          ["controls.brake_lever_right", 1],
        ] as const
      ).map(([slot, s]) => (
        <Part key={slot} slot={slot}>
          <Rod
            from={[BAR_X, BAR_Y, s * 0.195]}
            to={[BAR_X, BAR_Y, s * 0.215]}
            radius={0.021}
            color={COLORS.frameDark}
          />
          <Rod
            from={[BAR_X + 0.02, BAR_Y, s * 0.205]}
            to={[BAR_X + 0.05, BAR_Y - 0.008, s * 0.3]}
            radius={0.0055}
            color={COLORS.steel}
            metalness={0.6}
            roughness={0.35}
          />
        </Part>
      ))}

      <Part slot="drivetrain.drive_mode_switch">
        <mesh position={[BAR_X - 0.018, BAR_Y + 0.008, -0.125]}>
          <boxGeometry args={[0.022, 0.024, 0.028]} />
          <Mat color={COLORS.frameDark} />
        </mesh>
        <mesh position={[BAR_X - 0.03, BAR_Y + 0.008, -0.125]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.006, 0.006, 0.004, 12]} />
          <Mat color={COLORS.orange} />
        </mesh>
      </Part>
    </>
  );
}

// ---------------------------------------------------------------------------
// Lights and horn
// ---------------------------------------------------------------------------

function Lights() {
  const mount = alongStem(0.02);
  return (
    <>
      <Part slot="electrics.lighting.front_light">
        <Rod
          from={[mount[0] + 0.02, HEADLIGHT[1], 0]}
          to={[HEADLIGHT[0] - 0.02, HEADLIGHT[1], 0]}
          radius={0.008}
          color={COLORS.frameDark}
        />
        <mesh position={HEADLIGHT} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.028, 0.024, 0.045, 24]} />
          <Mat color={COLORS.frameDark} metalness={0.4} />
        </mesh>
        <mesh position={[HEADLIGHT[0] + 0.023, HEADLIGHT[1], 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.024, 0.024, 0.002, 24]} />
          <Mat color={COLORS.lens} glow={0.9} roughness={0.1} />
        </mesh>
      </Part>

      <Part slot="electrics.lighting.rear_light">
        <mesh position={TAIL_LIGHT} rotation={[0, 0, 0.6]}>
          <boxGeometry args={[0.012, 0.03, 0.05]} />
          <Mat color={COLORS.red} glow={0.8} roughness={0.2} />
        </mesh>
      </Part>

      {/* Horn position is not visible in any photo: placed under the headlight as an estimate. */}
      <Part slot="electrics.lighting.horn">
        <mesh
          position={[HEADLIGHT[0] - 0.035, HEADLIGHT[1] - 0.05, 0]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.016, 0.016, 0.012, 20]} />
          <Mat color={COLORS.frameDark} />
        </mesh>
      </Part>
    </>
  );
}

// ---------------------------------------------------------------------------
// Wiring, charge port, battery, controllers (mostly inside the deck)
// ---------------------------------------------------------------------------

/** Point in front of the stem at fraction t of its length. */
function frontOfStem(t: number, dx: number, z: number): Vec3 {
  const p = alongStem(t);
  return [p[0] + dx, p[1], z];
}

const NECK_LEFT: Vec3 = [0.41, 0.47, -0.03];
const NECK_RIGHT: Vec3 = [0.41, 0.47, 0.03];

// Cable routes are module constants so their tube geometry is built only once.
const CABLES = {
  left: [
    [BAR_X + 0.01, BAR_Y - 0.01, -0.19],
    [BAR_X + 0.07, BAR_Y - 0.12, -0.06],
    frontOfStem(0.55, 0.06, -0.03),
    NECK_LEFT,
    [0.3, 0.28, -0.05],
    [0.24, 0.25, -0.06],
  ] as Vec3[],
  right: [
    [BAR_X + 0.01, BAR_Y - 0.01, 0.19],
    [BAR_X + 0.07, BAR_Y - 0.12, 0.06],
    frontOfStem(0.5, 0.065, 0.03),
    NECK_RIGHT,
    [0.3, 0.28, 0.05],
    [0.24, 0.25, 0.06],
  ] as Vec3[],
  rearBrake: [
    [0.2, DECK_BODY.top + 0.012, -0.07],
    [-0.1, DECK_BODY.top + 0.016, -0.075],
    [-0.32, 0.29, -0.07],
    [-0.42, 0.22, ROTOR_OFFSET_Z - 0.01],
  ] as Vec3[],
  frontBrake: [
    [0.38, 0.33, -0.05],
    [0.44, 0.24, ROTOR_OFFSET_Z - 0.01],
    [0.46, 0.19, ROTOR_OFFSET_Z - 0.01],
  ] as Vec3[],
  phaseFront: [
    [FRONT_AXLE[0], FRONT_AXLE[1], 0.045],
    [FRONT_ARM_PIVOT[0] + 0.05, FRONT_ARM_PIVOT[1] - 0.04, 0.06],
    [FRONT_ARM_PIVOT[0], FRONT_ARM_PIVOT[1], 0.06],
    [0.24, 0.2, 0.06],
  ] as Vec3[],
  phaseRear: [
    [REAR_AXLE[0], REAR_AXLE[1], 0.05],
    [REAR_ARM_PIVOT[0] - 0.1, REAR_ARM_PIVOT[1] - 0.01, 0.07],
    [REAR_ARM_PIVOT[0], REAR_ARM_PIVOT[1], 0.07],
    [DECK_BODY.rear + 0.03, 0.2, 0.05],
  ] as Vec3[],
  harness: [
    [0.22, 0.25, 0.02],
    [0.05, 0.25, 0.03],
    [-0.15, 0.25, 0.03],
    [-0.24, 0.24, 0.02],
  ] as Vec3[],
  charger: [
    [0.235, 0.03, -0.5],
    [0.2, 0.02, -0.33],
    [0.19, 0.1, -0.17],
    [0.19, 0.205, -0.115],
  ] as Vec3[],
};

function Wiring() {
  return (
    <>
      <Part slot="electrics.wiring.cables">
        <Cable points={CABLES.left} radius={0.0045} />
        <Cable points={CABLES.right} radius={0.0045} />
        <Cable points={CABLES.rearBrake} radius={0.004} />
        <Cable points={CABLES.frontBrake} radius={0.004} />
      </Part>
      <Part slot="drivetrain.front_motor.phase_wires">
        <Cable points={CABLES.phaseFront} radius={0.005} color="#1c1c1c" />
      </Part>
      <Part slot="drivetrain.rear_motor.phase_wires">
        <Cable points={CABLES.phaseRear} radius={0.005} color="#1c1c1c" />
      </Part>
      <Part slot="electrics.wiring.harness">
        <Cable points={CABLES.harness} radius={0.006} color={COLORS.internal} />
      </Part>
      {/* Charge port: the manual only says "on the scooter body"; placed on the left deck side as an estimate. */}
      <Part slot="energy.charging.port">
        <mesh
          position={[0.19, 0.205, -(DECK_BODY.width / 2) - 0.004]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.013, 0.013, 0.01, 20]} />
          <Mat color="#2a2c30" metalness={0.5} />
        </mesh>
      </Part>
    </>
  );
}

const CELL_COLUMNS = 22;
const CELL_ROWS = 8;

const PACK_FRONT = 0.16;
const PACK_REAR = -0.215;

function cellPositions(): Vec3[] {
  const list: Vec3[] = [];
  const dx = (PACK_FRONT - PACK_REAR - 0.02) / CELL_COLUMNS;
  const dz = 0.16 / CELL_ROWS;
  for (let i = 0; i < CELL_COLUMNS; i++) {
    for (let j = 0; j < CELL_ROWS; j++) {
      list.push([PACK_REAR + 0.01 + dx * (i + 0.5), 0.2, -0.08 + dz * (j + 0.5)]);
    }
  }
  return list;
}
const CELLS = cellPositions();

function Energy() {
  const packFront = PACK_FRONT;
  const packRear = PACK_REAR;
  return (
    <>
      <Part slot="energy.battery.pack">
        <mesh position={[(packFront + packRear) / 2, 0.2, 0]}>
          <boxGeometry args={[packFront - packRear, 0.085, 0.175]} />
          <Mat color={COLORS.internal} shell />
        </mesh>
      </Part>
      {/* Illustrative cell layout only: the real S/P arrangement is unknown. */}
      <Part slot="energy.battery.cells">
        <Instances limit={CELL_COLUMNS * CELL_ROWS}>
          <cylinderGeometry args={[0.0085, 0.0085, 0.065, 12]} />
          <Mat color={COLORS.cell} />
          {CELLS.map((p, i) => (
            <Instance key={i} position={p} />
          ))}
        </Instances>
      </Part>
      <Part slot="energy.battery.bms">
        <mesh position={[packRear + 0.04, 0.249, 0]}>
          <boxGeometry args={[0.07, 0.004, 0.05]} />
          <Mat color={COLORS.board} />
        </mesh>
      </Part>
      {/* The charger is not on the scooter: drawn on the floor beside it. */}
      <Part slot="energy.charging.charger">
        <mesh position={[0.32, 0.026, -0.5]} castShadow>
          <boxGeometry args={[0.17, 0.052, 0.09]} />
          <Mat color="#202226" />
        </mesh>
        <Cable points={CABLES.charger} radius={0.003} />
      </Part>
    </>
  );
}

/** Controller positions are not documented: drawn at the deck ends as an estimate. */
function Controllers() {
  const box = (x: number) => (
    <group position={[x, 0.2, 0]}>
      <mesh>
        <boxGeometry args={[0.03, 0.06, 0.1]} />
        <Mat color={COLORS.metal} metalness={0.6} roughness={0.4} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position={[0, 0.032, -0.04 + i * 0.02]}>
          <boxGeometry args={[0.03, 0.006, 0.004]} />
          <Mat color={COLORS.metal} metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
  return (
    <>
      <Part slot="electrics.controllers.front">{box(0.205)}</Part>
      <Part slot="electrics.controllers.rear">{box(-0.24)}</Part>
    </>
  );
}

function Screws() {
  const bothSides = (p: Vec3, z: number): Vec3[] => [
    [p[0], p[1], -z],
    [p[0], p[1], z],
  ];
  const points: { at: Vec3; size: number }[] = [
    ...bothSides(FRONT_AXLE, 0.058).map((at) => ({ at, size: 0.015 })),
    ...bothSides(REAR_AXLE, 0.066).map((at) => ({ at, size: 0.017 })),
    ...bothSides(FRONT_ARM_PIVOT, 0.058).map((at) => ({ at, size: 0.011 })),
    ...bothSides(REAR_ARM_PIVOT, 0.066).map((at) => ({ at, size: 0.012 })),
    ...bothSides(FRONT_SPRING_TOP, 0.012).map((at) => ({ at, size: 0.007 })),
    ...bothSides(REAR_SPRING_TOP, 0.014).map((at) => ({ at, size: 0.007 })),
  ];
  return (
    <Part slot="chassis.screws">
      {points.map(({ at, size }, i) => (
        <Bolt key={i} at={at} size={size} side={at[2] < 0 ? -1 : 1} />
      ))}
      {[-0.055, -0.035, 0.035, 0.055].map((z) => (
        <mesh
          key={z}
          position={[
            (FOOT_PLATE.front + FOOT_PLATE.rear) / 2 + (z > 0 ? 0.03 : -0.03),
            FOOT_PLATE.y + 0.007,
            z,
          ]}
        >
          <cylinderGeometry args={[0.006, 0.006, 0.004, 6]} />
          <Mat color={COLORS.orange} metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
    </Part>
  );
}
