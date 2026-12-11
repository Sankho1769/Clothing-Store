# TECHNOLOGY STACK AND ENGINEERING DECISIONS
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `TECH-ZKQ-2026-V10.5`
### Status: NEXT.JS 16.4.6 + NODE 24 + SUPABASE POSTGRES 16 + REDIS + WEBAUTHN + SHARP + CI SECURITY SCANS • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-12-11

---

## 1. ARCHITECTURAL OVERVIEW

The **Zequee** digital platform utilizes a single cohesive Next.js + PostgreSQL commerce architecture: a frozen Next.js 16.4.6 App Router storefront with typed Next.js server API routes (`src/app/api/*`), enterprise PostgreSQL 16 (`commerce` schema) on **Supabase**, and optional **Redis** (`ioredis 6.1.0`) caching and rate limiting (with durable PostgreSQL fallback). Competing engines such as Medusa are explicitly excluded.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CLIENT TIERS                                  │
│  Next.js 16 Web Storefront   •   PWA   •   Future Native Mobile Apps   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS (TLS verify-full)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        API & ROUTING LAYER                             │
│  src/proxy.ts Boundary • Next.js Typed API Handlers (/api/*)           │
│  Argon2id + @simplewebauthn/server + sharp@0.35.6 + Outbox Worker      │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
                   ▼                                 ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│       DATA PERSISTENCE TIER          │  │       CACHE & LOCKS TIER     │
│   Supabase PostgreSQL 16 Relational  │  │   Redis 7 In-Memory Store    │
│   (Isolated 'commerce' schema)       │  │   (Distributed Mutex Locks,  │
│   Supavisor Pooler (Port 6543)       │  │    Session Cache, Queues)    │
└──────────────────────────────────────┘  └──────────────────────────────┘
```

---

## 2. FRONTEND TECHNICAL STACK

### 2.1 Core Framework & Language
- **Next.js 16.4.6 (Turbopack + React 18.3.1)**: App Router architecture utilizing React Server Components (RSC), Next.js 16 `src/proxy.ts` security boundary, and typed Route Handlers (`/api/*`). Upgraded from 14.2.35 to eliminate all production Next.js & PostCSS advisories (`npm audit --omit=dev`: **0 advisories**).
- **React 18.3.1**: Concurrent rendering features, client boundary hydration guards, and portal modals.
- **TypeScript 5.6.3**: Strict mode enabled (`"strict": true`). Comprehensive interfaces for commerce types, regional markets, cart items, and API schemas.

### 2.2 Styling & Motion
- **Tailwind CSS 3.4.1**: Utility-first atomic styling with custom design tokens for Zequee brand colors (`brand-pink`, `brand-lemon`, `brand-black`, etc.).
- **Framer Motion 11.11.17**: Physics-based animations, layout transitions, spring dynamics, and smooth drawer slide-overs.
- **@studio-freight/lenis 1.0.42**: Smooth virtualized scrolling with momentum preservation and native touch scrolling support on mobile.
- **Lucide React 0.460.0**: Clean, scalable SVG iconography.

### 2.3 State Management & Data Validation
- **Zustand 5.0.1**: Lightweight, unopinionated client-side state management powering `useCartStore`, `useWishlistStore`, and `useMarketStore` with local storage persistence and SSR hydration guards.
- **Zod 4.6.7**: Strict runtime schema validation (upgraded from `3.23.8` to resolve `GHSA-mrhx-c7xc-m3w5` memory-exhaustion vulnerability) for query parameters, request bodies, customer registration inputs, and API responses.

### 2.4 Progressive Web App (PWA)
- **Web App Manifest (`public/manifest.webmanifest`)**: Standalone display mode, brand theming (`#111111`), custom maskable SVG/PNG icons, and collection shortcuts.
- **Custom Service Worker (`public/sw.js`)**: Cache-first strategy for static assets, network-first for dynamic catalog data, and strict exclusion of sensitive routes (`/checkout`, `/account`).

---

## 3. BACKEND & COMMERCE ARCHITECTURE

### 3.1 Authoritative Commerce Backend Decision
- **Authoritative Architecture Selected**: **Next.js 14 Typed Server Route Handlers (`src/app/api/*`) + PostgreSQL 16 (`commerce` schema via `pg` `8.23.1`)**.
- **Medusa v2 Verification Outcome**: Codebase inspection confirmed Medusa v2 (`@medusajs/*`) is **not installed** and no Medusa workspace/modules exist. Per non-duplication policy, Zequee standardizes on the Next.js + PostgreSQL `commerce` engine rather than maintaining competing commerce engines.

### 3.2 Runtime & Database Drivers
- **`pg` (`8.23.1`)**: Official PostgreSQL driver connecting via `POSTGRES_POOLER_URL` (runtime, `sslmode=verify-full`) and `POSTGRES_DIRECT_URL` (migrations via `scripts/db-migrate.mjs`).
- **`ioredis` (`6.1.0`)**: Optional Redis 7 client (`src/lib/cache/redis.ts`) used when `REDIS_URL` is configured for catalog caching (with ownership-checked lease renewal & atomic Lua release) and distributed rate limiting, with PostgreSQL `commerce.rate_limit_bucket` fallback.
- **`@electric-sql/pglite` (`0.6.1`)**: Embedded PostgreSQL 16 WASM engine used for integration tests and local development when `POSTGRES_POOLER_URL` is not configured (disabled automatically when `ZEQUEE_REQUIRE_POSTGRES=true`).

---

## 4. DATABASE & INFRASTRUCTURE TIER

### 4.1 Database Infrastructure
- **Supabase PostgreSQL 16**: Relational enterprise database with ACID guarantees, foreign keys, and cascading delete constraints.
- **Connection Strategy**:
  - *Runtime Application Queries*: Routed through **Supavisor Transaction Pooler on Port 6543** with prepared statements disabled (`prepare: false`).
  - *Schema Migrations (DDL)*: Routed through **Direct Connection on Port 5432**.
- **TLS Security**: Enforces **`sslmode=verify-full`** with root certificate authority verification.
- **Schema Isolation**: Sensitive commerce entities isolated in `commerce` schema. PostgREST public access is revoked (`REVOKE ALL ON SCHEMA commerce FROM anon, authenticated`).
- **Least-Privilege Roles**:
  - `zequee_app`: DML permissions only (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
  - `zequee_migrator`: DDL permissions only (`CREATE`, `ALTER`, `DROP`).
  - `zequee_worker`: Targeted access for background queue processing.

### 4.2 Storage & Caching
- **Supabase Storage (S3-Compatible API)**: Object storage for high-resolution apparel photography and 3D GLTF models, distributed globally via Cloudflare CDN.
- **Redis 7**: In-memory data store for distributed inventory locks (Redlock), session caching, and BullMQ background task execution.

---

## 5. TESTING & QUALITY ASSURANCE

### 5.1 Automated Test Engines
- **Vitest 5.1.2 + Vite 7.3.8**: Fast unit and PostgreSQL integration test runner (remediating all 6 prior dev-tree advisories). Verified **74 passed / 1 skipped** (live remote Supabase test skipped without `.env`) across 14 test files.
- **Playwright 1.50.1**: Multi-browser end-to-end testing across Desktop Chrome and Mobile Chrome. Verified **26 / 26 user journeys passing**.
- **@electric-sql/pglite**: Official PostgreSQL 16 WASM engine running all 6 SQL migrations, triggers, outbox worker queries, and check constraints inside Node.js.
- **Security Tooling**: ESLint 9 (`npm run lint` with `eslint-config-next@16.4.6`), CycloneDX SBOM generator (`npm run security:sbom` -> `664 packages`), and repository secret scanner (`npm run security:secrets` -> `0` findings).
- **Load & Resilience Suites**: Separated local Node benchmark suite (`tests/load/scenario-a-legitimate-customers.mjs` **65.96 RPS / 0 429s**, `scenario-b-abuse-resistance.mjs` **54 429s / 0 5xx**, `scenario-c-max-capacity.mjs` **105.68 RPS / 0 429s**, `scenario-d-failure-recovery.mjs`) plus distributed 10k blueprint (`tests/load/k6-10k-user-workload.js`).

---

## 6. TECHNOLOGY DECISION MATRIX

| Technology | Installed Version | Proposed / Target | Purpose & Responsibility | Justification & Trade-Offs | Security & Compliance | License | Status |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: | :---: |
| **Next.js** | `16.4.6` | `16.4.x` | Storefront framework, SSR, SSG, API routes, `proxy.ts` | Eliminates Next.js/PostCSS CVEs (`0` prod audit advisories). | Host/proxy guard + zero prod CVEs | MIT | **VERIFIED** |
| **React** | `18.3.1` | `18.3.x` | UI component library | Stable concurrent features, robust ecosystem. | Zero known CVEs | MIT | **VERIFIED** |
| **TypeScript** | `5.6.3` | `5.6.x` | Static typing & interface definitions | Eliminates runtime null pointer errors; enables typed commerce contracts. | Strict compilation mode | Apache-2.0 | **VERIFIED** |
| **Tailwind CSS** | `3.4.19` | `3.4.x` | Utility-first CSS styling | High development speed; zero unused CSS in production builds. | Content-sanitized purging | MIT | **VERIFIED** |
| **Framer Motion**| `11.11.17` | `11.11.x` | Declarative UI animation & drawer physics | Hardware-accelerated transitions; accessible reduced-motion support. | Client-side only | MIT | **VERIFIED** |
| **Lenis** | `1.3.29` | `1.3.x` | Smooth virtualized scrolling | Cinematic scroll momentum without scroll locking or touch latency. | Safe scroll interpolation | MIT | **VERIFIED** |
| **Zustand** | `5.0.1` | `5.0.x` | Global client-side state management | Minimal bundle size (<2kB); robust hydration guard pattern. | Memory-only / LocalStorage | MIT | **VERIFIED** |
| **Zod** | `4.6.7` | `4.6.x` | Schema validation | Eliminates `GHSA-mrhx-c7xc-m3w5` memory-exhaustion vulnerability. | Type-safe input parsing | MIT | **VERIFIED** |
| **PostgreSQL** | `16` (PGlite / Supabase) | `16.x` | Authoritative relational data store | ACID transactions, atomic row-level locks, check constraints. | TLS `verify-full`, schema lockdown | PostgreSQL | **VERIFIED** |
| **Supavisor** | Cloud | `1.x` | Connection pooler for PostgreSQL | Transaction pooling on Port 6543 handles high connection concurrency. | Prepared statement disablement | Apache-2.0 | **VERIFIED** |
| **pg (node-postgres)** | `8.23.1` | `8.23.x` | Supabase / PostgreSQL TCP driver | Strict TLS `verify-full`, pooled connections (`src/lib/db/pool.ts`), multi-connection concurrency. | `rejectUnauthorized: true` | MIT | **VERIFIED** |
| **ioredis** | `6.1.0` | `6.1.x` | Optional Redis client | Distributed caching & rate limiting (`src/lib/cache/redis.ts`) when `REDIS_URL` is configured. | Password / TLS ready | MIT | **INSTALLED / STANDBY** |
| **PGlite** | `0.6.1` | `0.6.x` | In-memory / local WASM PostgreSQL 16 engine | Executes real SQL migrations & triggers in Vitest and local dev without Docker dependency. | Isolated sandbox environment | Apache-2.0 | **VERIFIED** |
| **Vitest** | `5.1.2` | `5.1.x` | Unit & integration test runner | Native ESM execution (Vite `7.3.8`, `0` dev CVEs); **74 passed / 1 live-DB skipped**. | Developer dependency | MIT | **VERIFIED** |
| **ESLint** | `9.39.x` | `9.39.x` | Static code & Next 16 linting | `eslint-config-next@16.4.6` flat config enforcing strict API/lib rules (**0 errors**). | Developer dependency | MIT | **VERIFIED** |
| **Playwright** | `1.50.1` | `1.50.x` | Browser E2E automation | Cross-browser testing across Desktop Chrome and Pixel 5 mobile (**26 / 26 passed**). | Developer dependency | Apache-2.0 | **VERIFIED** |
| **Medusa** | Not Installed | Deferred / Replaced | N/A | Codebase inspection verified 0 `@medusajs/*` packages; consolidated onto Next.js + PostgreSQL `commerce`. | N/A | BSL / MIT | **DEFERRED** |
| **Redis** | Planned (Local Docker) | `7.x` | Caching & distributed mutex locks | Sub-millisecond latency for inventory holds and session tokens. | Password authenticated | BSD-3-Clause | **PLANNED** |
| **Stripe Elements**| Planned | Latest | Client-side tokenized payments | SAQ-A PCI-DSS compliance; customer card data never touches Zequee servers. | TLS 1.3, 3DS2 verification | Proprietary | **PLANNED** |
| **Expo / React Native** | Roadmap | SDK 52+ | Native mobile apps (iOS & Android) | Shared TypeScript code; native performance on mobile devices. | App store security guidelines | MIT | **ROADMAP** |
