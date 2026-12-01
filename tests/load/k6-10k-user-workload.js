import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

/**
 * ============================================================================
 * ZEQUEE — 10,000 CONCURRENT USER CAPACITY LOAD TEST SUITE
 * Workload: Realistic International Luxury E-Commerce Shopping Behavior
 * Tool: Grafana k6
 * ============================================================================
 */

// Custom Telemetry Trends
const browsingLatency = new Trend("latency_browsing", true);
const cartLatency = new Trend("latency_cart_operations", true);
const checkoutLatency = new Trend("latency_checkout", true);
const errorRate = new Rate("error_rate");

export const options = {
  // Staged Ramp-up to 10,000 Concurrent Virtual Users (VUs)
  stages: [
    { duration: "1m", target: 100 },     // Stage 1: Baseline smoke test (100 VUs)
    { duration: "2m", target: 1000 },    // Stage 2: Light load (1,000 VUs)
    { duration: "3m", target: 2500 },    // Stage 3: Moderate traffic (2,500 VUs)
    { duration: "4m", target: 5000 },    // Stage 4: High traffic (5,000 VUs)
    { duration: "5m", target: 10000 },   // Stage 5: Target Peak Capacity (10,000 VUs)
    { duration: "5m", target: 10000 },   // Stage 5: Sustained Peak (10,000 VUs)
    { duration: "2m", target: 0 },       // Cooldown & Recovery
  ],

  // Performance Acceptance Thresholds
  thresholds: {
    "http_req_failed": ["rate<0.001"],            // HTTP 5xx error rate below 0.1%
    "latency_browsing": ["p(95)<300"],            // Browsing p95 latency <= 300ms
    "latency_cart_operations": ["p(95)<500"],     // Cart p95 latency <= 500ms
    "latency_checkout": ["p(95)<1000"],           // Checkout p95 latency <= 1000ms
    "error_rate": ["rate<0.001"],
  },
};

const BASE_URL = __ENV.TARGET_URL || "http://localhost:3000";

const SAMPLE_PRODUCTS = [
  "sculptural-silk-trench-coat",
  "architectural-wool-blazer",
  "column-crepe-maxi-dress",
  "poplin-atelier-shirt",
  "contemporary-wool-trench",
  "heavyweight-streetwear-hoodie",
  "japanese-selvedge-denim",
  "complete-three-piece-suit",
];

