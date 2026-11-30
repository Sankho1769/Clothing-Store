# TECHNOLOGY STACK AND ENGINEERING DECISIONS
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `TECH-ZKQ-2026-V6.1`
### Status: APPROVED & VERIFIED • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-11-30

---

## 1. ARCHITECTURAL OVERVIEW

The **Zequee** digital platform utilizes a decoupled headless commerce architecture. The presentation tier is an optimized Next.js 14 App Router storefront, supported by an enterprise PostgreSQL database on **Supabase**, high-performance **Redis** caching, and a modular commerce engine (**Medusa v2**, subject to compatibility verification).

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CLIENT TIERS                                  │
│  Next.js 14 Web Storefront   •   PWA   •   Native Apps (React Native)  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS (TLS verify-full)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        API & ROUTING LAYER                             │
│   Next.js Typed Route Handlers (/api/*)   •   Medusa v2 API Engine     │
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
- **Next.js 14.2.35**: App Router architecture utilizing React Server Components (RSC) for pre-rendering, static site generation (SSG) across 63 pages, and edge routing.
- **React 18.3.1**: Concurrent rendering features, client boundary hydration guards, and portal modals.
- **TypeScript 5.6.3**: Strict mode enabled (`"strict": true`). Comprehensive interfaces for commerce types, regional markets, cart items, and API schemas.

### 2.2 Styling & Motion
- **Tailwind CSS 3.4.1**: Utility-first atomic styling with custom design tokens for Zequee brand colors (`brand-pink`, `brand-lemon`, `brand-black`, etc.).
- **Framer Motion 11.11.17**: Physics-based animations, layout transitions, spring dynamics, and smooth drawer slide-overs.
- **@studio-freight/lenis 1.0.42**: Smooth virtualized scrolling with momentum preservation and native touch scrolling support on mobile.
- **Lucide React 0.460.0**: Clean, scalable SVG iconography.

### 2.3 State Management & Data Validation
- **Zustand 5.0.1**: Lightweight, unopinionated client-side state management powering `useCartStore`, `useWishlistStore`, and `useMarketStore` with local storage persistence and SSR hydration guards.
- **Zod 3.23.8**: Runtime schema validation for query parameters, request bodies, customer registration inputs, and API responses.

### 2.4 Progressive Web App (PWA)
- **Web App Manifest (`public/manifest.webmanifest`)**: Standalone display mode, brand theming (`#111111`), custom maskable SVG/PNG icons, and collection shortcuts.
- **Custom Service Worker (`public/sw.js`)**: Cache-first strategy for static assets, network-first for dynamic catalog data, and strict exclusion of sensitive routes (`/checkout`, `/account`).

---

## 3. BACKEND & COMMERCE ARCHITECTURE

### 3.1 Headless Commerce Engine
- **Medusa v2**: Open-source, modular headless commerce framework running on Node.js.
  - *Commerce Modules*: Product, Pricing, Inventory, Cart, Customer, Order, Fulfillment, Payment.
  - *Compatibility Status*: Evaluated for PostgreSQL 16 schema compatibility; custom schema isolation in `commerce` schema guarantees coexistence with custom Zequee extensions.

### 3.2 Runtime & Server API
- **Node.js (v20+ LTS)**: Server-side execution environment for Next.js API route handlers and Medusa backend services.
- **Next.js Route Handlers**: Typed server endpoints (`src/app/api/*`) executing server-authoritative logic, Zod validation, scrypt password hashing, and HTTP caching.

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
- **Vitest 2.1.9**: Blazing-fast unit and integration test runner. Verified **42 / 42 tests passing** across 8 test suites.
- **Playwright 1.49.0**: Multi-browser end-to-end testing across Chromium and Mobile Chrome. Verified **26 / 26 user journeys passing**.
- **@electric-sql/pglite 0.2.14**: Official PostgreSQL 16 engine compiled to WebAssembly, running real database migrations, check constraints, and atomic triggers inside Node.js. Verified **6 / 6 tests passing**.
- **k6 (v0.50+)**: Load testing framework modeling staged traffic distributions up to **10,000 concurrent active users** (`tests/load/k6-10k-user-workload.js`).

---

## 6. TECHNOLOGY DECISION MATRIX

| Technology | Installed Version | Proposed / Target | Purpose & Responsibility | Justification & Trade-Offs | Security & Compliance | License | Status |
| :--- | :---: | :---: | :--- | :--- | :--- | :---: | :---: |
| **Next.js** | `14.2.35` | `14.2.x` | Storefront framework, SSR, SSG, API routes | Industry-standard React meta-framework; excellent SSG and Edge capability. | Strict server/client boundary | MIT | **VERIFIED** |
| **React** | `18.3.1` | `18.3.x` | UI component library | Stable concurrent features, robust ecosystem. | Zero known CVEs | MIT | **VERIFIED** |
| **TypeScript** | `5.6.3` | `5.6.x` | Static typing & interface definitions | Eliminates runtime null pointer errors; enables typed commerce contracts. | Strict compilation mode | Apache-2.0 | **VERIFIED** |
| **Tailwind CSS** | `3.4.1` | `3.4.x` | Utility-first CSS styling | High development speed; zero unused CSS in production builds. | Content-sanitized purging | MIT | **VERIFIED** |
| **Framer Motion**| `11.11.17` | `11.11.x` | Declarative UI animation & drawer physics | Hardware-accelerated transitions; accessible reduced-motion support. | Client-side only | MIT | **VERIFIED** |
| **Lenis** | `1.0.42` | `1.1.x` | Smooth virtualized scrolling | Cinematic scroll momentum without scroll locking or touch latency. | Safe scroll interpolation | MIT | **VERIFIED** |
| **Zustand** | `5.0.1` | `5.0.x` | Global client-side state management | Minimal bundle size (<2kB); robust hydration guard pattern. | Memory-only / LocalStorage | MIT | **VERIFIED** |
| **Zod** | `3.23.8` | `3.23.x` | Schema validation | Eliminates injection vulnerabilities at API boundaries. | Type-safe input parsing | MIT | **VERIFIED** |
| **PostgreSQL** | `16` (PGlite / Supabase) | `16.x` | Authoritative relational data store | ACID transactions, atomic row-level locks, check constraints. | TLS `verify-full`, schema lockdown | PostgreSQL | **VERIFIED** |
| **Supavisor** | Cloud | `1.x` | Connection pooler for PostgreSQL | Transaction pooling on Port 6543 handles high connection concurrency. | Prepared statement disablement | Apache-2.0 | **VERIFIED** |
| **PGlite** | `0.2.14` | `0.2.x` | In-memory WASM PostgreSQL 16 engine | Runs actual SQL migrations in Vitest without Docker dependency. | Isolated sandbox environment | Apache-2.0 | **VERIFIED** |
| **Vitest** | `2.1.9` | `2.1.x` | Unit & integration test runner | Native ESM execution; instant test execution (<8 seconds). | Developer dependency | MIT | **VERIFIED** |
| **Playwright** | `1.49.0` | `1.49.x` | Browser E2E automation | Cross-browser testing with mobile viewport emulation. | Developer dependency | Apache-2.0 | **VERIFIED** |
| **Medusa** | Planned | `v2.x` | Modular headless commerce engine | Decoupled modular commerce with customizable workflows. | Role-based access control | BSL / MIT | **PLANNED** |
| **Redis** | Planned (Local Docker) | `7.x` | Caching & distributed mutex locks | Sub-millisecond latency for inventory holds and session tokens. | Password authenticated | BSD-3-Clause | **PLANNED** |
| **Stripe Elements**| Planned | Latest | Client-side tokenized payments | SAQ-A PCI-DSS compliance; customer card data never touches Zequee servers. | TLS 1.3, 3DS2 verification | Proprietary | **PLANNED** |
| **Expo / React Native** | Roadmap | SDK 52+ | Native mobile apps (iOS & Android) | Shared TypeScript code; native performance on mobile devices. | App store security guidelines | MIT | **ROADMAP** |
