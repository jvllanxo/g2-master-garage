import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import {
  BAT_PLUG,
  BULK_CAP,
  BUS_PLATE,
  BULK_CAPS,
  CHIPS,
  CONTROLLER_POSE,
  COVER,
  COVER_SCREWS,
  COVER_TOP,
  FLANGE_SLOTS,
  HEADER,
  HEADERS,
  INDUCTOR,
  MOSFETS,
  MOTOR_PLUG,
  MOTOR_PLUGS,
  PCB,
  PCB_TOP,
  PLATE,
  SMALL_CAPS,
  STICKER,
  TRAY,
  type BoxSpec,
} from "./controllerLayout";
import { Mat } from "./materials";

/**
 * Stock G2 Master dual-motor controller (Lenzod, C version), modelled part by part
 * from Julian's photos. No photo is used as a texture: the silkscreen and stickers
 * are drawn on canvases at runtime. All sizes are estimates, see controllerLayout.ts.
 */

const ALU = "#c4c8cd";
const PCB_BLACK = "#16181b";
const MOSFET_BLACK = "#0d0e10";
const XT_YELLOW = "#f0a21a";
const EC_BLUE = "#2747b8";
const CAP_BLUE = "#23308a";
const CAP_TOP = "#d9dce0";
const HEADER_BLACK = "#121214";
const GOLD = "#d7b45a";
const SCREW = "#d0d3d8";

/** Photo frame (u right, v up, h height, mm) to the group frame: x = u, y = h, z = −v. */
function at(u: number, v: number, h: number): [number, number, number] {
  return [u, h, -v];
}

function Box({
  spec,
  color,
  metalness,
  roughness,
}: {
  spec: BoxSpec;
  color: string;
  metalness?: number;
  roughness?: number;
}) {
  return (
    <mesh position={at(spec.u, spec.v, spec.h0 + spec.dh / 2)}>
      <boxGeometry args={[spec.du, spec.dh, spec.dv]} />
      <Mat
        color={color}
        {...(metalness === undefined ? {} : { metalness })}
        {...(roughness === undefined ? {} : { roughness })}
      />
    </mesh>
  );
}

function Cylinder({
  u,
  v,
  h0,
  diameter,
  height,
  color,
  metalness = 0.15,
  roughness = 0.6,
  segments = 28,
}: {
  u: number;
  v: number;
  h0: number;
  diameter: number;
  height: number;
  color: string;
  metalness?: number;
  roughness?: number;
  segments?: number;
}) {
  return (
    <mesh position={at(u, v, h0 + height / 2)}>
      <cylinderGeometry args={[diameter / 2, diameter / 2, height, segments]} />
      <Mat color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
}

/** Draws text and simple marks on a canvas; px per mm sets the resolution. */
function useCanvasTexture(
  widthMm: number,
  heightMm: number,
  pxPerMm: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(widthMm * pxPerMm);
    canvas.height = Math.round(heightMm * pxPerMm);
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, canvas.width, canvas.height);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }, [widthMm, heightMm, pxPerMm, draw]);
}

