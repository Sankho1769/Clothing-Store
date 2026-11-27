"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface GarmentConfig {
  id: string;
  name: string;
  category: string;
  modelUrl: string;
  defaultColor: string;
  defaultRoughness: number;
  defaultMetalness: number;
  cameraDistance: number;
  cameraTargetY: number;
}

const GARMENTS: GarmentConfig[] = [
  {
    id: "blazer",
    name: "Contemporary Women's Blazer",
    category: "Women's Collection",
    modelUrl: "/models/clothing_jacket.glb",
    defaultColor: "#E892A2",
    defaultRoughness: 0.6,
    defaultMetalness: 0.1,
    cameraDistance: 1.6,
    cameraTargetY: 0,
  },
  {
    id: "formal",
    name: "Complete Men's Formal Suit (Jacket & Trousers)",
    category: "Men's Tailoring",
    modelUrl: "/models/clothing_formal_suit.glb",
    defaultColor: "#1E242B",
    defaultRoughness: 0.74,
    defaultMetalness: 0.05,
    cameraDistance: 2.1,
    cameraTargetY: 0,
  },
  {
    id: "dress",
    name: "Silk Evening Party Dress",
    category: "Evening & Occasion",
    modelUrl: "/models/clothing_dress.glb",
    defaultColor: "#FFE51A",
    defaultRoughness: 0.5,
    defaultMetalness: 0.1,
    cameraDistance: 1.8,
    cameraTargetY: 0,
  },
  {
    id: "streetwear",
    name: "Streetwear Outfit (Boxy Hoodie & Denim)",
    category: "Modern Casual",
    modelUrl: "/models/clothing_streetwear_outfit.glb",
    defaultColor: "#475569",
    defaultRoughness: 0.85,
    defaultMetalness: 0.05,
    cameraDistance: 2.1,
    cameraTargetY: 0,
  },
  {
    id: "kids",
    name: "Kids Coordinated Outfit (Tee & Shorts)",
    category: "Kids Atelier",
    modelUrl: "/models/clothing_kids_outfit.glb",
    defaultColor: "#F43F91",
    defaultRoughness: 0.8,
    defaultMetalness: 0.05,
    cameraDistance: 1.6,
    cameraTargetY: 0,
  },
  {
    id: "trench",
    name: "Classic Belted Trench Coat",
    category: "Outerwear Collection",
    modelUrl: "/models/clothing_trenchcoat.glb",
    defaultColor: "#2B2D42",
    defaultRoughness: 0.55,
    defaultMetalness: 0.15,
    cameraDistance: 2.2,
    cameraTargetY: 0,
  },
  {
    id: "field-jacket",
    name: "Heritage Field Jacket (Reference)",
    category: "Outerwear Archive",
    modelUrl: "/models/jacket.glb",
    defaultColor: "#DDA15E",
    defaultRoughness: 0.6,
    defaultMetalness: 0.1,
    cameraDistance: 2.2,
    cameraTargetY: 0,
  },
];

const PRESET_ANGLES = [
  { label: "Front (0°)", angle: 0 },
  { label: "3/4 View (45°)", angle: Math.PI / 4 },
  { label: "Profile (90°)", angle: Math.PI / 2 },
  { label: "Rear (180°)", angle: Math.PI },
  { label: "Profile (270°)", angle: (3 * Math.PI) / 2 },
];

const PALETTE_SWATCHES = [
  { name: "Blush Pink", hex: "#E892A2" },
  { name: "Obsidian Noir", hex: "#1A1A1A" },
  { name: "Emerald Silk", hex: "#1B4332" },
  { name: "Deep Navy", hex: "#2B2D42" },
  { name: "Terracotta", hex: "#E07A5F" },
  { name: "Oatmeal Cream", hex: "#E9D8A6" },
  { name: "Clean Chalk", hex: "#F8F9FA" },
];

