"use client";

import React, { useRef, useMemo, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF, Center, ContactShadows, Float } from "@react-three/drei";
import * as THREE from "three";
import { interpolateHeroKeyframes } from "@/lib/motion/motion-tokens";

interface StyleInMotionSceneProps {
  progress: number;
  activeColorHex: string;
  isMobile: boolean;
  isTablet: boolean;
}

function GarmentModel({ progress, activeColorHex, isMobile, isTablet }: StyleInMotionSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const followThroughRef = useRef(0);
  const prevYRef = useRef(0);
  const gltf = useGLTF("/models/jacket.glb");

  // Clone scene so materials can be uniquely modified
  const clonedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          mesh.material = (mesh.material as THREE.Material).clone();
          // High-fashion matte tailored fabric material (not glossy / plastic)
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.map = null;
          mat.roughness = 0.82; // Soft matte tailored wool/twill texture
          mat.metalness = 0.03; // Dielectric natural fiber, zero plastic sheen
          mat.envMapIntensity = 0.35; // Soft ambient environment reflection
          mat.color.set(activeColorHex);
        }
      }
    });
    return clone;
  }, [gltf.scene]);

  // Principle 04 (Pose to Pose) & Principle 07 (Moving in Arcs):
  // Declarative keyframe interpolation across 0%, 10%, 25%, 40%, 50%, 60%, 75%, 90%, 100%
  const targetTransform = useMemo(() => {
    return interpolateHeroKeyframes(progress, isMobile, isTablet);
  }, [progress, isMobile, isTablet]);

  // Principle 06 (Slow In, Slow Out) & Principle 01 (Squash & Stretch) & Principle 05 (Follow Through)
  useFrame((_, delta) => {
    if (!groupRef.current) return;

    // Principle 06: Slow In, Slow Out framerate-independent lerp damping
    const factor = Math.min(delta * 7.5, 0.38);

    // Primary position interpolation along curved trajectory
    groupRef.current.position.x = THREE.MathUtils.lerp(
      groupRef.current.position.x,
      targetTransform.x,
      factor
    );
    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      targetTransform.y,
      factor
    );
    groupRef.current.position.z = THREE.MathUtils.lerp(
      groupRef.current.position.z,
      targetTransform.z,
      factor
    );

    // Principle 05: Follow Through — rotational settling lag behind primary motion
    const rotDeltaY = targetTransform.rotY - groupRef.current.rotation.y;
    followThroughRef.current = THREE.MathUtils.lerp(
      followThroughRef.current,
      rotDeltaY * 0.06,
      factor * 0.8
    );

    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetTransform.rotX,
      factor
    );
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetTransform.rotY + followThroughRef.current,
      factor
    );
    groupRef.current.rotation.z = THREE.MathUtils.lerp(
      groupRef.current.rotation.z,
      targetTransform.rotZ,
      factor
    );

    // Principle 01: Squash & Stretch — subtle physical volume-preserving deformation on vertical acceleration
    const velocityY = groupRef.current.position.y - prevYRef.current;
    prevYRef.current = groupRef.current.position.y;
    const squashFactor = THREE.MathUtils.clamp(1.0 + Math.abs(velocityY) * 0.12, 1.0, 1.03);
    const squashXZ = 1.0 / Math.sqrt(squashFactor); // Preserves exact physical volume

    const currentBaseScale = groupRef.current.scale.y / squashFactor || targetTransform.scale;
    const nextBaseScale = THREE.MathUtils.lerp(currentBaseScale, targetTransform.scale, factor);
    groupRef.current.scale.set(
      nextBaseScale * squashXZ,
      nextBaseScale * squashFactor,
      nextBaseScale * squashXZ
    );

    // Principle 08: Secondary Action — Colorway tint interpolation across meshes
    const targetColor = new THREE.Color(targetTransform.colorHex || activeColorHex);
    clonedScene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat && mat.color) {
          mat.color.lerp(targetColor, factor * 0.9);
        }
      }
    });
  });

  return (
    <group ref={groupRef}>
      <Float
        speed={1.2}
        rotationIntensity={0.08}
        floatIntensity={0.15}
        floatingRange={[-0.05, 0.05]}
      >
        <Center>
          <primitive object={clonedScene} />
        </Center>
      </Float>
    </group>
  );
}

export interface StyleInMotionCanvasProps {
  progress: number;
  activeColorHex: string;
  isMobile: boolean;
  isTablet: boolean;
  onLoaded?: () => void;
}

export function StyleInMotionCanvas({
  progress,
  activeColorHex,
  isMobile,
  isTablet,
  onLoaded,
}: StyleInMotionCanvasProps) {
  useEffect(() => {
    if (onLoaded) {
      onLoaded();
    }
  }, [onLoaded]);

  return (
    <div className="w-full h-full relative pointer-events-none">
      <Canvas
        camera={{ position: [0, 0, 5.2], fov: 42 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        dpr={[1, 2]}
      >
        {/* Diffused Studio Daylight for Matte Luxury Outerwear */}
        <ambientLight intensity={0.9} />
        
        {/* Key Light (Soft directional daylight) */}
        <directionalLight
          position={[4, 5, 4]}
          intensity={1.1}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        
        {/* Soft Neutral Fill Light */}
        <directionalLight position={[-4, 2, 2]} intensity={0.5} color="#FFFFFF" />
        
        {/* Subtle Rim / Edge Definition */}
        <directionalLight position={[0, 3, -4]} intensity={0.35} color="#FFFFFF" />

        {/* 3D Garment Model Subject */}
        <React.Suspense fallback={null}>
          <GarmentModel
            progress={progress}
            activeColorHex={activeColorHex}
            isMobile={isMobile}
            isTablet={isTablet}
          />
        </React.Suspense>

        {/* Contact Shadow on Floor */}
        <ContactShadows
          position={[0, -1.5, 0]}
          opacity={0.35}
          scale={7}
          blur={1.8}
          far={3}
          resolution={512}
          color="#000000"
        />
      </Canvas>
    </div>
  );
}

// Preload the GLB asset
useGLTF.preload("/models/jacket.glb");