/** PCB top: black solder mask, white silkscreen ("LENZOD", "GND", outlines). */
function drawPcb(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const s = w / PCB.du; // px per mm
  const x = (u: number) => (u + PCB.du / 2) * s;
  const y = (v: number) => (PCB.dv / 2 - v) * s;
  ctx.fillStyle = PCB_BLACK;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#34373c";
  ctx.lineWidth = 0.25 * s;
  // faint copper/trace hints
  for (let i = 0; i < 40; i++) {
    const u0 = -38 + ((i * 37) % 76);
    const v0 = -40 + ((i * 53) % 46);
    ctx.beginPath();
    ctx.moveTo(x(u0), y(v0));
    ctx.lineTo(x(u0 + 6 + (i % 5) * 2), y(v0));
    ctx.lineTo(x(u0 + 6 + (i % 5) * 2), y(v0 - 3 - (i % 3)));
    ctx.stroke();
  }
  ctx.fillStyle = "#e9ecef";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${String(4 * s)}px sans-serif`;
  ctx.fillText("LENZOD", x(-40), y(-4));
  ctx.font = `bold ${String(3 * s)}px sans-serif`;
  ctx.fillText("LENZOD", x(6), y(19.5));
  ctx.fillText("BAT", x(-3.5), y(19.5));
  ctx.font = `${String(2.6 * s)}px sans-serif`;
  ctx.fillText("GND", x(-21), y(1.5));
  ctx.fillText("GND", x(14), y(1.5));
  ctx.fillText("AT2-K1-PCB-V2", x(-30), y(-33));
  // component outlines on the silkscreen
  ctx.strokeStyle = "#cfd3d8";
  ctx.lineWidth = 0.3 * s;
  for (const c of [...CHIPS, INDUCTOR]) {
    ctx.strokeRect(
      x(c.u - c.du / 2 - 0.8),
      y(c.v + c.dv / 2 + 0.8),
      (c.du + 1.6) * s,
      (c.dv + 1.6) * s,
    );
  }
  for (const hd of HEADERS) {
    const du = hd.cols * HEADER.pitch + HEADER.extra;
    ctx.strokeRect(
      x(hd.u - du / 2 - 0.8),
      y(HEADER.v + HEADER.dv / 2 + 0.8),
      (du + 1.6) * s,
      (HEADER.dv + 1.6) * s,
    );
  }
}

/** Serial sticker: white, QR-like block pattern and two text lines (no real serial). */
function drawSticker(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const s = w / STICKER.du;
  ctx.fillStyle = "#f4f4f1";
  ctx.fillRect(0, 0, w, h);
  const q = 7 * s;
  const qx = w / 2 - q / 2;
  const qy = 1 * s;
  ctx.fillStyle = "#111";
  const n = 15;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const finder = (i < 4 || i > n - 5) && j < 4;
      const finder2 = i < 4 && j > n - 5;
      if (finder || finder2 || (i * 7 + j * 13 + i * j) % 3 === 0) {
        ctx.fillRect(qx + (i * q) / n, qy + (j * q) / n, q / n + 0.5, q / n + 0.5);
      }
    }
  }
  ctx.font = `${String(1.5 * s)}px monospace`;
  ctx.textAlign = "center";
  ctx.fillText("SN:LZHB2025…", w / 2, 9.6 * s);
  ctx.fillText("1200nsPwmDead_90Aalway.hex", w / 2, 11.9 * s);
}

/** Type label on the tray side wall, text as read from Julian's photo. */
const SIDE_LABEL = { du: 86, dh: 8 } as const;
function drawSideLabel(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const s = w / SIDE_LABEL.du;
  ctx.fillStyle = "#f2f2ef";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#151515";
  ctx.textAlign = "center";
  ctx.font = `italic bold ${String(2.2 * s)}px sans-serif`;
  ctx.fillText("KuKirin G2 Master", w / 2, 2.4 * s);
  ctx.font = `${String(1.3 * s)}px sans-serif`;
  ctx.fillText("Brushless DC Motor Controller", w / 2, 4 * s);
  ctx.textAlign = "left";
  ctx.font = `${String(1.15 * s)}px monospace`;
  ctx.fillText("Voltage: DC52V  Current: 25A*2  OffVoltage: DC41V  Date: 202501", 2 * s, 5.6 * s);
  ctx.fillText("Model: C-LENZOD…-G2-Master-AT2-K1-V5", 2 * s, 7.1 * s);
}

function Tray() {
  const label = useCanvasTexture(SIDE_LABEL.du, SIDE_LABEL.dh, 24, drawSideLabel);
  const half = { u: TRAY.du / 2, v: TRAY.dv / 2 };
  return (
    <group>
      {/* base plate with mounting flanges */}
      <mesh position={at(0, 0, -PLATE.thickness / 2)}>
        <boxGeometry args={[PLATE.du, PLATE.thickness, PLATE.dv]} />
        <Mat color={ALU} metalness={0.75} roughness={0.35} />
      </mesh>
      {FLANGE_SLOTS.map((sl) => (
        <mesh key={`${String(sl.u)}:${String(sl.v)}`} position={at(sl.u, sl.v, 0.02)}>
          <boxGeometry args={[sl.du, 0.1, sl.dv]} />
          <Mat color="#1a1c1f" />
        </mesh>
      ))}
      {/* tray floor and walls */}
      <mesh position={at(0, 0, TRAY.wall / 2)}>
        <boxGeometry args={[TRAY.du, TRAY.wall, TRAY.dv]} />
        <Mat color={ALU} metalness={0.75} roughness={0.35} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={`u${String(side)}`}
          position={at(side * (half.u - TRAY.wall / 2), 0, TRAY.height / 2)}
        >
          <boxGeometry args={[TRAY.wall, TRAY.height, TRAY.dv]} />
          <Mat color={ALU} metalness={0.75} roughness={0.35} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={`v${String(side)}`}
          position={at(0, side * (half.v - TRAY.wall / 2), TRAY.height / 2)}
        >
          <boxGeometry args={[TRAY.du - 2 * TRAY.wall, TRAY.height, TRAY.wall]} />
          <Mat color={ALU} metalness={0.75} roughness={0.35} />
        </mesh>
      ))}
      {/* type label on the outer side wall (right side in the photo frame) */}
      <mesh position={at(half.u + 0.05, 0, TRAY.height / 2)} rotation-y={Math.PI / 2}>
        <planeGeometry args={[SIDE_LABEL.du, SIDE_LABEL.dh]} />
        <Mat color="#ffffff" map={label} roughness={0.8} />
      </mesh>
    </group>
  );
}

function Board() {
  const silk = useCanvasTexture(PCB.du, PCB.dv, 10, drawPcb);
  const sticker = useCanvasTexture(STICKER.du, STICKER.dv, 24, drawSticker);
  return (
    <group>
      <mesh position={at(0, 0, PCB.h0 + PCB.thickness / 2)}>
        <boxGeometry args={[PCB.du, PCB.thickness, PCB.dv]} />
        <Mat color={PCB_BLACK} roughness={0.5} />
      </mesh>
      <mesh position={at(0, 0, PCB_TOP + 0.02)} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[PCB.du, PCB.dv]} />
        <Mat color="#ffffff" map={silk} roughness={0.5} />
      </mesh>
      {MOSFETS.map((m) => (
        <group key={`${String(m.u)}:${String(m.v)}`}>
          <Box spec={m} color={MOSFET_BLACK} roughness={0.45} />
          {/* exposed drain tab */}
          <Box
            spec={{ ...m, u: m.u + Math.sign(m.u) * 5.2, du: 1.6, dh: 0.6 }}
            color={SCREW}
            metalness={0.8}
            roughness={0.3}
          />
        </group>
      ))}
      {CHIPS.map((c) => (
        <Box key={`${String(c.u)}:${String(c.v)}`} spec={c} color={MOSFET_BLACK} roughness={0.4} />
      ))}
      <Box spec={INDUCTOR} color="#2b2d31" roughness={0.55} />
      <mesh position={at(STICKER.u, STICKER.v, STICKER.h0 + STICKER.dh / 2)}>
        <boxGeometry args={[STICKER.du, STICKER.dh, STICKER.dv]} />
        <Mat color="#f4f4f1" roughness={0.85} />
      </mesh>
      <mesh
        position={at(STICKER.u, STICKER.v, STICKER.h0 + STICKER.dh + 0.02)}
        rotation-x={-Math.PI / 2}
      >
        <planeGeometry args={[STICKER.du, STICKER.dv]} />
        <Mat color="#ffffff" map={sticker} roughness={0.85} />
      </mesh>
    </group>
  );
}

function Capacitor({
  u,
  v,
  diameter,
  height,
  band,
}: {
  u: number;
  v: number;
  diameter: number;
  height: number;
  band?: boolean;
}) {
  return (
    <group>
      <Cylinder
        u={u}
        v={v}
        h0={PCB_TOP}
        diameter={diameter}
        height={height}
        color={CAP_BLUE}
        roughness={0.45}
      />
      {/* aluminium top with the vent cross */}
      <Cylinder
        u={u}
        v={v}
        h0={PCB_TOP + height}
        diameter={diameter * 0.9}
        height={0.4}
        color={CAP_TOP}
        metalness={0.7}
        roughness={0.35}
      />
      {[0, Math.PI / 2, (Math.PI / 4) * 3].map((a) => (
        <mesh key={a} position={at(u, v, PCB_TOP + height + 0.45)} rotation-y={a}>
          <boxGeometry args={[diameter * 0.75, 0.15, 0.5]} />
          <Mat color="#8d9197" metalness={0.6} />
        </mesh>
      ))}
      {/* sleeve stripe */}
      <mesh position={at(u, v, PCB_TOP + height / 2)} rotation-y={-0.4}>
        <cylinderGeometry
          args={[diameter / 2 + 0.05, diameter / 2 + 0.05, height * 0.98, 28, 1, true, 0, 0.35]}
        />
        <Mat color="#8e9ad2" doubleSide />
      </mesh>
      {band && (
        <mesh position={at(u, v, PCB_TOP + height * 0.68)}>
          <cylinderGeometry
            args={[diameter / 2 + 0.15, diameter / 2 + 0.15, height * 0.3, 28, 1, true]}
          />
          <Mat color="#f1f1ee" roughness={0.85} doubleSide />
        </mesh>
      )}
    </group>
  );
}

function MotorPlug({ u, v }: { u: number; v: number }) {
  const top = COVER_TOP + MOTOR_PLUG.dh;
  return (
    <group>
      <RoundedBox
        args={[MOTOR_PLUG.du, MOTOR_PLUG.dh, MOTOR_PLUG.dv]}
        radius={2.2}
        smoothness={3}
        position={at(u, v, COVER_TOP + MOTOR_PLUG.dh / 2)}
      >
        <Mat color={XT_YELLOW} roughness={0.5} />
      </RoundedBox>
      {/* flange at the base */}
      <mesh position={at(u, v, COVER_TOP + 1)}>
        <boxGeometry args={[MOTOR_PLUG.du + 4, 2, MOTOR_PLUG.dv + 3]} />
        <Mat color={XT_YELLOW} roughness={0.5} />
      </mesh>
      {[-1, 0, 1].map((k) => (
        <group key={k}>
          <Cylinder
            u={u}
            v={v + k * MOTOR_PLUG.pinPitch}
            h0={top - 0.6}
            diameter={5.6}
            height={0.8}
            color="#3b2a08"
          />
          <Cylinder
            u={u}
            v={v + k * MOTOR_PLUG.pinPitch}
            h0={top - 0.4}
            diameter={3.8}
            height={0.6}
            color={GOLD}
            metalness={0.9}
            roughness={0.25}
          />
        </group>
      ))}
    </group>
  );
}

function BatteryPlug() {
  const [v1, v2] = BAT_PLUG.v;
  const top = COVER_TOP + BAT_PLUG.dh;
  return (
    <group>
      {[v1, v2].map((v) => (
        <group key={v}>
          <Cylinder
            u={BAT_PLUG.u}
            v={v}
            h0={COVER_TOP}
            diameter={BAT_PLUG.diameter}
            height={BAT_PLUG.dh}
            color={EC_BLUE}
            roughness={0.45}
          />
          <Cylinder
            u={BAT_PLUG.u}
            v={v}
            h0={top - 0.6}
            diameter={6.2}
            height={0.8}
            color="#0e1640"
          />
          <Cylinder
            u={BAT_PLUG.u}
            v={v}
            h0={top - 0.4}
            diameter={4.8}
            height={0.6}
            color={GOLD}
            metalness={0.9}
            roughness={0.25}
          />
          <Cylinder
            u={BAT_PLUG.u}
            v={v}
            h0={top - 0.3}
            diameter={1.8}
            height={0.6}
            color="#5b4a1a"
          />
        </group>
      ))}
      <mesh position={at(BAT_PLUG.u, (v1 + v2) / 2, COVER_TOP + BAT_PLUG.dh * 0.45)}>
        <boxGeometry args={[BAT_PLUG.diameter * 0.75, BAT_PLUG.dh * 0.9, v1 - v2]} />
        <Mat color={EC_BLUE} roughness={0.45} />
      </mesh>
    </group>
  );
}

function Cover() {
  return (
    <group>
      {COVER.map((c) => (
        <mesh key={c.v} position={at(c.u, c.v, c.h0 + c.dh / 2)}>
          <boxGeometry args={[c.du, c.dh, c.dv]} />
          <Mat color="#dfe9f2" opacity={0.3} roughness={0.08} metalness={0} />
        </mesh>
      ))}
      {/* black bus plate visible through the cover */}
      <mesh position={at(0, BUS_PLATE.v, PCB_TOP + 0.3)}>
        <boxGeometry args={[BUS_PLATE.du, 0.6, BUS_PLATE.dv]} />
        <Mat color="#0f1012" />
      </mesh>
      {COVER_SCREWS.map(([u, v]) => (
        <group key={`${String(u)}:${String(v)}`}>
          <Cylinder
            u={u}
            v={v}
            h0={COVER_TOP}
            diameter={7}
            height={2.2}
            color={SCREW}
            metalness={0.85}
            roughness={0.3}
            segments={20}
          />
          <mesh position={at(u, v, COVER_TOP + 2.25)}>
            <boxGeometry args={[4, 0.3, 0.8]} />
            <Mat color="#55585d" />
          </mesh>
          <mesh position={at(u, v, COVER_TOP + 2.25)}>
            <boxGeometry args={[0.8, 0.3, 4]} />
            <Mat color="#55585d" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Headers() {
  return (
    <group>
      {HEADERS.map((hd) => {
        const du = hd.cols * HEADER.pitch + HEADER.extra;
        return (
          <group key={hd.label}>
            <Box
              spec={{ u: hd.u, v: HEADER.v, h0: PCB_TOP, du, dv: HEADER.dv, dh: HEADER.dh }}
              color={HEADER_BLACK}
              roughness={0.55}
            />
            {Array.from({ length: hd.cols * 2 }, (_, i) => {
              const col = i % hd.cols;
              const row = Math.floor(i / hd.cols);
              return (
                <mesh
                  key={i}
                  position={at(
                    hd.u - ((hd.cols - 1) * HEADER.pitch) / 2 + col * HEADER.pitch,
                    HEADER.v + (row - 0.5) * HEADER.pitch,
                    PCB_TOP + HEADER.dh + 0.01,
                  )}
                >
                  <boxGeometry args={[2.1, 0.1, 2.1]} />
                  <Mat color="#020203" roughness={0.9} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

/**
 * The whole controller in mm, scaled to metres. Placed in the deck unless `atOrigin`
 * (used by the single-part preview).
 */
export function ControllerModel({ atOrigin = false }: { atOrigin?: boolean }) {
  return (
    <group
      position={atOrigin ? [0, 0, 0] : CONTROLLER_POSE.position}
      rotation-y={atOrigin ? 0 : CONTROLLER_POSE.rotationY}
      scale={0.001}
    >
      <Tray />
      <Board />
      <Cover />
      {MOTOR_PLUGS.map((p) => (
        <MotorPlug key={p.side} u={p.u} v={p.v} />
      ))}
      <BatteryPlug />
      {BULK_CAPS.map((c) => (
        <Capacitor
          key={c.u}
          u={c.u}
          v={c.v}
          diameter={BULK_CAP.diameter}
          height={BULK_CAP.height}
          band={c.banded}
        />
      ))}
      {SMALL_CAPS.map((c) => (
        <Capacitor key={c.u} u={c.u} v={c.v} diameter={c.diameter} height={c.height} />
      ))}
      <Headers />
    </group>
  );
}
