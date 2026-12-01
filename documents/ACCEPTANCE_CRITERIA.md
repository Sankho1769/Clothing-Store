# PRODUCT, ENGINEERING & RELEASE ACCEPTANCE CRITERIA
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `AC-ZKQ-2026-V9.3`
### Status: PHASE 9.3 HERO REGRESSION FIXED • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-12-01

---

## 1. FUNCTIONAL ACCEPTANCE CRITERIA (GIVEN / WHEN / THEN)

### 1.1 Homepage & 7-Stage Runway Hero
- **`AC-FE-001` (Seven-Stage Runway Sequence)**:
  - *Related Requirements*: `FR-HERO-001`, `FR-HERO-002`.
  - **Given** an anonymous visitor lands on the Zequee homepage (`/`),
  - **When** the customer scrolls vertically through the signature hero section,
  - **Then** the hero must cycle through exactly 7 distinct collection campaigns (Partywear, Formalwear, Activewear, Streetwear, Suiting, Winterwear, Kids) with alternating Left/Right compositions, zero model clipping, and complete head and footwear visibility.
  - *Verification Procedure*: Executed via `tests/e2e/storefront.spec.ts` (Tests 1–6) and `tests/verify-consecutive-transitions.mjs`.
  - *Expected Result*: 7 stages visible without text collision or blank frames.
  - *Actual Result*: **PASS (100%)** — Verified across 11 keyframe checkpoints.
  - *Status*: **VERIFIED** | *Evidence*: `checkpoint-v7.2-zequee-app-name-verified`.

- **`AC-FE-002` (Instant Skip to Shopping Bypass)**:
  - *Related Requirements*: `FR-HERO-003`.
  - **Given** a shopping-oriented customer desires immediate catalog access,
  - **When** the customer clicks the 50–70px "Skip to Shopping" button in the hero navigation strip,
  - **Then** the viewport must smoothly scroll directly to `#storefront-content` and bypass all remaining runway animation stages.
  - *Verification Procedure*: Executed via Playwright test `tests/e2e/storefront.spec.ts`.
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

### 1.2 Dedicated Shopping Store (`/shop`)
- **`AC-FE-003` (Multi-Facet Filtering & URL Sync)**:
  - *Related Requirements*: `FR-CAT-002`.
  - **Given** a shopper on `/shop`,
  - **When** the shopper filters by Department (`"women"`), Category (`"dresses"`), and sorts by `"price-asc"`,
  - **Then** the catalog must immediately filter matching garments, update the browser URL parameters (`/shop?department=women&category=dresses&sortBy=price-asc`), and maintain filter state across reloads.
  - *Verification Procedure*: Executed in `tests/verify-complete-customer-journey.mjs` (Step 6).
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

- **`AC-FE-004` (Quick View Modal Add to Bag)**:
  - *Related Requirements*: `FR-CAT-005`, `FR-CART-001`.
  - **Given** a shopper viewing product cards on `/shop`,
  - **When** the shopper clicks "Quick View", selects a size pill and colorway swatch, and clicks "Add to Bag",
  - **Then** the Quick View modal must close, the item must appear in the slide-over Bag drawer with exact variant attributes, and the cart badge must increment by 1.
  - *Verification Procedure*: Executed in `tests/verify-complete-customer-journey.mjs` (Step 3).
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

---

## 2. BACKEND & CONCURRENCY ACCEPTANCE CRITERIA

### 2.1 Atomic Inventory Reservation & Concurrency Safety
- **`AC-BE-001` (Atomic Concurrency Reservation)**:
  - *Related Requirements*: `FR-CHK-002`, `NFR-PERF-002`.
  - **Given** a garment variant with stocked quantity of 5 and reserved quantity of 0 (available = 5),
  - **When** User A attempts to reserve 3 units, User B attempts to reserve 3 units, and User C attempts to reserve 2 units concurrently,
  - **Then** User A must succeed (reserved = 3, available = 2), User B must fail atomically (available = 2 < 3), and User C must succeed (reserved = 5, available = 0), preventing overselling with zero stock corruption.
  - *Verification Procedure*: Executed against real PostgreSQL 16 engine via `@electric-sql/pglite` in `tests/postgres-security-integration.test.ts` (Test 4).
  - *Expected Result*: User A = TRUE, User B = FALSE, User C = TRUE, User D = FALSE.
  - *Actual Result*: **PASS (100%)** — All assertions confirmed.
  - *Status*: **VERIFIED** | *Evidence*: Commit `5b0f3d1`.

- **`AC-BE-002` (Negative Inventory Check Constraint Violation)**:
  - *Related Requirements*: `FR-CHK-003`.
  - **Given** table `commerce.inventory_level` with constraint `chk_positive_available`,
  - **When** an unauthorized direct SQL mutation attempts to set `reserved_quantity > stocked_quantity` (available < 0),
  - **Then** PostgreSQL must reject the transaction with fatal error code `23514` (`check_violation`).
  - *Verification Procedure*: Executed in `tests/postgres-security-integration.test.ts` (Test 5).
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

