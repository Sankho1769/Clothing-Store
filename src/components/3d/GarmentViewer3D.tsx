"use client";

import React, { useRef, useState, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Float, Center, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { RotateCcw, Image as ImageIcon, Box } from "lucide-react";

interface GarmentMeshProps {
  colorHex: string;
  type?: "coat" | "dress" | "shirt" | "knit";
}

function GarmentMesh({ colorHex, type = "coat" }: GarmentMeshProps) {
  const meshRef = useRef<THREE.Group>(null);

  // Subtle floating and fabric breathing motion
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.15;
    }
  });

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.65,
    metalness: 0.15,
  });

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#FFE51A"), // Signature Lemon Yellow piping
    roughness: 0.4,
    metalness: 0.2,
  });

  return (
    <group ref={meshRef}>
      {/* Upper Torso & Collar */}
      <mesh position={[0, 1.2, 0]} material={material}>
        <cylinderGeometry args={[0.55, 0.7, 0.9, 32]} />
      </mesh>

      {/* Signature Lemon Seam Piping */}
      <mesh position={[0, 1.66, 0]} material={accentMaterial}>
        <torusGeometry args={[0.52, 0.03, 16, 64]} />
      </mesh>

      {/* Shoulders and Sleeves */}
      <mesh position={[-0.85, 1.0, 0]} rotation={[0, 0, 0.3]} material={material}>
        <cylinderGeometry args={[0.24, 0.2, 1.2, 24]} />
      </mesh>
      <mesh position={[0.85, 1.0, 0]} rotation={[0, 0, -0.3]} material={material}>
        <cylinderGeometry args={[0.24, 0.2, 1.2, 24]} />
      </mesh>

      {/* Flared Architectural Drapery / Skirt Section */}
      <mesh position={[0, -0.1, 0]} material={material}>
        <cylinderGeometry args={[0.7, 1.35, 1.8, 36, 1, true]} />
      </mesh>

      {/* Internal Satin Cupro Lining */}
      <mesh position={[0, -0.1, 0]} material={accentMaterial} scale={[0.98, 0.98, 0.98]}>
        <cylinderGeometry args={[0.68, 1.3, 1.76, 36, 1, true]} />
      </mesh>

      {/* Cinch Belt & Buckle */}
      <mesh position={[0, 0.75, 0]}>
        <torusGeometry args={[0.72, 0.05, 16, 64]} />
        <meshStandardMaterial color="#111111" roughness={0.3} />
      </mesh>
    </group>
  );
}

interface GarmentViewer3DProps {
  colorHex: string;
  staticFallbackImage: string;
  title: string;
  modelType?: "coat" | "dress" | "shirt" | "knit";
}

export function GarmentViewer3D({
  colorHex,
  staticFallbackImage,
  title,
  modelType = "coat",
}: GarmentViewer3DProps) {
  const [useFallback2D, setUseFallback2D] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const controlsRef = useRef<any>(null);

  const handleResetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  return (
    <div className="relative w-full aspect-[4/5] bg-brand-neutral border border-brand-border overflow-hidden group">
      
      {/* Top Controls Strip */}
      <div className="absolute top-3 sm:top-4 left-3 sm:left-4 right-3 sm:right-4 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="bg-brand-black/90 text-white text-[9px] sm:text-[10px] font-bold px-2.5 sm:px-3 py-1 sm:py-1.5 flex items-center gap-1.5 pointer-events-auto shadow-sm">
          <Box size={12} className="text-brand-lemon" />
          <span>3D WEBGL</span>
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          {/* Camera Reset */}
          {!useFallback2D && (
            <button
              onClick={handleResetCamera}
              className="bg-white/90 hover:bg-white text-brand-black p-1.5 sm:p-2 shadow-sm text-xs transition-colors hit-slop"
              aria-label="Reset 3D camera"
              title="Reset Camera View"
            >
              <RotateCcw size={13} />
            </button>
          )}

          {/* Accessible 2D Fallback Toggle */}
          <button
            onClick={() => setUseFallback2D(!useFallback2D)}
            className="bg-white/90 hover:bg-white text-brand-black text-[10px] sm:text-[11px] font-semibold px-2.5 sm:px-3 py-1 sm:py-1.5 shadow-sm transition-colors hit-slop flex items-center gap-1"
            aria-label={useFallback2D ? "Switch to 3D interactive viewer" : "Switch to static 2D photos"}
          >
            <ImageIcon size={12} />
            <span>{useFallback2D ? "3D" : "2D Photos"}</span>
          </button>
        </div>
      </div>

      {/* Interactive 3D Canvas OR 2D Accessible Fallback */}
      {useFallback2D ? (
        <div className="w-full h-full">
          <img
            src={staticFallbackImage}
            alt={title}
            className="w-full h-full object-cover animate-in fade-in duration-300"
          />
        </div>
      ) : (
        <div className="w-full h-full cursor-grab active:cursor-grabbing">
          <Canvas
            camera={{ position: [0, 0, 4.2], fov: 45 }}
            dpr={[1, 2]}
            gl={{ preserveDrawingBuffer: true, antialias: true }}
            onPointerDown={() => setIsRotating(true)}
            onPointerUp={() => setIsRotating(false)}
          >
            <ambientLight intensity={1.2} />
            <directionalLight position={[5, 8, 5]} intensity={1.8} castShadow />
            <directionalLight position={[-5, 4, -3]} intensity={0.9} color="#FFE51A" />
            <pointLight position={[0, -2, 2]} intensity={0.5} color="#F43F91" />

            <Suspense fallback={null}>
              <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.3}>
                <Center>
                  <GarmentMesh colorHex={colorHex} type={modelType} />
                </Center>
              </Float>
              <ContactShadows position={[0, -1.8, 0]} opacity={0.4} scale={5} blur={2.4} far={4} />
            </Suspense>

            <OrbitControls
              ref={controlsRef}
              enablePan={false}
              minDistance={2.5}
              maxDistance={6.0}
              minPolarAngle={Math.PI / 4}
              maxPolarAngle={Math.PI / 1.7}
              dampingFactor={0.05}
            />
          </Canvas>

          {/* Interactive Drag Hint Pill */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none bg-brand-black/85 text-brand-softLemon text-[10px] font-semibold tracking-wider uppercase px-4 py-1.5 rounded-full shadow-subtle flex items-center gap-2">
            <span>⟳ DRAG TO ROTATE 360° • PINCH TO ZOOM</span>
          </div>
        </div>
      )}
    </div>
  );
}
