"use client";

import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, ContactShadows, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

/**
 * Editorial Fashion Mannequin & Draped Garment Sculpture
 * Strictly fashion-related geometry: Tailored torso, structured shoulders,
 * sculptural silk drape, cinch waist, and signature lemon interior lining.
 */
function EditorialGarmentSculpture() {
  const groupRef = useRef<THREE.Group>(null);
  const drapeRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      // Gentle, luxurious turntable rotation
      groupRef.current.rotation.y = t * 0.2;
    }
    if (drapeRef.current) {
      // Subtle cloth-inspired breathing motion
      drapeRef.current.rotation.z = Math.sin(t * 0.8) * 0.02;
    }
  });

  // Silk Trench PBR Material (Signature Pink with soft sheen)
  const silkPinkMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#F43F91"),
    roughness: 0.45,
    metalness: 0.2,
  });

  // Signature Lemon Piping & Interior Cupro Lining
  const lemonAccentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#FFE51A"),
    roughness: 0.35,
    metalness: 0.4,
  });

  // Mannequin Atelier Stand & Pedestal (Matte Ink Black)
  const standMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#1A1A1A"),
    roughness: 0.7,
    metalness: 0.1,
  });

  return (
    <group ref={groupRef} position={[0, -0.2, 0]}>
      {/* Atelier Studio Pedestal Base */}
      <mesh position={[0, -1.8, 0]} material={standMaterial}>
        <cylinderGeometry args={[0.9, 1.0, 0.15, 36]} />
      </mesh>
      {/* Vertical Support Column */}
      <mesh position={[0, -0.8, 0]} material={standMaterial}>
        <cylinderGeometry args={[0.04, 0.04, 2.0, 16]} />
      </mesh>

      {/* Structured Coat Torso / Shoulders */}
      <mesh position={[0, 1.1, 0]} material={silkPinkMaterial}>
        <cylinderGeometry args={[0.48, 0.62, 0.95, 32]} />
      </mesh>

      {/* Double-Breasted Tailored Lapel Left */}
      <mesh position={[-0.22, 1.1, 0.28]} rotation={[0.1, 0.2, 0.1]} material={silkPinkMaterial}>
        <boxGeometry args={[0.3, 0.7, 0.04]} />
      </mesh>
      {/* Double-Breasted Tailored Lapel Right */}
      <mesh position={[0.22, 1.1, 0.28]} rotation={[0.1, -0.2, -0.1]} material={silkPinkMaterial}>
        <boxGeometry args={[0.3, 0.7, 0.04]} />
      </mesh>

      {/* Signature Lemon Contrast Collar Piping */}
      <mesh position={[0, 1.55, 0]} material={lemonAccentMaterial}>
        <torusGeometry args={[0.42, 0.025, 16, 48]} />
      </mesh>

      {/* Structured Raglan Sleeves Left & Right */}
      <mesh position={[-0.72, 0.88, 0]} rotation={[0, 0, 0.28]} material={silkPinkMaterial}>
        <cylinderGeometry args={[0.2, 0.16, 1.15, 24]} />
      </mesh>
      <mesh position={[0.72, 0.88, 0]} rotation={[0, 0, -0.28]} material={silkPinkMaterial}>
        <cylinderGeometry args={[0.2, 0.16, 1.15, 24]} />
      </mesh>

      {/* Architectural Cinch Belt & Buckle */}
      <mesh position={[0, 0.65, 0]}>
        <torusGeometry args={[0.62, 0.04, 16, 48]} />
        <meshStandardMaterial color="#111111" roughness={0.3} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0.65, 0.62]}>
        <boxGeometry args={[0.15, 0.12, 0.04]} />
        <meshStandardMaterial color="#FFE51A" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Flared Architectural Silk Drapery Skirt */}
      <mesh ref={drapeRef} position={[0, -0.2, 0]} material={silkPinkMaterial}>
        <cylinderGeometry args={[0.62, 1.25, 1.6, 36, 1, true]} />
      </mesh>

      {/* Interior Lemon Silk Lining (Peeking through hem) */}
      <mesh position={[0, -0.2, 0]} scale={[0.98, 0.98, 0.98]} material={lemonAccentMaterial}>
        <cylinderGeometry args={[0.6, 1.22, 1.56, 36, 1, true]} />
      </mesh>
    </group>
  );
}

export function HeroScene3D() {
  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: [0, 0.4, 4.2], fov: 42 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      >
        {/* Studio Three-Point Fashion Lighting */}
        <ambientLight intensity={1.2} />
        <directionalLight position={[4, 6, 5]} intensity={2.0} color="#FFFFFF" castShadow />
        <directionalLight position={[-4, 3, -3]} intensity={1.0} color="#FFE51A" />
        <pointLight position={[0, -1, 3]} intensity={0.6} color="#F43F91" />

        <Float speed={1.2} rotationIntensity={0.15} floatIntensity={0.2}>
          <EditorialGarmentSculpture />
        </Float>

        <ContactShadows position={[0, -1.9, 0]} opacity={0.5} scale={6} blur={2.2} far={4} color="#000000" />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate={false} />
      </Canvas>
    </div>
  );
}
