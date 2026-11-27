import fs from "fs";
import path from "path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

// Polyfills for Node.js
globalThis.self = globalThis;
globalThis.window = globalThis;
if (!globalThis.createImageBitmap) {
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
}

class NodeFileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      if (this.onloadend) this.onloadend();
      if (this.onload) this.onload();
    });
  }
}
globalThis.FileReader = NodeFileReader;

const modelsDir = path.resolve("public/models");

function loadMeshGeometry(fileName) {
  const filePath = path.join(modelsDir, fileName);
  const buffer = fs.readFileSync(filePath);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(arrayBuffer, "", (gltf) => {
      let foundMesh = null;
      gltf.scene.traverse((c) => {
        if (!foundMesh && c.isMesh && c.geometry && c.geometry.attributes.position) {
          foundMesh = c;
        }
      });
      if (!foundMesh) return reject(new Error(`No mesh in ${fileName}`));

      const srcGeom = foundMesh.geometry;
      const cleanGeom = new THREE.BufferGeometry();
      cleanGeom.setAttribute("position", srcGeom.attributes.position.clone());
      if (srcGeom.attributes.normal) {
        cleanGeom.setAttribute("normal", srcGeom.attributes.normal.clone());
      } else {
        cleanGeom.computeVertexNormals();
      }
      if (srcGeom.attributes.uv) {
        cleanGeom.setAttribute("uv", srcGeom.attributes.uv.clone());
      }
      if (srcGeom.index) {
        cleanGeom.setIndex(srcGeom.index.clone());
      }
      resolve(cleanGeom);
    }, reject);
  });
}

function mergeGeometries(geometries) {
  // Merge multiple BufferGeometries into a single BufferGeometry
  let totalVerts = 0;
  let totalIndices = 0;

  geometries.forEach((g) => {
    totalVerts += g.attributes.position.count;
    if (g.index) totalIndices += g.index.count;
  });

  const mergedPositions = new Float32Array(totalVerts * 3);
  const mergedNormals = new Float32Array(totalVerts * 3);
  const mergedIndices = new Uint32Array(totalIndices);

  let vertOffset = 0;
  let indexOffset = 0;

  geometries.forEach((g) => {
    const pos = g.attributes.position.array;
    const norm = g.attributes.normal?.array;
    const vertCount = g.attributes.position.count;

    mergedPositions.set(pos, vertOffset * 3);
    if (norm) {
      mergedNormals.set(norm, vertOffset * 3);
    }

    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        mergedIndices[indexOffset + i] = idx[i] + vertOffset;
      }
      indexOffset += idx.length;
    }

    vertOffset += vertCount;
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(mergedPositions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(mergedNormals, 3));
  if (totalIndices > 0) {
    merged.setIndex(new THREE.BufferAttribute(mergedIndices, 1));
  }
  merged.computeVertexNormals();
  return merged;
}

async function exportGlb(scene, outFileName) {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (glbBuffer) => {
        const outPath = path.join(modelsDir, outFileName);
        fs.writeFileSync(outPath, Buffer.from(glbBuffer));
        console.log(`Saved ${outFileName} (${(glbBuffer.byteLength / 1024).toFixed(1)} KB)`);
        resolve(glbBuffer.byteLength);
      },
      reject,
      { binary: true }
    );
  });
}

