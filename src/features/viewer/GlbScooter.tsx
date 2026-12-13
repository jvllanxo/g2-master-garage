import { useMemo } from "react";
import { Vector3 } from "three";
import type { LocalModel, LocalPart } from "./localModel";
import { DEFAULT_LOOK, LOOKS } from "./looks";
import { LOGO_GLOW_HEX } from "./logoGlow";
import { Mat } from "./materials";
import { useViewer } from "./partContext";
import { Part } from "./primitives";
import type { ModelSlot } from "./slots";

/** Julian's locally assembled GLB model, one clickable group per parts-tree slot. */
export function GlbScooter({ model }: { model: LocalModel }) {
  const { logoGlow } = useViewer();
  const bySlot = useMemo(() => {
    const map = new Map<ModelSlot, LocalPart[]>();
    for (const part of model.parts) {
      const list = map.get(part.slot) ?? [];
      list.push(part);
      map.set(part.slot, list);
    }
    return [...map];
  }, [model]);
  const logoSpots = useMemo(
    () =>
      model.parts
        .filter((p) => p.logo)
        .map((p) => p.geometry.boundingBox?.getCenter(new Vector3()) ?? new Vector3()),
    [model],
  );

  return (
    <group>
      {bySlot.map(([slot, parts]) => (
        <Part key={slot} slot={slot}>
          {parts.map((part) => {
            const look = LOOKS[slot] ?? DEFAULT_LOOK;
            const glowing = part.logo && logoGlow;
            return (
              <mesh key={part.geometry.uuid} geometry={part.geometry} castShadow receiveShadow>
                <Mat
                  color={glowing ? LOGO_GLOW_HEX : (part.color ?? look.color)}
                  {...(look.metalness !== undefined ? { metalness: look.metalness } : {})}
                  {...(look.roughness !== undefined ? { roughness: look.roughness } : {})}
                  {...(look.shell ? { shell: true } : {})}
                  {...(glowing
                    ? { glow: 2.2 }
                    : look.glow !== undefined
                      ? { glow: look.glow }
                      : {})}
                  doubleSide
                />
              </mesh>
            );
          })}
        </Part>
      ))}
      {logoGlow &&
        logoSpots.map((p) => (
          <pointLight
            key={`${p.x.toFixed(3)}${p.z.toFixed(3)}`}
            position={[p.x, p.y, p.z + Math.sign(p.z) * 0.05]}
            color={LOGO_GLOW_HEX}
            intensity={0.12}
            distance={0.35}
          />
        ))}
    </group>
  );
}
