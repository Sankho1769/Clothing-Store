import { createCookieJar, createMetricsCollector, timedFetch } from "./load-metrics.mjs";

const BASE_URL = process.env.LOAD_TEST_URL || "http://127.0.0.1:3000";

async function main() {
  const collector = createMetricsCollector(
    "Scenario D — Failure Isolation, Security Rejection & Health Recovery"
  );
  const jar = createCookieJar();
  const baseHeaders = {
    Origin: "http://127.0.0.1:3000",
    "Sec-Fetch-Site": "same-origin",
  };
  const initCart = await timedFetch(`${BASE_URL}/api/cart`, { headers: baseHeaders });
  if (initCart.res) jar.ingest(initCart.res.headers);
  collector.record(initCart);

  // 1. Verify fail-closed validation on malformed payload (400) & cross-site CSRF rejection (403)
  const badJson = await timedFetch(`${BASE_URL}/api/cart/items`, {
    method: "POST",
    headers: {
      ...baseHeaders,
      Cookie: jar.header(),
      "Content-Type": "application/json",
    },
    body: "{invalid-json",
  });
  collector.record(badJson);

  const evilOrigin = await timedFetch(`${BASE_URL}/api/cart/items`, {
    method: "POST",
    headers: {
      Origin: "https://attacker.example",
      "Sec-Fetch-Site": "cross-site",
      Cookie: jar.header(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ productId: "x", variantId: "y", quantity: 1 }),
  });
  collector.record(evilOrigin);

  // 2. Concurrent burst + immediate readiness recovery verification
  await Promise.all(
    Array.from({ length: 15 }, (_, idx) =>
      timedFetch(`${BASE_URL}/api/products?department=${idx % 2 === 0 ? "women" : "men"}`, {
        headers: { ...baseHeaders, Cookie: jar.header() },
      }).then((r) => collector.record(r))
    )
  );

  const readyRes = await timedFetch(`${BASE_URL}/api/health/ready`);
  collector.record({ ...readyRes, businessTx: readyRes.status === 200 });

  const summary = collector.summarize();
  console.log(
    JSON.stringify(
      {
        ...summary,
        checks: {
          malformedJsonStatus: badJson.status,
          crossSiteCsrfStatus: evilOrigin.status,
          healthReadyStatus: readyRes.status,
        },
      },
      null,
      2
    )
  );

  if (
    badJson.status !== 400 ||
    evilOrigin.status !== 403 ||
    readyRes.status !== 200 ||
    summary.http5xxOther > 0
  ) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Scenario D failed:", err);
  process.exit(1);
});
