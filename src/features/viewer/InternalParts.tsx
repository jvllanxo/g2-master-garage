import { Instance, Instances } from "@react-three/drei";
import { PAD_SPOTS } from "./cleanPartsLayout";
import { COLORS } from "./colors";
import { Mat } from "./materials";
import { useViewer } from "./partContext";
import { Bolt, Cable, Part } from "./primitives";
import { highlightFor } from "./slots";
import { STL_LANDMARKS, type Vec3 } from "./stlSegments";

/**
 * Parts that the STL surface does not contain: everything inside the deck and
 * hubs, plus a few small items whose position is not known. All positions are
 * estimates inside the STL's deck (x −0.30…0.26 m, y 0.16…0.26 m) and are
 * meant for clicking and X-ray, not as real layouts.
 */

const FRONT = STL_LANDMARKS.frontAxle;
const REAR = STL_LANDMARKS.rearAxle;

const PACK = { front: 0.17, rear: -0.22, y: 0.21, height: 0.075, width: 0.165 } as const;
const CELL_COLUMNS = 22;
const CELL_ROWS = 8;

function cellPositions(): Vec3[] {
  const list: Vec3[] = [];
  const dx = (PACK.front - PACK.rear - 0.02) / CELL_COLUMNS;
  const dz = (PACK.width - 0.01) / CELL_ROWS;
  for (let i = 0; i < CELL_COLUMNS; i++) {
    for (let j = 0; j < CELL_ROWS; j++) {
      list.push([
        PACK.rear + 0.01 + dx * (i + 0.5),
        PACK.y,
        -(PACK.width - 0.01) / 2 + dz * (j + 0.5),
      ]);
    }
  }
  return list;
}
const CELLS = cellPositions();

const CABLES: Record<"phaseFront" | "phaseRear" | "harness" | "charger", Vec3[]> = {
  phaseFront: [
    [FRONT[0], FRONT[1], 0.05],
    [0.42, 0.155, 0.055],
    [0.32, 0.195, 0.055],
    [0.24, 0.22, 0.05],
  ],
  phaseRear: [
    [REAR[0], REAR[1], 0.055],
    [-0.4, 0.16, 0.06],
    [-0.29, 0.205, 0.06],
    [-0.25, 0.215, 0.05],
  ],
  harness: [
    [0.22, 0.248, 0.02],
    [0.05, 0.25, 0.03],
    [-0.15, 0.25, 0.03],
    [-0.24, 0.245, 0.02],
  ],
  charger: [
    [0.235, 0.03, 0.5],
    [0.25, 0.02, 0.33],
    [0.25, 0.12, 0.16],
    [0.25, 0.235, 0.115],
  ],
};

