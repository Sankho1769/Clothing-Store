import fs from "fs";
import path from "path";

const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "package.json"), "utf8"));
const lock = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "package-lock.json"), "utf8"));

const components = [];
const packages = lock.packages || {};
for (const [pkgPath, meta] of Object.entries(packages)) {
  if (!pkgPath) continue;
  const name = pkgPath.replace(/^.*node_modules\//, "");
  components.push({
    type: "library",
    name,
    version: meta.version || "unknown",
    license: meta.license || "UNKNOWN",
    purl: `pkg:npm/${name.replace("@", "%40")}@${meta.version || "0.0.0"}`,
    dev: Boolean(meta.dev),
  });
}

const sbom = {
  bomFormat: "CycloneDX",
  specVersion: "1.5",
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    component: {
      type: "application",
      name: pkg.name,
      version: pkg.version,
    },
  },
  components,
};

const outDir = path.resolve(process.cwd(), "assets/security");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "sbom-cyclonedx.json");
fs.writeFileSync(outPath, JSON.stringify(sbom, null, 2));
console.log(`Generated CycloneDX SBOM (${components.length} packages) at ${outPath}`);