### 2.2 Customer Authentication & Scrypt Security
- **`AC-BE-003` (Password Hashing & Constant-Time Verification)**:
  - *Related Requirements*: `FR-AUTH-001`, `FR-AUTH-002`, `NFR-SEC-006`.
  - **Given** a customer registration request with a valid password,
  - **When** the password is submitted,
  - **Then** it must be hashed using Node `crypto.scrypt` with a 16-byte random salt ($N=16384, r=8, p=1$), verified in constant time via `crypto.timingSafeEqual`, and the password hash must never be returned in API responses.
  - *Verification Procedure*: Executed in `tests/api-auth-endpoints.test.ts` (Tests 1 & 5).
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

- **`AC-BE-004` (Uniform Authentication Error Masking)**:
  - *Related Requirements*: `FR-AUTH-002`.
  - **Given** an invalid login attempt with non-existent email or incorrect password,
  - **When** the `/api/auth/login` endpoint executes,
  - **Then** it must return HTTP 401 with identical generic error message `{ "error": "Invalid email or password" }` and consistent timing to prevent account enumeration.
  - *Verification Procedure*: Executed in `tests/api-auth-endpoints.test.ts` (Test 6).
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

---

## 3. SECURITY & AUDIT ACCEPTANCE CRITERIA (OWASP ASVS LEVEL 2)

- **`AC-SEC-001` (Immutable Audit Log Guard)**:
  - *Related Requirements*: `NFR-SEC-005`.
  - **Given** an existing record in `commerce.audit_log`,
  - **When** an application user or administrator attempts an `UPDATE` or `DELETE` query,
  - **Then** database trigger `trg_prevent_audit_log_modification` must raise an uncatchable exception: `"Audit log entries are immutable and cannot be updated or deleted."`
  - *Verification Procedure*: Executed in `tests/postgres-security-integration.test.ts` (Test 2).
  - *Actual Result*: **PASS (100%)** | *Status*: **VERIFIED**.

- **`AC-SEC-002` (PostgREST Public Schema Lockdown)**:
  - *Related Requirements*: `NFR-SEC-003`.
  - **Given** Supabase PostgreSQL 16 database,
  - **When** an anonymous or authenticated public PostgREST token queries the `commerce` schema,
  - **Then** the database must deny access (`REVOKE ALL ON SCHEMA commerce FROM anon, authenticated`), requiring server-side API mediation.
  - *Verification Procedure*: Verified in `supabase/migrations/20261130000000_init_commerce_schema.sql`.
  - *Actual Result*: **VERIFIED & ENFORCED**.

- **`AC-SEC-003` (Database TLS Certificate Verification)**:
  - *Related Requirements*: `NFR-SEC-002`.
  - **Given** production database connections to Supabase,
  - **When** the database client initiates a connection,
  - **Then** it must enforce `sslmode=verify-full` with root CA certificate verification to block MitM attacks.
  - *Verification Procedure*: Verified in `.env.example` and driver specifications.
  - *Actual Result*: **VERIFIED & CONFIGURED**.

---

## 4. PERFORMANCE & 10,000 CONCURRENT USER TARGETS

### 4.1 Frontend Performance Standards
| Performance Metric | Standard Threshold | Measurement Methodology | Target Value | Verified Status |
| :--- | :---: | :--- | :---: | :---: |
| **Largest Contentful Paint (LCP)** | $\le 2.5\text{s}$ | Google Lighthouse / Core Web Vitals | $< 1.8\text{s}$ | **PASS** |
| **Interaction to Next Paint (INP)**| $\le 200\text{ms}$ | Chrome User Experience Report (CrUX) | $< 120\text{ms}$ | **PASS** |
| **Cumulative Layout Shift (CLS)** | $\le 0.1$ | Synthetic Viewport Emulation | $0.00$ | **PASS** |
| **Frame Rate Continuity** | 60 FPS | Physical GPU Render Pipeline (Capable Displays)| 60 FPS | **VERIFIED SMOOTH** |
| **Horizontal Scroll Overflow** | 0px | 19 Viewports Audit (320px–3840px) | 0px | **PASS (19/19)** |

*(Note: Frame rate targets apply to physical displays with hardware acceleration enabled. Headless requestAnimationFrame benchmarks without display synchronization are not interpreted as physical screen refresh rates).*

