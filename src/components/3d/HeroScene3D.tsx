"use client";

import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

function RotatingSculpture() {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = state.clock.elapsedTime * 0.25;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.2) * 0.1;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Outer Luxury Ribbon in Signature Pink */}
      <mesh>
        <torusKnotGeometry args={[1.1, 0.32, 128, 32, 2, 3]} />
        <meshStandardMaterial
          color="#F43F91"
          roughness={0.25}
          metalness={0.8}
        />
      </mesh>

      {/* Inner Accent Ring in Lemon Yellow */}
      <mesh scale={[0.8, 0.8, 0.8]}>
        <torusGeometry args={[1.5, 0.06, 16, 64]} />
        <meshStandardMaterial
          color="#FFE51A"
          roughness={0.2}
          metalness={0.9}
        />
      </mesh>
    </group>
  );
}

export function HeroScene3D() {
  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: [0, 0, 4.5], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={1.5} />
        <directionalLight position={[4, 6, 4]} intensity={2.2} />
        <directionalLight position={[-4, -3, -2]} intensity={1.0} color="#FFE51A" />
        <pointLight position={[0, 0, 3]} intensity={0.8} color="#F43F91" />

        <Float speed={2} rotationIntensity={0.3} floatIntensity={0.5}>
          <RotatingSculpture />
        </Float>

        <OrbitControls enableZoom={false} enablePan={false} autoRotate={false} />
      </Canvas>
    </div>
  );
}