function ControllerBox({ x }: { x: number }) {
  return (
    <group position={[x, 0.205, 0]}>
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
}

/**
 * @param bundledExtras  Also draw the small outside parts (horn, drive switch, axle
 * bolts) placed for the bundled STL model. Off for Julian's local model, which has
 * its own.
 */
export function InternalParts({ bundledExtras = true }: { bundledExtras?: boolean }) {
  const viewer = useViewer();
  // The charger is not part of the scooter: only show it in X-ray or when it is selected/changed.
  const showCharger =
    viewer.xray ||
    highlightFor("energy.charging.charger", viewer.selectedSlotKey, viewer.changedSlotKeys) !==
      "none";
  return (
    <group>
      <Part slot="energy.battery.pack">
        <mesh position={[(PACK.front + PACK.rear) / 2, PACK.y, 0]}>
          <boxGeometry args={[PACK.front - PACK.rear, PACK.height, PACK.width]} />
          <Mat color={COLORS.internal} shell />
        </mesh>
      </Part>
      {/* Illustrative layout only: the real S/P arrangement is unknown. */}
      <Part slot="energy.battery.cells">
        <Instances limit={CELL_COLUMNS * CELL_ROWS}>
          <cylinderGeometry args={[0.0085, 0.0085, 0.06, 12]} />
          <Mat color={COLORS.cell} />
          {CELLS.map((p, i) => (
            <Instance key={i} position={p} />
          ))}
        </Instances>
      </Part>
      <Part slot="energy.battery.bms">
        <mesh position={[PACK.rear + 0.04, PACK.y + PACK.height / 2 + 0.003, 0]}>
          <boxGeometry args={[0.07, 0.004, 0.05]} />
          <Mat color={COLORS.board} />
        </mesh>
      </Part>
      <Part slot="electrics.controllers.front">
        <ControllerBox x={0.215} />
      </Part>
      <Part slot="electrics.controllers.rear">
        <ControllerBox x={-0.255} />
      </Part>
      <Part slot="electrics.wiring.harness">
        <Cable points={CABLES.harness} radius={0.006} color={COLORS.internal} />
      </Part>
      <Part slot="drivetrain.front_motor.phase_wires">
        <Cable points={CABLES.phaseFront} radius={0.005} color="#1c1c1c" />
      </Part>
      <Part slot="drivetrain.rear_motor.phase_wires">
        <Cable points={CABLES.phaseRear} radius={0.005} color="#1c1c1c" />
      </Part>

      {(["front", "rear"] as const).map((side) => {
        const axle = side === "front" ? FRONT : REAR;
        return (
          <group key={side} position={[axle[0], axle[1], 0]}>
            <Part
              slot={
                side === "front"
                  ? "drivetrain.front_motor.bearings"
                  : "drivetrain.rear_motor.bearings"
              }
            >
              {[-1, 1].map((s) => (
                <mesh key={s} position={[0, 0, s * 0.026]}>
                  <torusGeometry args={[0.015, 0.004, 10, 24]} />
                  <Mat color={COLORS.metal} metalness={0.8} roughness={0.3} />
                </mesh>
              ))}
            </Part>
            <Part
              slot={
                side === "front"
                  ? "drivetrain.front_motor.hall_sensors"
                  : "drivetrain.rear_motor.hall_sensors"
              }
            >
              <mesh position={[0, 0.032, 0.012]}>
                <boxGeometry args={[0.018, 0.008, 0.012]} />
                <Mat color={COLORS.internal} />
              </mesh>
            </Part>
          </group>
        );
      })}

      {(["front", "rear"] as const).map((side) => (
        <Part key={side} slot={side === "front" ? "brakes.front.pads" : "brakes.rear.pads"}>
          {[-1, 1].map((s) => (
            <mesh
              key={s}
              position={[PAD_SPOTS[side][0], PAD_SPOTS[side][1], PAD_SPOTS[side][2] + s * 0.004]}
            >
              <boxGeometry args={[0.014, 0.03, 0.003]} />
              <Mat color={COLORS.internal} />
            </mesh>
          ))}
        </Part>
      ))}

      {/* Small parts whose position is not visible in the STL: estimates. */}
      {bundledExtras && (
        <>
          <Part slot="electrics.lighting.horn">
            <mesh position={[0.46, 0.39, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.016, 0.016, 0.012, 20]} />
              <Mat color={COLORS.frameDark} />
            </mesh>
          </Part>
          <Part slot="drivetrain.drive_mode_switch">
            <mesh position={[0.3, 1.305, -0.085]}>
              <boxGeometry args={[0.022, 0.02, 0.026]} />
              <Mat color={COLORS.frameDark} />
            </mesh>
            <mesh position={[0.288, 1.305, -0.085]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.006, 0.006, 0.004, 12]} />
              <Mat color={COLORS.orange} />
            </mesh>
          </Part>
          <Part slot="chassis.screws">
            {[FRONT, REAR].flatMap((axle) =>
              [-1, 1].map((s) => (
                <Bolt
                  key={`${String(axle[0])}${String(s)}`}
                  at={[axle[0], axle[1], s * 0.075]}
                  size={0.012}
                  side={s as 1 | -1}
                />
              )),
            )}
          </Part>
        </>
      )}
      {/* The charger is not on the scooter: drawn on the floor beside it. */}
      {showCharger && (
        <Part slot="energy.charging.charger">
          <mesh position={[0.32, 0.026, 0.5]} castShadow>
            <boxGeometry args={[0.17, 0.052, 0.09]} />
            <Mat color="#202226" />
          </mesh>
          <Cable points={CABLES.charger} radius={0.003} />
        </Part>
      )}
    </group>
  );
}