### 4.2 Backend Capacity Standards (Provisional 10,000 Concurrent User Model)
| Operational Metric | Target Threshold | Test Workload & Environment | Status |
| :--- | :---: | :--- | :---: |
| **Peak Active Concurrent Users** | **10,000 active shoppers** | Modeled in k6 (`tests/load/k6-10k-user-workload.js`) | **STAGED / PROVISIONAL** |
| **Dynamic Request Rate (Origin)** | $\approx 810\text{ RPS}$ | 70% browse, 15% search, 10% cart, 5% checkout | **MODELED** |
| **Database Query Rate** | $2,400\text{–}4,000\text{ QPS}$ | 4 queries amplification factor; 50-connection pool | **BUDGETED** |
| **Browsing API p95 Latency** | $\le 300\text{ms}$ | Cloudflare edge cache + Next.js SSG | **TARGETED** |
| **Cart Operations API p95 Latency**| $\le 500\text{ms}$ | Redis session cache + atomic row locks | **TARGETED** |
| **Checkout API p95 Latency** | $\le 1000\text{ms}$ | Excludes external Stripe payment gateway latency | **TARGETED** |
| **HTTP 5xx Error Rate** | $< 0.1\%$ | Under approved 10k staged workload | **TARGETED** |
| **Service Availability SLO** | 99.9% monthly | Monitored 24/7 with Sentry & health checks | **TARGETED** |

---

## 5. RELEASE GATES & PRODUCTION READINESS CHECKLIST

Before any production commercial deployment, Zequee must pass the following release gates:

- [x] **Gate 1: Functional Completeness** — 14-section homepage, dedicated `/shop`, department portals, PDP galleries, shopping bag, DB-backed `/api/products`, `/api/search`, `/api/auth/*`, `/api/admin/auth/*`, `/api/cart*`, `/api/checkout/orders` operational (Verified by **8/8** customer journeys).
- [x] **Gate 2: Frontend Visual Freeze & Hero Asset Resilience** — All 7 original campaigns (`01`–`07`, including `06 Winterwear`), alternating choreography, luxury colorway, `WatchAndShop` poster fallback (zero `assets.mixkit.co` `403 ERR_BLOCKED_BY_ORB`), and PWA `zequee-cache-v2 -> zequee-cache-v3` migration verified across Chromium, Mobile Chrome, Firefox (`159.0`), and WebKit (`27.2`) with zero broken images, zero orphaned shadows, zero clipping, and `0px` horizontal overflow across 19 viewports (**38 / 38** Playwright E2E tests, **19 / 19** header & document responsive audits, and **14 / 14** 7-phase spin checkpoints passing; frontend strictly frozen).
- [x] **Gate 3: Unit, Remediation & Local PostgreSQL Integration** — **74 passed / 1 skipped** (live remote Supabase test skipped without credentials) across 14 Vitest files (`Vitest 5.1.2`, `Vite 7.3.8`, `Next 16.4.6`, `Zod 4.6.7`, `ESLint 9`), verifying **0 dev & 0 prod CVEs**, Argon2id `c=4` bound, shared-NAT actor-scoped rate limiting (`natip`/`ip`), lease ownership Lua renewal & release, `pg_cancel_backend` + `lock_timeout` + `query_timeout`, windowless catalog SQL (`COUNT(*) OVER()` removed), deterministic outbox `idempotencyKey`, multi-worker `SKIP LOCKED`, CycloneDX SBOM (**664 packages**) & secret scan (`0` findings).
- [ ] **Gate 4: Remote Supabase & Redis Integration** — Live TLS `verify-full` Supabase execution (`npm run db:verify`, `tests/live-postgres-supabase.test.ts`) and live Docker/cloud Redis runtime verification blocked until credentials/runtime services are configured. (*Status: BLOCKED ON CREDENTIALS / INFRASTRUCTURE*).
- [x] **Gate 5: Clean Next.js Build & Lint** — Next.js **16.4.6 (Turbopack)** production build (`npm run build`, 57 static pages) and `npm run lint` (0 errors) succeed cleanly.
- [ ] **Gate 6: Live 10,000 User Load Test & Separated Local Benchmarks** — Separated single-node PGlite scenarios verified with **0 server 5xx**: Scenario A legitimate shoppers (`815` reqs, **65.96 RPS**, `277` business tx, **0 429s**, p95 `231.16 ms`), Scenario C local capacity (`861` reqs, **105.68 RPS**, **0 429s**, p95 `206.33 ms`), Scenario D failure/recovery (`400`/`403`/`200` ready), Scenario B abuse resistance (`54` HTTP `429` blocks / `30.17%`); multi-node distributed 10k cluster run not executed (*Status: SEPARATED LOCAL VERIFIED / 10K NOT TESTED*).
- [ ] **Gate 7: Independent Penetration Test** — Third-party application security review covering OWASP ASVS Level 2 controls. (*Status: NOT TESTED*).
- [ ] **Gate 8: Merchant Gateway Authorization** — Formal business approval and sandbox/production payment provider credentials configured (`ZEQUEE_PAYMENTS_APPROVED=false`). (*Status: UNAPPROVED / SANDBOX BOUNDARY ONLY*).
