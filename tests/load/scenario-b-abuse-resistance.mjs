import { createMetricsCollector, timedFetch } from "./load-metrics.mjs";

const BASE_URL = process.env.LOAD_TEST_URL || "http://127.0.0.1:3000";

async function main() {
  const collector = createMetricsCollector(
    "Scenario B — Abuse Resistance (Credential Stuffing & Tight-Loop Endpoint Flood)"
  );

  const headers = {
    Origin: "http://127.0.0.1:3000",
    "Sec-Fetch-Site": "same-origin",
    "Content-Type": "application/json",
  };

  // 1. Rapid credential stuffing flood against /api/auth/login from a single IP (strict IP limit)
  const loginBurst = Array.from({ length: 24 }, (_, i) =>
    timedFetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        email: `victim-${i}@example.com`,
        password: "WrongPassword123!",
      }),
    }).then((r) => collector.record(r))
  );

  // 2. Rapid tight-loop reservation spam without independent actor cookies -> hits strict IP/cart ceiling
  const reserveSpam = Array.from({ length: 35 }, () =>
    timedFetch(`${BASE_URL}/api/checkout/reserve`, {
      method: "POST",
      headers,
      body: "{}",
    }).then((r) => collector.record(r))
  );

  // 3. Rapid search flood from single IP -> triggers search IP cap
  const searchFlood = Array.from({ length: 120 }, (_, i) =>
    timedFetch(`${BASE_URL}/api/search?q=jacket${i % 5}`, {
      headers: { Origin: "http://127.0.0.1:3000", "Sec-Fetch-Site": "same-origin" },
    }).then((r) => collector.record(r))
  );

  await Promise.all([...loginBurst, ...reserveSpam, ...searchFlood]);

  const summary = collector.summarize();
  console.log(JSON.stringify(summary, null, 2));

  // Abuse resistance MUST trigger HTTP 429 deterministically with ZERO 5xx crashes
  if (summary.rateLimited429 === 0 || summary.http5xxOther > 0 || summary.networkErrors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Scenario B failed:", err);
  process.exit(1);
});
