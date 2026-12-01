import {
  createCookieJar,
  createMetricsCollector,
  randomIdemKey,
  timedFetch,
} from "./load-metrics.mjs";

const BASE_URL = process.env.LOAD_TEST_URL || "http://127.0.0.1:3000";
const SHOPPERS = Number(process.env.SCENARIO_A_USERS || 20);
const DURATION_MS = Number(process.env.SCENARIO_A_DURATION_MS || 12000);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function loadCatalogPool() {
  const res = await fetch(`${BASE_URL}/api/products?limit=36`);
  if (!res.ok) throw new Error(`Catalog bootstrap failed: ${res.status}`);
  const data = await res.json();
  const products = data.products || [];
  if (products.length === 0) throw new Error("Catalog returned 0 products");
  return products;
}

async function runShopper(workerId, products, collector, stopAt) {
  const jar = createCookieJar();
  const baseHeaders = {
    Origin: "http://127.0.0.1:3000",
    "Sec-Fetch-Site": "same-origin",
  };

  // Bootstrap unique independent guest session cookie via GET /api/cart
  const init = await timedFetch(`${BASE_URL}/api/cart`, { headers: baseHeaders });
  if (init.res) jar.ingest(init.res.headers);
  collector.record(init);

  let step = workerId;
  while (Date.now() < stopAt) {
    const product = products[step % products.length];
    const variant = product.variants?.[0];
    step++;

    const authedHeaders = () => ({
      ...baseHeaders,
      Cookie: jar.header(),
    });

    // 1. Browse catalog
    const dept = product.department || "women";
    const listRes = await timedFetch(
      `${BASE_URL}/api/products?department=${encodeURIComponent(dept)}&page=1&limit=12`,
      { headers: authedHeaders() }
    );
    collector.record(listRes);
    await sleep(180 + (workerId % 5) * 40);

    if (Date.now() >= stopAt) break;

    // 2. Search
    const searchRes = await timedFetch(
      `${BASE_URL}/api/search?q=${encodeURIComponent(product.category || "blazer")}`,
      { headers: authedHeaders() }
    );
    collector.record(searchRes);
    await sleep(150);

    if (Date.now() >= stopAt) break;

    // 3. View product detail
    const detailRes = await timedFetch(`${BASE_URL}/api/products/${product.slug}`, {
      headers: authedHeaders(),
    });
    collector.record(detailRes);
    await sleep(180);

    if (Date.now() >= stopAt || !variant) break;

    // 4. Add 1 unit to bag (business transaction)
    const addRes = await timedFetch(`${BASE_URL}/api/cart/items`, {
      method: "POST",
      headers: {
        ...authedHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        productId: product.id,
        variantId: variant.id,
        quantity: 1,
      }),
    });
    if (addRes.res) jar.ingest(addRes.res.headers);
    collector.record({
      ...addRes,
      businessTx: addRes.status === 200,
      expectedConflict: addRes.status === 409,
    });
    await sleep(180);

    if (Date.now() >= stopAt) break;

    // 5. Reserve + release cleanly to validate transactional reservation without exhausting catalog
    if (addRes.status === 200) {
      const reserveRes = await timedFetch(`${BASE_URL}/api/checkout/reserve`, {
        method: "POST",
        headers: {
          ...authedHeaders(),
          "Content-Type": "application/json",
        },
        body: "{}",
      });
      collector.record({
        ...reserveRes,
        businessTx: reserveRes.status === 200,
        expectedConflict: reserveRes.status === 409,
      });

      // Every 3rd shopper completes a full order checkout; others release reservation
      if (reserveRes.status === 200 && workerId % 3 === 0 && step % 2 === 0) {
        const orderRes = await timedFetch(`${BASE_URL}/api/checkout/orders`, {
          method: "POST",
          headers: {
            ...authedHeaders(),
            "Content-Type": "application/json",
            "Idempotency-Key": randomIdemKey(`scenA-w${workerId}`),
          },
          body: JSON.stringify({
            email: `shopper-${workerId}@zequee.example`,
            firstName: "Aarav",
            lastName: "Mehta",
            address: "412 Atelier Row",
            city: "Mumbai",
            postalCode: "400001",
            country: "IN",
            regionCode: "IN",
          }),
        });
        collector.record({
          ...orderRes,
          businessTx: orderRes.status === 201 || orderRes.status === 200,
          expectedConflict: orderRes.status === 409,
        });
      } else if (reserveRes.status === 200) {
        const relRes = await timedFetch(`${BASE_URL}/api/checkout/reserve`, {
          method: "DELETE",
          headers: authedHeaders(),
        });
        collector.record(relRes);
      }
    }

    await sleep(250 + Math.floor(Math.random() * 200));
  }
}

async function main() {
  const products = await loadCatalogPool();
  const collector = createMetricsCollector(
    "Scenario A — Legitimate Customer Traffic (Independent Sessions & Realistic Think Time)"
  );
  const stopAt = Date.now() + DURATION_MS;

  await Promise.all(
    Array.from({ length: SHOPPERS }, (_, i) => runShopper(i + 1, products, collector, stopAt))
  );

  const summary = collector.summarize();
  console.log(JSON.stringify(summary, null, 2));

  if (summary.http5xxOther > 0 || summary.networkErrors > 0 || summary.rateLimited429 > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Scenario A failed:", err);
  process.exit(1);
});