async function main() {
  console.log("=== BAKING COMPLETE COORDINATED OUTFITS ===");

  // 1. Complete Men's Formal Suit: Jacket + Suiting Trousers
  console.log("\n1. Baking Complete Men's Formal Suit (Jacket + Trousers)...");
  const suitJacketGeom = await loadMeshGeometry("clothing_jacket.glb");
  const trousersGeom = await loadMeshGeometry("clothing_jeans.glb");

  // Center jeans first to measure
  trousersGeom.center();
  suitJacketGeom.center();

  // Position jacket on upper torso and trousers on lower body
  // Jacket height ~0.66m, Trousers height ~0.95m.
  // Overlap waistband slightly: jacket bottom at ~ -0.15m, trousers waist at ~ -0.10m
  suitJacketGeom.translate(0, 0.42, 0);
  trousersGeom.translate(0, -0.38, 0);

  const fullSuitGeom = mergeGeometries([suitJacketGeom, trousersGeom]);
  fullSuitGeom.center(); // Center entire 2-piece outfit at (0, 0, 0)
  fullSuitGeom.computeBoundingBox();
  const suitBox = new THREE.Vector3();
  fullSuitGeom.boundingBox.getSize(suitBox);
  console.log(`Full Suit Dimensions: X=${suitBox.x.toFixed(3)}, Y=${suitBox.y.toFixed(3)}, Z=${suitBox.z.toFixed(3)}`);

  const suitMaterial = new THREE.MeshStandardMaterial({
    color: 0x1E242B,
    roughness: 0.55,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const suitMesh = new THREE.Mesh(fullSuitGeom, suitMaterial);
  suitMesh.name = "formal_suit_mesh";
  const suitScene = new THREE.Scene();
  suitScene.add(suitMesh);
  await exportGlb(suitScene, "clothing_formal_suit.glb");

  // 2. Stylish Contemporary Streetwear Outfit: Hoodie + Denim Jeans
  console.log("\n2. Baking Streetwear Outfit (Oversized Hoodie + Denim)...");
  const hoodieGeom = await loadMeshGeometry("clothing_hoodie.glb");
  const jeansGeom = await loadMeshGeometry("clothing_jeans.glb");

  hoodieGeom.center();
  jeansGeom.center();

  // Hoodie has relaxed drop-shoulder and sits over the waistband
  hoodieGeom.translate(0, 0.40, 0);
  jeansGeom.translate(0, -0.40, 0);

  const streetwearGeom = mergeGeometries([hoodieGeom, jeansGeom]);
  streetwearGeom.center();
  streetwearGeom.computeBoundingBox();
  const streetBox = new THREE.Vector3();
  streetwearGeom.boundingBox.getSize(streetBox);
  console.log(`Streetwear Dimensions: X=${streetBox.x.toFixed(3)}, Y=${streetBox.y.toFixed(3)}, Z=${streetBox.z.toFixed(3)}`);

  const streetMaterial = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const streetMesh = new THREE.Mesh(streetwearGeom, streetMaterial);
  streetMesh.name = "streetwear_outfit_mesh";
  const streetScene = new THREE.Scene();
  streetScene.add(streetMesh);
  await exportGlb(streetScene, "clothing_streetwear_outfit.glb");

  // 3. Coordinated Kids' Fashion Outfit: Junior Tee + Playwear Shorts
  console.log("\n3. Baking Kids Coordinated Outfit (Junior Tee + Shorts)...");
  const teeGeom = await loadMeshGeometry("clothing_tshirt.glb");
  const shortsGeom = await loadMeshGeometry("clothing_shorts.glb");

  teeGeom.center();
  shortsGeom.center();

  // Tee sits above shorts
  teeGeom.translate(0, 0.22, 0);
  shortsGeom.translate(0, -0.22, 0);

  const kidsGeom = mergeGeometries([teeGeom, shortsGeom]);
  kidsGeom.center();
  kidsGeom.computeBoundingBox();
  const kidsBox = new THREE.Vector3();
  kidsGeom.boundingBox.getSize(kidsBox);
  console.log(`Kids Outfit Dimensions: X=${kidsBox.x.toFixed(3)}, Y=${kidsBox.y.toFixed(3)}, Z=${kidsBox.z.toFixed(3)}`);

  const kidsMaterial = new THREE.MeshStandardMaterial({
    color: 0xF43F91,
    roughness: 0.8,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const kidsMesh = new THREE.Mesh(kidsGeom, kidsMaterial);
  kidsMesh.name = "kids_outfit_mesh";
  const kidsScene = new THREE.Scene();
  kidsScene.add(kidsMesh);
  await exportGlb(kidsScene, "clothing_kids_outfit.glb");

  console.log("\nALL COMPLETE COORDINATED OUTFITS SUCCESSFULLY BAKED!");
}

main().catch((e) => {
  console.error("FATAL ERROR:", e);
  process.exit(1);
});
