"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";

function PulseMesh() {
  const meshRef = useRef<Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.x += 0.003;
    meshRef.current.rotation.y += 0.006;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 1.6) * 0.06;
    meshRef.current.scale.setScalar(pulse);
  });

  return (
    <mesh ref={meshRef}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial
        color="#dc2626"
        emissive="#22d3ee"
        emissiveIntensity={0.25}
        roughness={0.35}
        metalness={0.1}
      />
    </mesh>
  );
}

export default function PulseOrb({ size = 96 }: { size?: number }) {
  return (
    <div style={{ width: size, height: size }} className="pointer-events-none">
      <Canvas camera={{ position: [0, 0, 3], fov: 45 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[2, 2, 2]} intensity={1} />
        <PulseMesh />
      </Canvas>
    </div>
  );
}
