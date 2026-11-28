"use client";

import React, { useRef, useMemo, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF, Center, ContactShadows, Float } from "@react-three/drei";
import * as THREE from "three";
import {
  GARMENT_STAGES,
  GarmentStageConfig,
  getGarmentOpacities,
  interpolateHeroKeyframes,
} from "@/lib/motion/motion-tokens";

interface SingleGarmentProps {
  config: GarmentStageConfig;
  opacity: number;
  activeColorHex: string;
}

/**
 * Individual Garment Mesh Renderer with garment-specific PBR materials and physics dynamics
 */
function SingleGarmentMesh({ config, opacity, activeColorHex }: SingleGarmentProps) {
  const meshGroupRef = useRef<THREE.Group>(null);
  const gltf = useGLTF(config.modelFile);

  // Clone scene with unique material instances for PBR fabric appearance
  const clonedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          mesh.material = (mesh.material as THREE.Material).clone();
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.map = null; // Clean PBR surface for rich brand colorway
          mat.roughness = config.material.roughness;
          mat.metalness = config.material.metalness;
          mat.envMapIntensity = config.material.envMapIntensity;
          mat.color = new THREE.Color(config.baseColorHex);
          mat.transparent = true;
          mat.opacity = opacity;
        }
      }
    });
    return clone;
  }, [gltf.scene, config]);

  // Garment-specific fabric physics and opacity updates
  useFrame((state) => {
    if (!meshGroupRef.current) return;

    // Visibility cull when completely faded
    if (opacity <= 0.001) {
      meshGroupRef.current.visible = false;
      return;
    }
    meshGroupRef.current.visible = true;

    const time = state.clock.getElapsedTime();

    // Natural secondary fabric movement based on garment characteristics
    if (config.stageIndex === 2) {
      // Party Dress: Flowing silk hem sway catching runway breeze
      meshGroupRef.current.rotation.z =
        Math.sin(time * config.dynamics.swayFrequency) * config.dynamics.swayIntensity;
      meshGroupRef.current.rotation.x =
        Math.cos(time * (config.dynamics.swayFrequency * 0.75)) *
        (config.dynamics.swayIntensity * 0.6);
    } else if (config.stageIndex === 3) {
      // Streetwear Hoodie: Snappy urban hover cadence
      meshGroupRef.current.position.y =
        Math.sin(time * config.dynamics.swayFrequency) * config.dynamics.swayIntensity;
    } else if (config.stageIndex === 0) {
      // Blazer: Subtle breathing float
      meshGroupRef.current.rotation.z =
        Math.sin(time * config.dynamics.swayFrequency) * config.dynamics.swayIntensity;
    } else if (config.stageIndex === 4) {
      // Kids' Fashion: Gentle buoyant playful tilt
      meshGroupRef.current.rotation.y =
        Math.sin(time * config.dynamics.swayFrequency) * (config.dynamics.swayIntensity * 1.5);
    } else {
      // Formal Suiting: Disciplined, structured posture
      meshGroupRef.current.rotation.z = 0;
      meshGroupRef.current.position.y = 0;
    }

    // Material opacity and color tint updates
    const targetColor = new THREE.Color(config.baseColorHex);
    clonedScene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat) {
          mat.opacity = THREE.MathUtils.lerp(mat.opacity, opacity, 0.25);
          mat.transparent = mat.opacity < 0.999;
          mat.depthWrite = mat.opacity > 0.45;
          if (mat.color) {
            mat.color.lerp(targetColor, 0.1);
          }
        }
      }
    });
  });

  return (
    <group ref={meshGroupRef}>
      <Center>
        <primitive object={clonedScene} scale={config.baseScale} />
      </Center>
    </group>
  );
}

interface MultiGarmentSceneProps {
  progress: number;
  activeColorHex: string;
  isMobile: boolean;
  isTablet: boolean;
  onLoaded?: () => void;
}

/**
 * Unified Multi-Garment Stage Container
 * Orchestrates all 10 animation principles across the shared 3D coordinate space
 */
