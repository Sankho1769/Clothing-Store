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
      // Mobile choreography: centered, appropriate scale to leave space for text
      targetScale = 1.35;
      if (p < 0.25) {
        // Stage 1
        targetX = 0;
        targetY = 0.25;
        targetRotY = 0.25;
        targetRotX = 0.04;
      } else if (p < 0.5) {
        // Stage 2
        const t = (p - 0.25) / 0.25;
        targetX = 0;
        targetY = 0.25 + Math.sin(t * Math.PI) * 0.06;
        targetRotY = 0.25 + t * 3.14;
      } else if (p < 0.75) {
        // Stage 3
        const t = (p - 0.5) / 0.25;
        targetX = 0;
        targetY = 0.25;
        targetRotY = 3.39 + t * 1.57;
        targetScale = 1.40;
      } else if (p < 0.9) {
        // Stage 4 (Macro closeup)
        const t = (p - 0.75) / 0.15;
        targetX = 0;
        targetY = -0.15 - t * 0.1;
        targetRotY = 4.96 + t * 0.2;
        targetRotX = 0.12;
        targetScale = 1.95;
      } else {
        // Stage 5 (Finale)
        const t = (p - 0.9) / 0.1;
        targetX = 0;
        targetY = 0.2 - t * 0.05;
        targetRotY = 5.24 - t * 5.24;
        targetScale = 1.35;
      }
    } else if (isTablet) {
      // Tablet choreography: moderate horizontal translation, balanced proportion
      targetScale = 1.45;
      if (p < 0.22) {
        targetX = -0.85;
        targetY = 0.0;
        targetRotY = 0.25;
      } else if (p < 0.45) {
        const t = (p - 0.22) / 0.23;
        targetX = -0.85 + t * 1.7;
        targetRotY = 0.25 + t * 3.14;
        targetY = Math.sin(t * Math.PI) * 0.07;
      } else if (p < 0.7) {
        const t = (p - 0.45) / 0.25;
        targetX = 0.85 - t * 0.3;
        targetRotY = 3.39 + t * 1.57;
        targetScale = 1.50;
      } else if (p < 0.88) {
        const t = (p - 0.7) / 0.18;
        targetX = 0.45 - t * 0.45;
        targetY = -0.28;
        targetRotY = 4.96;
        targetRotX = 0.14;
        targetScale = 2.15;
      } else {
        const t = (p - 0.88) / 0.12;
        targetX = 0;
        targetY = 0;
        targetRotY = 4.96 - t * 4.96;
        targetScale = 1.45;
      }
    } else {
      // Desktop calibrated choreography: 35-45% viewport width, zero text collision, zero sleeve clipping
      targetScale = 1.65;
      if (p < 0.22) {
        // Stage 1: Left side, clear front 3/4 angle
        targetX = -1.35;
        targetY = 0.0;
        targetRotY = 0.28;
        targetRotX = 0.03;
      } else if (p < 0.46) {
        // Stage 2: Smooth motion across screen towards right, rotating 180 deg to show back/profile
        const t = (p - 0.22) / 0.24;
        targetX = -1.35 + t * 2.7; // Moves smoothly from -1.35 to +1.35
        targetY = Math.sin(t * Math.PI) * 0.1; // Subtle arc lift
        targetRotY = 0.28 + t * 3.14; // Rotates from front to back
        targetRotX = Math.sin(t * Math.PI) * -0.04;
      } else if (p < 0.72) {
        // Stage 3: Color architecture on right, 3D dynamic angles
        const t = (p - 0.46) / 0.26;
        targetX = 1.35 - t * 0.35; // Settles to +1.0
        targetY = 0.0;
        targetRotY = 3.42 + t * 1.57; // Continues spin
        targetRotX = 0.04;
        targetScale = 1.70;
      } else if (p < 0.88) {
        // Stage 4: A Closer Look - macro zoom inspection of collar, zip, and seams
        const t = (p - 0.72) / 0.16;
        targetX = 1.0 - t * 1.0; // Centers at 0.0
        targetY = -0.42 - t * 0.12; // Centers collar & chest hardware
        targetRotY = 4.99 + t * 0.25; // Slight tilt
        targetRotX = 0.15;
        targetScale = 1.70 + t * 0.75; // Zooms up to 2.45 for macro inspection
      } else {
        // Stage 5: Final editorial composition & release
        const t = (p - 0.88) / 0.12;
        targetX = 0.0;
        targetY = -0.54 + t * 0.54;
        targetRotY = 5.24 - t * 5.24; // Resets smoothly to front hero angle
        targetRotX = 0.15 - t * 0.15;
        targetScale = 2.45 - t * 0.80; // Returns to 1.65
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
