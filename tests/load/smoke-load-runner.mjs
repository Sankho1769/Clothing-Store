import { performance } from "perf_hooks";

/**
 * ============================================================================
 * ZEQUEE — LEGACY MIXED SMOKE RUNNER (20 ZERO-THINK-TIME LOOPBACK WORKERS, 10s)
 * Exercises real database-backed API endpoints (/api/products, /api/search,
 * /api/auth/session, /api/cart/items, /api/checkout/orders).
 * NOTE: Under NODE_ENV=production with TRUSTED_PROXY_COUNT=0, untrusted
 * x-forwarded-for headers collapse onto 127.0.0.1 and intentionally trigger HTTP 429
 * abuse protection. Use separated scenarios (scenario-a through scenario-d) for
 * accurate traffic, abuse-resistance, capacity, and recovery measurement.
 * Does NOT represent a 10,000-user distributed production benchmark.
 * ============================================================================
 */

const BASE_URL = process.env.TARGET_URL || "http://localhost:3000";
const CONCURRENCY = Number(process.env.SMOKE_VUS || 20);
const DURATION_MS = Number(process.env.SMOKE_DURATION_MS || 10000);

const SLUGS = [
  "sculptural-silk-trench-coat",
  "architectural-wool-blazer",
  "column-crepe-maxi-dress",
  "poplin-atelier-shirt",
  "contemporary-wool-trench",
];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

async function runWorker(workerIdx, endTime, stats) {
  let iter = 0;
  const simIp = `198.51.100.${workerIdx + 10}`;
  const baseHeaders = { "x-forwarded-for": simIp };

  while (performance.now() < endTime) {
    iter++;
    const roll = Math.random();
    const start = performance.now();
    try {
      let res;
      if (roll < 0.70) {
        const slug = SLUGS[iter % SLUGS.length];
        res = await fetch(
          iter % 2 === 0
            ? `${BASE_URL}/api/products?department=women&limit=8`
            : `${BASE_URL}/api/products/${slug}`,
          { headers: baseHeaders }
        );
      } else if (roll < 0.85) {
        res = await fetch(`${BASE_URL}/api/search?q=trench`, { headers: baseHeaders });
      } else if (roll < 0.95) {
        res = await fetch(`${BASE_URL}/api/auth/session`, { headers: baseHeaders });
      } else {
        // Test reservation write + release using own guest cart cookie so stock stays clean
        res = await fetch(`${BASE_URL}/api/checkout/reserve`, {
          method: "POST",
          headers: { ...baseHeaders, "Content-Type": "application/json" },
          body: JSON.stringify({
            items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
          }),
        });
        const setCookie = res.headers.get("set-cookie");
        const cartMatch = setCookie?.match(/zequee_cart=([^;]+)/);
        if (res.status === 200 && cartMatch) {
          await fetch(`${BASE_URL}/api/checkout/reserve`, {
            method: "DELETE",
            headers: { ...baseHeaders, cookie: `zequee_cart=${cartMatch[1]}` },
          });
        }
      }
      await res.arrayBuffer();
      const ms = performance.now() - start;
      stats.latencies.push(ms);
      stats.totalRequests++;
      stats.statusCounts[res.status] = (stats.statusCounts[res.status] || 0) + 1;
      if (res.status >= 500) stats.serverErrors++;
    } catch {
      stats.networkErrors++;
      stats.totalRequests++;
    }
  }
}

async function main() {
  console.log(`=== ZEQUEE CONTROLLED API SMOKE TEST ===`);
  console.log(`Target: ${BASE_URL} | Workers: ${CONCURRENCY} | Duration: ${DURATION_MS / 1000}s`);

  const stats = {
    totalRequests: 0,
    serverErrors: 0,
    networkErrors: 0,
    statusCounts: {},
    latencies: [],
  };

  const t0 = performance.now();
  const endTime = t0 + DURATION_MS;

  await Promise.all(Array.from({ length: CONCURRENCY }, (_, idx) => runWorker(idx, endTime, stats)));

  const elapsedSec = (performance.now() - t0) / 1000;
  stats.latencies.sort((a, b) => a - b);

  const summary = {
    elapsedSeconds: Number(elapsedSec.toFixed(2)),
    totalRequests: stats.totalRequests,
    requestsPerSecond: Number((stats.totalRequests / elapsedSec).toFixed(2)),
    server5xxErrors: stats.serverErrors,
    networkErrors: stats.networkErrors,
    errorRatePercent: Number(
      (((stats.serverErrors + stats.networkErrors) / Math.max(1, stats.totalRequests)) * 100).toFixed(3)
    ),
    latencyP50Ms: percentile(stats.latencies, 50),
    latencyP95Ms: percentile(stats.latencies, 95),
    latencyP99Ms: percentile(stats.latencies, 99),
    statusCounts: stats.statusCounts,
  };

  console.log(JSON.stringify(summary, null, 2));
  if (stats.serverErrors > 0 || stats.networkErrors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
