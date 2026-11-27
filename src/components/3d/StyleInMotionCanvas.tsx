"use client";

import React, { useRef, useMemo, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF, Center, ContactShadows, Float } from "@react-three/drei";
import * as THREE from "three";

interface StyleInMotionSceneProps {
  progress: number;
  activeColorHex: string;
  isMobile: boolean;
  isTablet: boolean;
}

function GarmentModel({ progress, activeColorHex, isMobile, isTablet }: StyleInMotionSceneProps) {
  const groupRef = useRef<THREE.Group>(null);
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
          // Enhance material properties for realistic luxury outerwear
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.roughness = 0.48;
          mat.metalness = 0.22;
          mat.envMapIntensity = 1.2;
        }
      }
    });
    return clone;
  }, [gltf.scene]);

  // Target values computed from scroll progress (5 stages)
  const targetTransform = useMemo(() => {
    // p in [0, 1]
    const p = Math.min(Math.max(progress, 0), 1);

    let targetX = 0;
    let targetY = 0;
    let targetZ = 0;
    let targetRotX = 0;
    let targetRotY = 0;
    let targetRotZ = 0;
    let targetScale = 2.6;

    if (isMobile) {
      // Mobile choreography: centered, vertical adjustments, controlled rotation
      targetScale = 1.95;
      if (p < 0.25) {
        // Stage 1
        targetX = 0;
        targetY = 0.45;
        targetRotY = 0.3;
        targetRotX = 0.05;
      } else if (p < 0.5) {
        // Stage 2
        const t = (p - 0.25) / 0.25;
        targetX = 0;
        targetY = 0.35 + t * 0.1;
        targetRotY = 0.3 + t * 2.8;
      } else if (p < 0.75) {
        // Stage 3
        const t = (p - 0.5) / 0.25;
        targetX = 0;
        targetY = 0.4;
        targetRotY = 3.1 + t * 1.6;
        targetScale = 2.05;
      } else if (p < 0.9) {
        // Stage 4 (Macro closeup)
        const t = (p - 0.75) / 0.15;
        targetX = 0;
        targetY = -0.1 - t * 0.2;
        targetRotY = 4.7 + t * 0.4;
        targetRotX = 0.15;
        targetScale = 2.7;
      } else {
        // Stage 5 (Finale)
        const t = (p - 0.9) / 0.1;
        targetX = 0;
        targetY = 0.4 - t * 0.1;
        targetRotY = 5.1 - t * 5.1;
        targetScale = 1.95;
      }
    } else if (isTablet) {
      // Tablet choreography: moderate horizontal translation
      targetScale = 2.3;
      if (p < 0.22) {
        targetX = -0.9;
        targetY = 0.0;
        targetRotY = 0.25;
      } else if (p < 0.45) {
        const t = (p - 0.22) / 0.23;
        targetX = -0.9 + t * 1.8;
        targetRotY = 0.25 + t * 2.9;
        targetY = t * 0.1;
      } else if (p < 0.7) {
        const t = (p - 0.45) / 0.25;
        targetX = 0.9 - t * 0.4;
        targetRotY = 3.15 + t * 1.6;
        targetScale = 2.4;
      } else if (p < 0.88) {
        const t = (p - 0.7) / 0.18;
        targetX = 0.5 - t * 0.5;
        targetY = -0.35;
        targetRotY = 4.75;
        targetRotX = 0.18;
        targetScale = 3.2;
      } else {
        const t = (p - 0.88) / 0.12;
        targetX = 0;
        targetY = 0;
        targetRotY = 4.75 - t * 4.75;
        targetScale = 2.3;
      }
    } else {
      // Desktop full choreography: wide horizontal translation across screen
      targetScale = 2.75;
      if (p < 0.22) {
        // Stage 1: Left side, clear front 3/4 angle
        targetX = -1.65;
        targetY = -0.05;
        targetRotY = 0.22;
        targetRotX = 0.03;
      } else if (p < 0.46) {
        // Stage 2: Smooth motion across screen towards right, rotating 180 deg to show back/profile
        const t = (p - 0.22) / 0.24;
        targetX = -1.65 + t * 3.3; // Moves from -1.65 to +1.65
        targetY = -0.05 + Math.sin(t * Math.PI) * 0.18; // Subtle arc lift
        targetRotY = 0.22 + t * 3.0; // Rotates from 0.22 to 3.22
        targetRotX = Math.sin(t * Math.PI) * -0.08;
      } else if (p < 0.72) {
        // Stage 3: Color architecture on right-center, 3D dynamic angles
        const t = (p - 0.46) / 0.26;
        targetX = 1.65 - t * 0.55; // Settles to +1.1
        targetY = 0.0;
        targetRotY = 3.22 + t * 1.8; // Continues spin
        targetRotX = 0.05;
        targetScale = 2.85;
      } else if (p < 0.88) {
        // Stage 4: A Closer Look - zoom in / macro inspection of collar, zip, and seams
        const t = (p - 0.72) / 0.16;
        targetX = 1.1 - t * 1.1; // Centers at 0.0
        targetY = -0.45 - t * 0.2; // Moves down to focus on collar & chest hardware
        targetRotY = 5.02 + t * 0.3; // Slight tilt
        targetRotX = 0.22;
        targetScale = 2.85 + t * 1.25; // Scales up to 4.1 for macro inspection
      } else {
        // Stage 5: Final editorial composition & release
        const t = (p - 0.88) / 0.12;
        targetX = 0.0;
        targetY = -0.65 + t * 0.65;
        targetRotY = 5.32 - t * 5.32; // Resets smoothly to front hero angle
        targetRotX = 0.22 - t * 0.22;
        targetScale = 4.1 - t * 1.35; // Returns to 2.75
      }
    }

    return {
      x: targetX,
      y: targetY,
      z: targetZ,
      rotX: targetRotX,
      rotY: targetRotY,
      rotZ: targetRotZ,
      scale: targetScale,
    };
  }, [progress, isMobile, isTablet]);

  // Smooth lerp on every animation frame for 60fps / 120fps fluid motion
  useFrame((_, delta) => {
    if (!groupRef.current) return;

    // Dampen interpolation for buttery fluid motion
    const factor = Math.min(delta * 7.5, 0.4);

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

    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetTransform.rotX,
      factor
    );
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetTransform.rotY,
      factor
    );
    groupRef.current.rotation.z = THREE.MathUtils.lerp(
      groupRef.current.rotation.z,
      targetTransform.rotZ,
      factor
    );

    const currentScale = groupRef.current.scale.x;
    const nextScale = THREE.MathUtils.lerp(currentScale, targetTransform.scale, factor);
    groupRef.current.scale.set(nextScale, nextScale, nextScale);

    // Colorway tint interpolation across meshes
    const targetColor = new THREE.Color(activeColorHex);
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
        camera={{ position: [0, 0, 4.6], fov: 45 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        dpr={[1, 2]}
      >
        {/* Studio Lighting Rig */}
        <ambientLight intensity={0.8} />
        
        {/* Key Light (Crisp daylight) */}
        <directionalLight
          position={[4, 5, 4]}
          intensity={1.4}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        
        {/* Soft Fill Light (Neutral fill) */}
        <directionalLight position={[-4, 2, -2]} intensity={0.6} color="#FFFFFF" />
        
        {/* Rim Light for Fabric Edge Definition */}
        <directionalLight position={[0, -3, -4]} intensity={0.8} color="#FFE51A" />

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
