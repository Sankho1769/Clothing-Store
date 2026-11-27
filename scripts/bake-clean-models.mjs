import fs from "fs";
import path from "path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

// Polyfills for Node.js
globalThis.self = globalThis;
globalThis.window = globalThis;
if (!globalThis.createImageBitmap) {
  globalThis.createImageBitmap = async () => ({
    width: 1,
    height: 1,
    close() {}
  });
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

const TARGET_MODELS = [
  { file: "clothing_jacket.glb", label: "Contemporary Women's Blazer" },
  { file: "clothing_trenchcoat.glb", label: "Premium Men's Trench Suit" },
  { file: "clothing_dress.glb", label: "Silk Evening Party Dress" },
  { file: "clothing_hoodie.glb", label: "Streetwear Oversized Hoodie" },
  { file: "clothing_tshirt.glb", label: "Kids Junior Fashion Tee" }
];

async function bakeModel(target) {
  const filePath = path.join(modelsDir, target.file);
  const buffer = fs.readFileSync(filePath);
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.parse(arrayBuffer, "", (gltf) => {
      let mainMesh = null;
      gltf.scene.traverse((c) => {
        if (!mainMesh && c.isMesh && c.geometry && c.geometry.attributes.position) {
          mainMesh = c;
        }
      });

      if (!mainMesh) {
        return reject(new Error(`No mesh found in ${target.file}`));
      }

      console.log(`\nProcessing ${target.file} (${target.label})...`);
      const srcGeom = mainMesh.geometry;
      console.log(`Original vertices: ${srcGeom.attributes.position.count}`);

      // Create a clean BufferGeometry, stripping skinning and morph targets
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

      // Center geometry at origin (0, 0, 0)
      cleanGeom.center();
      cleanGeom.computeBoundingBox();
      const bbox = cleanGeom.boundingBox;
      const size = new THREE.Vector3();
      bbox.getSize(size);
      console.log(`Clean bbox size: X=${size.x.toFixed(3)}, Y=${size.y.toFixed(3)}, Z=${size.z.toFixed(3)}`);

      // Create clean Mesh with high quality Standard Material
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.6,
        metalness: 0.1,
        side: THREE.DoubleSide
      });

      const cleanMesh = new THREE.Mesh(cleanGeom, material);
      cleanMesh.name = target.file.replace(".glb", "_mesh");

      const exportScene = new THREE.Scene();
      exportScene.add(cleanMesh);

      const exporter = new GLTFExporter();
      exporter.parse(
        exportScene,
        (glbBuffer) => {
          const outPath = path.join(modelsDir, target.file);
          fs.writeFileSync(outPath, Buffer.from(glbBuffer));
          console.log(`Successfully exported baked static GLB to ${target.file} (${(glbBuffer.byteLength / 1024).toFixed(1)} KB)`);
          resolve({ target, size, vertices: srcGeom.attributes.position.count, bytes: glbBuffer.byteLength });
        },
        (err) => reject(err),
        { binary: true }
      );
    }, (err) => reject(err));
  });
}

async function main() {
  console.log("=== BAKING 5 CLEAN STATIC CLOTHING GLB MODELS ===");
  for (const m of TARGET_MODELS) {
    await bakeModel(m);
  }
  console.log("\nALL 5 MODELS SUCCESSFULLY BAKED!");
}

main().catch((e) => {
  console.error("FATAL ERROR:", e);
  process.exit(1);
});