function MultiGarmentScene({
  progress,
  activeColorHex,
  isMobile,
  isTablet,
  onLoaded,
}: MultiGarmentSceneProps) {
  const globalGroupRef = useRef<THREE.Group>(null);
  const followThroughRef = useRef(0);
  const prevYRef = useRef(0);

  // Compute opacities across all 5 garments (always sums to 1.0)
  const opacities = useMemo(() => getGarmentOpacities(progress), [progress]);

  // Target spatial keyframe transform from declarative timeline
  const targetTransform = useMemo(() => {
    return interpolateHeroKeyframes(progress, isMobile, isTablet);
  }, [progress, isMobile, isTablet]);

  // Principle 06 (Slow In, Slow Out), Principle 01 (Squash & Stretch), Principle 05 (Follow Through)
  useFrame((_, delta) => {
    if (!globalGroupRef.current) return;

    // Principle 06: Slow In, Slow Out framerate-independent lerp damping
    const factor = Math.min(delta * 7.5, 0.38);

    // Primary position interpolation along curved trajectory (Principle 07: Moving in Arcs)
    globalGroupRef.current.position.x = THREE.MathUtils.lerp(
      globalGroupRef.current.position.x,
      targetTransform.x,
      factor
    );
    globalGroupRef.current.position.y = THREE.MathUtils.lerp(
      globalGroupRef.current.position.y,
      targetTransform.y,
      factor
    );
    globalGroupRef.current.position.z = THREE.MathUtils.lerp(
      globalGroupRef.current.position.z,
      targetTransform.z,
      factor
    );

    // Principle 05: Follow Through — rotational settling lag behind primary motion
    const rotDeltaY = targetTransform.rotY - globalGroupRef.current.rotation.y;
    followThroughRef.current = THREE.MathUtils.lerp(
      followThroughRef.current,
      rotDeltaY * 0.06,
      factor * 0.8
    );

    globalGroupRef.current.rotation.x = THREE.MathUtils.lerp(
      globalGroupRef.current.rotation.x,
      targetTransform.rotX,
      factor
    );
    globalGroupRef.current.rotation.y = THREE.MathUtils.lerp(
      globalGroupRef.current.rotation.y,
      targetTransform.rotY + followThroughRef.current,
      factor
    );
    globalGroupRef.current.rotation.z = THREE.MathUtils.lerp(
      globalGroupRef.current.rotation.z,
      targetTransform.rotZ,
      factor
    );

    // Principle 01: Squash & Stretch — subtle physical volume-preserving deformation
    const velocityY = globalGroupRef.current.position.y - prevYRef.current;
    prevYRef.current = globalGroupRef.current.position.y;
    const squashFactor = THREE.MathUtils.clamp(1.0 + Math.abs(velocityY) * 0.12, 1.0, 1.03);
    const squashXZ = 1.0 / Math.sqrt(squashFactor);

    const currentBaseScale = globalGroupRef.current.scale.y / squashFactor || targetTransform.scale;
    const nextBaseScale = THREE.MathUtils.lerp(currentBaseScale, targetTransform.scale, factor);
    globalGroupRef.current.scale.set(
      nextBaseScale * squashXZ,
      nextBaseScale * squashFactor,
      nextBaseScale * squashXZ
    );
  });

  // Active stage index
  const activeStageIdx = useMemo(() => {
    if (progress < 0.20) return 0;
    if (progress < 0.40) return 1;
    if (progress < 0.60) return 2;
    if (progress < 0.80) return 3;
    return 4;
  }, [progress]);

/**
 * Helper component that monitors active WebGL frame rendering
 * Guarantees onLoaded is only dispatched after real frames render to the canvas
 */
function FrameRenderNotifier({ onLoaded }: { onLoaded?: () => void }) {
  const frameCount = useRef(0);
  const notified = useRef(false);

  useFrame(() => {
    if (!notified.current) {
      frameCount.current++;
      if (frameCount.current >= 3) {
        notified.current = true;
        if (onLoaded) {
          onLoaded();
        }
      }
    }
  });

  return null;
}

  return (
    <group ref={globalGroupRef}>
      <FrameRenderNotifier onLoaded={onLoaded} />
      <Float
        speed={1.0}
        rotationIntensity={0.06}
        floatIntensity={0.12}
        floatingRange={[-0.04, 0.04]}
      >
        {GARMENT_STAGES.map((config, idx) => (
          <React.Suspense key={config.id} fallback={null}>
            <SingleGarmentMesh
              config={config}
              opacity={opacities[idx]}
              activeColorHex={activeColorHex}
            />
          </React.Suspense>
        ))}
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
  onError?: () => void;
}

export function StyleInMotionCanvas({
  progress,
  activeColorHex,
  isMobile,
  isTablet,
  onLoaded,
  onError,
}: StyleInMotionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      console.warn("WebGL Context Lost in StyleInMotionCanvas — restoring fallback poster");
      if (onError) onError();
    };

    canvas.addEventListener("webglcontextlost", handleContextLost);
    return () => {
      canvas.removeEventListener("webglcontextlost", handleContextLost);
    };
  }, [onError]);

  return (
    <div className="w-full h-full relative pointer-events-none">
      <Canvas
        ref={canvasRef}
        camera={{ position: [0, 0, 5.2], fov: 42 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        dpr={[1, 2]}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            if (onError) onError();
          });
        }}
      >
        {/* Diffused Studio Daylight Lighting Environment */}
        <ambientLight intensity={0.92} />

        {/* Key Light (Soft directional daylight sculpting lapel seams and shoulder lines) */}
        <directionalLight
          position={[4, 5, 4]}
          intensity={1.15}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />

        {/* Neutral Fill Light (Softens lateral shadows without flattening volume) */}
        <directionalLight position={[-4, 2, 2]} intensity={0.55} color="#FFFFFF" />

        {/* Studio Floor Bounce Light (Simulates warm studio floor reflection into under-drape) */}
        <directionalLight position={[0, -3, 3]} intensity={0.25} color="#FFFBE6" />

        {/* Rim / Silhouette Definition (Highlights collar edges and hem silhouettes) */}
        <directionalLight position={[0, 3, -4]} intensity={0.4} color="#FFFFFF" />

        {/* Multi-Garment Runway Scene */}
        <React.Suspense fallback={null}>
          <MultiGarmentScene
            progress={progress}
            activeColorHex={activeColorHex}
            isMobile={isMobile}
            isTablet={isTablet}
            onLoaded={onLoaded}
          />
        </React.Suspense>

        {/* Contact Shadow on Studio Runway Floor */}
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

// Preload ALL 5 multi-garment models immediately at module top-level
useGLTF.preload("/models/clothing_jacket.glb");
useGLTF.preload("/models/clothing_formal_suit.glb");
useGLTF.preload("/models/clothing_dress.glb");
useGLTF.preload("/models/clothing_streetwear_outfit.glb");
useGLTF.preload("/models/clothing_kids_outfit.glb");
