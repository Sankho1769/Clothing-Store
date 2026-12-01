import fs from "fs";
import path from "path";

const ROOTS = ["src", "scripts", "supabase", "tests", ".env.example", "README.md", "documents"];
const PATTERNS = [
  { name: "Private Key Block", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { name: "Live Stripe Secret Key", regex: /\bsk_live_[0-9a-zA-Z]{16,}/g },
  { name: "GitHub Classic/Fine-Grained PAT", regex: /\b(?:ghp|github_pat)_[0-9a-zA-Z_]{20,}/g },
  { name: "AWS Access Key ID", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "Hardcoded Supabase JWT Service Key", regex: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}/g },
];

const findings = [];

function scanTarget(targetPath) {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath)) {
      if (["node_modules", ".next", ".git", ".zequee-local-pg", "test-results"].includes(entry)) continue;
      scanTarget(path.join(targetPath, entry));
    }
    return;
  }
  const content = fs.readFileSync(targetPath, "utf8");
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const pat of PATTERNS) {
      pat.regex.lastIndex = 0;
      if (pat.regex.test(line)) {
        findings.push({ file: targetPath, line: idx + 1, type: pat.name });
      }
    }
  });
}

for (const root of ROOTS) {
  scanTarget(path.resolve(process.cwd(), root));
}

console.log(`Scanned repository paths for leaked secrets. Findings: ${findings.length}`);
if (findings.length > 0) {
  console.table(findings);
  process.exit(1);
}
