import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { ControllerModel } from "./ControllerModel";

/**
 * "?previewPart" shows one internal part on its own, large, for checking details
 * against photos (works in a normal browser). Currently: the stock controller.
 */
export default function PartPreview() {
  // "&top" looks straight down, like Julian's reference photo.
  const top = new URLSearchParams(window.location.search).has("top");
  return (
    <div className="h-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: top ? [0, 0.3, 0.0001] : [0.11, 0.13, 0.15],
          fov: 35,
          near: 0.005,
          far: 5,
        }}
      >
        <color attach="background" args={["#4b5260"]} />
        <Environment resolution={256} environmentIntensity={1.6}>
          <Lightformer
            intensity={2.2}
            position={[0, 4, 0]}
            rotation-x={Math.PI / 2}
            scale={[6, 3, 1]}
          />
          <Lightformer intensity={1.4} position={[0, 1, 4]} scale={[6, 1.5, 1]} />
          <Lightformer
            intensity={1.2}
            position={[4, 1.2, 0]}
            rotation-y={-Math.PI / 2}
            scale={[3, 1.2, 1]}
          />
        </Environment>
        <hemisphereLight args={["#f2f5ff", "#5a5d63", 0.9]} />
        <directionalLight position={[0.3, 0.6, 0.4]} intensity={1.6} castShadow />
        <ControllerModel atOrigin />
        <ContactShadows position={[0, -0.0016, 0]} scale={0.4} blur={2} opacity={0.5} far={0.1} />
        <OrbitControls target={[0, 0.012, 0]} makeDefault />
      </Canvas>
    </div>
  );
}