export default function DevGarmentsPage() {
  const [selectedGarmentId, setSelectedGarmentId] = useState<string>("blazer");
  const [currentColor, setCurrentColor] = useState<string>("#E892A2");
  const [roughness, setRoughness] = useState<number>(0.6);
  const [metalness, setMetalness] = useState<number>(0.1);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [currentAngle, setCurrentAngle] = useState<number>(0);

  const [metrics, setMetrics] = useState<{
    status: string;
    loadTimeMs: number;
    vertices: number;
    triangles: number;
    bbox: { x: number; y: number; z: number };
    meshName: string;
  }>({
    status: "Initializing",
    loadTimeMs: 0,
    vertices: 0,
    triangles: 0,
    bbox: { x: 0, y: 0, z: 0 },
    meshName: "",
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const garmentMeshRef = useRef<THREE.Mesh | null>(null);
  const garmentPivotRef = useRef<THREE.Group | null>(null);

  const activeGarment = GARMENTS.find((g) => g.id === selectedGarmentId) || GARMENTS[0];

  // Initialize Three.js Scene
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.clientWidth || 800;
    const height = canvas.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#F8F9FA");
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0, 2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    rendererRef.current = renderer;

    // Lighting setup
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(3, 4, 3);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfff5ea, 0.7);
    fillLight.position.set(-3, 2, -2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xddeeff, 0.9);
    rimLight.position.set(0, 3, -4);
    scene.add(rimLight);

    // Pivot group for rotation
    const pivot = new THREE.Group();
    scene.add(pivot);
    garmentPivotRef.current = pivot;

    // Render loop
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (garmentPivotRef.current && autoRotate) {
        garmentPivotRef.current.rotation.y += 0.008;
      }
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!canvas || !renderer || !camera) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, []);

  // Update Garment when selection changes
  useEffect(() => {
    if (!sceneRef.current || !garmentPivotRef.current) return;

    setMetrics((prev) => ({ ...prev, status: `Loading ${activeGarment.modelUrl}...` }));
    setCurrentColor(activeGarment.defaultColor);
    setRoughness(activeGarment.defaultRoughness);
    setMetalness(activeGarment.defaultMetalness);

    // Adjust camera distance
    if (cameraRef.current) {
      cameraRef.current.position.set(0, activeGarment.cameraTargetY, activeGarment.cameraDistance);
      cameraRef.current.lookAt(0, activeGarment.cameraTargetY, 0);
    }

    const t0 = performance.now();
    const loader = new GLTFLoader();

    loader.load(
      activeGarment.modelUrl,
      (gltf) => {
        const loadDuration = performance.now() - t0;
        const pivot = garmentPivotRef.current;
        if (!pivot) return;

        // Clear existing mesh in pivot
        while (pivot.children.length > 0) {
          pivot.remove(pivot.children[0]);
        }

        const sceneClone = gltf.scene.clone(true);
        const meshes: THREE.Mesh[] = [];
        let totalVerts = 0;
        let totalTris = 0;

        sceneClone.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            m.castShadow = true;
            m.receiveShadow = true;
            const geom = m.geometry;
            const vertCount = geom.attributes.position ? geom.attributes.position.count : 0;
            const triCount = geom.index ? geom.index.count / 3 : vertCount / 3;
            totalVerts += vertCount;
            totalTris += Math.round(triCount);
            meshes.push(m);
          }
        });

        if (meshes.length === 0) {
          setMetrics((prev) => ({ ...prev, status: "Error: No mesh found in GLB" }));
          return;
        }

        // Center entire scene object
        const box = new THREE.Box3().setFromObject(sceneClone);
        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        box.getCenter(center);
        box.getSize(size);
        sceneClone.position.sub(center);

        const material = new THREE.MeshStandardMaterial({
          color: new THREE.Color(activeGarment.defaultColor),
          roughness: activeGarment.defaultRoughness,
          metalness: activeGarment.defaultMetalness,
          wireframe: false,
          side: THREE.DoubleSide,
        });

        meshes.forEach((m) => {
          m.material = material;
        });

        garmentMeshRef.current = meshes[0];
        pivot.add(sceneClone);
        pivot.rotation.y = currentAngle;

        setMetrics({
          status: "Verified & Rendered",
          loadTimeMs: Math.round(loadDuration),
          vertices: totalVerts,
          triangles: totalTris,
          bbox: {
            x: parseFloat(size.x.toFixed(3)),
            y: parseFloat(size.y.toFixed(3)),
            z: parseFloat(size.z.toFixed(3)),
          },
          meshName: meshes.map((m) => m.name || "mesh").join(" + ") || activeGarment.id,
        });
      },
      undefined,
      (err: unknown) => {
        console.error("Failed to load model:", err);
        const errMsg = err instanceof Error ? err.message : String(err);
        setMetrics((prev) => ({ ...prev, status: `Error: ${errMsg}` }));
      }
    );
  }, [selectedGarmentId]);

  // Update Material Properties dynamically across all meshes
  useEffect(() => {
    if (garmentPivotRef.current) {
      garmentPivotRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat) {
            mat.color.set(currentColor);
            mat.roughness = roughness;
            mat.metalness = metalness;
            mat.wireframe = wireframe;
            mat.needsUpdate = true;
          }
        }
      });
    }
  }, [currentColor, roughness, metalness, wireframe]);

  // Set rotation angle
  const handleAngleChange = (angle: number) => {
    setCurrentAngle(angle);
    setAutoRotate(false);
    if (garmentPivotRef.current) {
      garmentPivotRef.current.rotation.y = angle;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] flex flex-col font-sans">
      {/* Dev Header */}
      <header className="bg-white border-b border-neutral-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <span className="bg-[#E892A2] text-white text-xs font-semibold px-2.5 py-1 rounded tracking-wide uppercase">
            Internal Dev Environment
          </span>
          <h1 className="text-xl font-bold tracking-tight text-neutral-900">
            Garment 3D Verification Lab
          </h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Link
            href="/"
            className="text-neutral-600 hover:text-neutral-900 font-medium transition-colors"
          >
            ← Back to Storefront
          </Link>
          <Link
            href="/shop"
            className="bg-neutral-900 text-white px-4 py-1.5 rounded text-xs font-semibold tracking-wide uppercase hover:bg-neutral-800 transition-colors"
          >
            Go to /shop
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 max-w-7xl mx-auto w-full">
        {/* Left: 3D Stage (8 cols) */}
        <section className="lg:col-span-8 flex flex-col gap-4">
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden relative flex-1 min-h-[500px]">
            {/* Viewport Canvas */}
            <canvas
              ref={canvasRef}
              className="w-full h-full block cursor-grab active:cursor-grabbing"
              id="garment-viewport"
            />

            {/* Overlaid Badge */}
            <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-neutral-200/80 shadow-xs flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold tracking-wide text-neutral-700">
                {activeGarment.name}
              </span>
            </div>

            {/* Angle Controls Bar at bottom of stage */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl border border-neutral-200/80 shadow-md flex items-center gap-1.5">
              {PRESET_ANGLES.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => handleAngleChange(preset.angle)}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-all ${
                    currentAngle === preset.angle && !autoRotate
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <div className="w-px h-4 bg-neutral-200 mx-1" />
              <button
                onClick={() => setAutoRotate(!autoRotate)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-all ${
                  autoRotate
                    ? "bg-[#E892A2] text-white shadow-xs"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
                }`}
              >
                {autoRotate ? "Pause Turntable" : "Auto-Rotate"}
              </button>
            </div>
          </div>

          {/* Diagnostic Metrics Strip */}
          <div className="bg-white rounded-xl p-4 border border-neutral-200 shadow-sm grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="border-r border-neutral-100 pr-2">
              <span className="text-neutral-600 block uppercase tracking-wider text-[10px]">
                Status
              </span>
              <span
                id="metric-status"
                className={`font-semibold ${
                  metrics.status.startsWith("Error")
                    ? "text-rose-600"
                    : "text-emerald-600"
                }`}
              >
                {metrics.status}
              </span>
            </div>
            <div className="border-r border-neutral-100 pr-2">
              <span className="text-neutral-600 block uppercase tracking-wider text-[10px]">
                Geometry Vertices
              </span>
              <span id="metric-vertices" className="font-semibold text-neutral-800">
                {metrics.vertices.toLocaleString()}
              </span>
            </div>
            <div className="border-r border-neutral-100 pr-2">
              <span className="text-neutral-600 block uppercase tracking-wider text-[10px]">
                Triangles / Faces
              </span>
              <span id="metric-triangles" className="font-semibold text-neutral-800">
                {metrics.triangles.toLocaleString()}
              </span>
            </div>
            <div className="border-r border-neutral-100 pr-2">
              <span className="text-neutral-600 block uppercase tracking-wider text-[10px]">
                Dimensions (W×H×D)
              </span>
              <span id="metric-dimensions" className="font-semibold text-neutral-800">
                {metrics.bbox.x}m × {metrics.bbox.y}m × {metrics.bbox.z}m
              </span>
            </div>
            <div>
              <span className="text-neutral-600 block uppercase tracking-wider text-[10px]">
                Load Latency
              </span>
              <span id="metric-loadtime" className="font-semibold text-neutral-800">
                {metrics.loadTimeMs} ms
              </span>
            </div>
          </div>
        </section>

        {/* Right: Controls & Archetype Switcher (4 cols) */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          {/* Archetype Selector */}
          <div className="bg-white rounded-xl p-5 border border-neutral-200 shadow-sm">
            <h2 className="text-xs uppercase tracking-wider font-semibold text-neutral-600 mb-3">
              Approved Garment Archetypes
            </h2>
            <div className="flex flex-col gap-2">
              {GARMENTS.map((g) => (
                <button
                  key={g.id}
                  id={`garment-btn-${g.id}`}
                  onClick={() => setSelectedGarmentId(g.id)}
                  className={`text-left px-3.5 py-3 rounded-lg border text-sm transition-all flex items-center justify-between ${
                    selectedGarmentId === g.id
                      ? "border-neutral-900 bg-neutral-900 text-white shadow-xs font-semibold"
                      : "border-neutral-200 text-neutral-700 hover:border-neutral-400 bg-neutral-50/50"
                  }`}
                >
                  <div>
                    <div className="font-medium">{g.name}</div>
                    <div
                      className={`text-xs ${
                        selectedGarmentId === g.id
                          ? "text-neutral-300"
                          : "text-neutral-600"
                      }`}
                    >
                      {g.category}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded ${
                      selectedGarmentId === g.id
                        ? "bg-neutral-800 text-neutral-200"
                        : "bg-neutral-200 text-neutral-600"
                    }`}
                  >
                    GLB
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Material & Color Controls */}
          <div className="bg-white rounded-xl p-5 border border-neutral-200 shadow-sm flex flex-col gap-4">
            <h2 className="text-xs uppercase tracking-wider font-semibold text-neutral-600">
              Material Inspection Controls
            </h2>

            {/* Color Swatches */}
            <div>
              <label className="text-xs font-medium text-neutral-700 mb-2 block">
                Fashion Color Swatch
              </label>
              <div className="flex flex-wrap gap-2">
                {PALETTE_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.name}
                    title={swatch.name}
                    onClick={() => setCurrentColor(swatch.hex)}
                    style={{ backgroundColor: swatch.hex }}
                    className={`w-7 h-7 rounded-full border transition-all ${
                      currentColor.toLowerCase() === swatch.hex.toLowerCase()
                        ? "scale-110 border-neutral-900 ring-2 ring-neutral-400"
                        : "border-neutral-300 hover:scale-105"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Roughness Slider */}
            <div>
              <div className="flex justify-between text-xs text-neutral-600 mb-1">
                <span>Fabric Roughness (Matte vs Silk)</span>
                <span className="font-mono">{roughness.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={roughness}
                onChange={(e) => setRoughness(parseFloat(e.target.value))}
                className="w-full accent-neutral-900 h-1.5 bg-neutral-200 rounded-lg cursor-pointer"
              />
            </div>

            {/* Metalness Slider */}
            <div>
              <div className="flex justify-between text-xs text-neutral-600 mb-1">
                <span>Sheen / Metalness</span>
                <span className="font-mono">{metalness.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={metalness}
                onChange={(e) => setMetalness(parseFloat(e.target.value))}
                className="w-full accent-neutral-900 h-1.5 bg-neutral-200 rounded-lg cursor-pointer"
              />
            </div>

            {/* Wireframe toggle */}
            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
              <span className="text-neutral-700 font-medium">Wireframe Mode</span>
              <button
                onClick={() => setWireframe(!wireframe)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                  wireframe
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                }`}
              >
                {wireframe ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