export default function () {
  // Weighted User Journey Distribution (Realistic Luxury Customer Behavior)
  // 70% Browsing | 15% Search & Inspection | 10% Cart Ops | 5% Checkout
  const rand = Math.random();

  if (rand < 0.70) {
    // ------------------------------------------------------------------------
    // PATH A: Catalogue & Campaign Browsing (70% of Traffic)
    // ------------------------------------------------------------------------
    group("01_Catalogue_Browsing", () => {
      // 1. Homepage & 7-Campaign Runway Hero
      const resHome = http.get(`${BASE_URL}/`);
      browsingLatency.add(resHome.timings.duration);
      check(resHome, {
        "homepage status 200": (r) => r.status === 200,
      });

      sleep(Math.random() * 2 + 1); // Realistic think time: 1-3s

      // 2. Dedicated Store (/shop) & API Query
      const resShop = http.get(`${BASE_URL}/shop?category=outerwear&department=women`);
      browsingLatency.add(resShop.timings.duration);
      check(resShop, {
        "shop status 200": (r) => r.status === 200,
      });

      // 2b. Backend Products API
      const resApiProducts = http.get(`${BASE_URL}/api/products?department=women&limit=8`);
      browsingLatency.add(resApiProducts.timings.duration);
      check(resApiProducts, {
        "api products status 200": (r) => r.status === 200,
      });

      sleep(Math.random() * 2 + 1);

      // 3. Product Details Page (PDP) & API
      const slug = SAMPLE_PRODUCTS[Math.floor(Math.random() * SAMPLE_PRODUCTS.length)];
      const resPdp = http.get(`${BASE_URL}/products/${slug}`);
      browsingLatency.add(resPdp.timings.duration);
      check(resPdp, {
        "pdp status 200": (r) => r.status === 200,
      });

      const resApiPdp = http.get(`${BASE_URL}/api/products/${slug}`);
      browsingLatency.add(resApiPdp.timings.duration);
      check(resApiPdp, {
        "api pdp status 200": (r) => r.status === 200,
      });

      sleep(Math.random() * 3 + 2); // 2-5s reading garment specs
    });

  } else if (rand < 0.85) {
    // ------------------------------------------------------------------------
    // PATH B: Search, Swatch & Macro Inspection (15% of Traffic)
    // ------------------------------------------------------------------------
    group("02_Search_And_Inspection", () => {
      const queries = ["trench", "wool", "blazer", "silk", "dress", "junior"];
      const q = queries[Math.floor(Math.random() * queries.length)];

      const resSearch = http.get(`${BASE_URL}/api/search?q=${q}`);
      browsingLatency.add(resSearch.timings.duration);
      check(resSearch, {
        "search response valid": (r) => r.status === 200 || r.status === 404, // 404 acceptable on static demo
      });

      sleep(Math.random() * 2 + 1);

      // Inspect Lookbook & Video Reel
      const resLookbook = http.get(`${BASE_URL}/lookbook`);
      browsingLatency.add(resLookbook.timings.duration);

      sleep(Math.random() * 2 + 1);
    });

  } else if (rand < 0.95) {
    // ------------------------------------------------------------------------
    // PATH C: Cart & Bag Drawer Operations (10% of Traffic)
    // ------------------------------------------------------------------------
    group("03_Cart_Operations", () => {
      const payload = JSON.stringify({
        productId: "PKLM-W-TR-001",
        variantId: "var-pklm-w-tr-001-sig-s",
        quantity: 1,
      });

      const params = {
        headers: { "Content-Type": "application/json" },
      };

      const resCartAdd = http.post(`${BASE_URL}/api/cart/items`, payload, params);
      cartLatency.add(resCartAdd.timings.duration);

      // Check session
      const resSession = http.get(`${BASE_URL}/api/auth/session`);
      cartLatency.add(resSession.timings.duration);
      check(resSession, {
        "session status 200": (r) => r.status === 200,
      });

      sleep(Math.random() * 1.5 + 1);

      // View Bag
      const resBag = http.get(`${BASE_URL}/bag`);
      cartLatency.add(resBag.timings.duration);

      sleep(Math.random() * 2 + 1);
    });

  } else {
    // ------------------------------------------------------------------------
    // PATH D: Checkout & Order Submission (5% of Traffic)
    // ------------------------------------------------------------------------
    group("04_Checkout_Funnel", () => {
      const resCheckout = http.get(`${BASE_URL}/checkout`);
      checkoutLatency.add(resCheckout.timings.duration);
      check(resCheckout, {
        "checkout page status 200": (r) => r.status === 200,
      });

      sleep(Math.random() * 3 + 2); // Customer filling address form: 2-5s

      // Submit Order with Idempotency Key
      const idempotencyKey = `idemp-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
      const orderPayload = JSON.stringify({
        email: `client-${__VU}-${Date.now()}@luxury-test.com`,
        firstName: "Elena",
        lastName: "Vandermeer",
        address: "10 Rue de la Paix",
        city: "Paris",
        postalCode: "75001",
        country: "FR",
        regionCode: "US",
        items: [{ variantId: "var-pklm-w-tr-001-sig-s", quantity: 1 }],
      });

      const orderHeaders = {
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
      };

      const resSubmit = http.post(`${BASE_URL}/api/checkout/orders`, orderPayload, orderHeaders);
      checkoutLatency.add(resSubmit.timings.duration);

      sleep(Math.random() * 2 + 1);
    });
  }
}
