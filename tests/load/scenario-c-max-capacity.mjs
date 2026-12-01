import { createCookieJar, createMetricsCollector, timedFetch } from "./load-metrics.mjs";

const BASE_URL = process.env.LOAD_TEST_URL || "http://127.0.0.1:3000";
const CONCURRENCY = Number(process.env.SCENARIO_C_CONCURRENCY || 20);
const DURATION_MS = Number(process.env.SCENARIO_C_DURATION_MS || 8000);

async function runCapacityWorker(workerId, products, collector, stopAt) {
  const jar = createCookieJar();
  const baseHeaders = {
    Origin: "http://127.0.0.1:3000",
    "Sec-Fetch-Site": "same-origin",
  };

  // Obtain distinct independent guest cookie per worker so shared-NAT actor scoping allows measuring
  // true server HTTP + PostgreSQL processing capacity without tripping false single-actor throttles
  const init = await timedFetch(`${BASE_URL}/api/cart`, { headers: baseHeaders });
  if (init.res) jar.ingest(init.res.headers);
  collector.record(init);

  let i = workerId;
  while (Date.now() < stopAt) {
    const product = products[i % products.length];
    const cookie = jar.header();
    const h = { ...baseHeaders, Cookie: cookie };
    i++;

    const choice = i % 3;
    if (choice === 0) {
      const r = await timedFetch(
        `${BASE_URL}/api/products?department=${product.department || "women"}&page=1&limit=16`,
        { headers: h }
      );
      collector.record({ ...r, businessTx: r.status === 200 });
    } else if (choice === 1) {
      const r = await timedFetch(`${BASE_URL}/api/products/${product.slug}`, { headers: h });
      collector.record({ ...r, businessTx: r.status === 200 });
    } else {
      const r = await timedFetch(
        `${BASE_URL}/api/search?q=${encodeURIComponent(product.category || "coat")}`,
        { headers: h }
      );
      collector.record({ ...r, businessTx: r.status === 200 });
    }
  }
}

async function main() {
  const catRes = await fetch(`${BASE_URL}/api/products?limit=36`);
  if (!catRes.ok) throw new Error(`Catalog fetch failed: ${catRes.status}`);
  const data = await catRes.json();
  const products = data.products || [];

  const collector = createMetricsCollector(
    "Scenario C — Local Single-Node Processing Capacity (Paced Independent Actors within Rate Ceiling)"
  );
  const stopAt = Date.now() + DURATION_MS;

  await Promise.all(
    Array.from({ length: CONCURRENCY }, (_, idx) =>
      runCapacityWorker(idx + 1, products, collector, stopAt)
    )
  );

  const summary = collector.summarize();
  console.log(JSON.stringify(summary, null, 2));

  if (summary.http5xxOther > 0 || summary.networkErrors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Scenario C failed:", err);
  process.exit(1);
});
