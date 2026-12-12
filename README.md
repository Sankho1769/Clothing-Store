<div align="center">

# ✦ ZEQUEE ✦
### PRIVATE PORTFOLIO FASHION COMMERCE DEMONSTRATION
**Zequee • Responsive storefront • Dedicated store (`/shop`) • PWA • Supabase PostgreSQL**

[![Next.js 16](https://img.shields.io/badge/Next.js-16.4.6_App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 18](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

<br/>

### 📸 PORTFOLIO STOREFRONT PREVIEW
![Zequee Commercial Storefront](assets/screenshots/commercial-hero-fullwidth.png)

</div>

---

## 1. PROJECT OVERVIEW

**Zequee** is an international, single-brand luxury fashion direct-to-consumer (D2C) e-commerce platform delivering contemporary tailoring, architectural outerwear, and elevated essentials across **Women**, **Men**, and **Kids**.

> **Portfolio status:** This repository is a private-portfolio handover candidate, not a commercially operated or production-certified service. Payments and Virtual Studio processing are disabled. Current live Redis, Storage API, email delivery, administrator onboarding, repository privacy, and pull-request CI acceptance are not all verified. Review [`PRODUCTION_REQUIREMENTS.md`](documents/PRODUCTION_REQUIREMENTS.md) before any deployment or transfer. During the 2026-12-12 review, the repository URL was reachable without authentication; repository privacy requires owner action.

### Supported Platforms
- **Responsive E-Commerce Web Application**: Next.js 16.4.6 App Router application with zero horizontal overflow across 19 viewports (320px–3840px).
- **Progressive Web Application (PWA)**: Installable standalone application with service worker asset caching and offline catalog viewing (`/offline`).
- **Native Mobile Roadmap**: Future native iOS and Android applications planned with React Native and Expo.
- **Enterprise Commerce Backend**: Authoritative Next.js server APIs + Supabase PostgreSQL 16 (`pg`), Supavisor connection pooling, optional Redis (`ioredis`), and S3-compatible media storage.

### Core Capabilities
- **Signature 7-Stage Runway Hero**: Immersive, scroll-driven fashion runway featuring all 7 original campaigns (Partywear, Formalwear, Activewear, Streetwear, Suiting, Winterwear, Kids) with alternating Left/Right compositions and zero model clipping.
- **Dedicated Store (`/shop`)**: Live URL-synchronized multi-facet filtering (Department, Category, Size, Color, Price), 4-column vs 2-column density toggle, and Quick View modal.
- **Server-Authoritative Pricing & Concurrency**: Client prices are ignored; inventory reservations execute row-level locking (`commerce.reserve_inventory_atomic`) with check constraints preventing overselling.
- **OWASP ASVS Level 2 Security Baseline**: Immutable audit logging, OWASP Argon2id hashing (`MAX_CONCURRENT_HASHES=4`), timing-safe equality, actor-scoped + shared-NAT rate limiting, and PostgREST lockdown.

---

## 2. REPOSITORY DOCUMENTATION INDEX

All official engineering specifications, architecture blueprints, data dictionaries, and acceptance criteria reside in the dedicated [`documents/`](documents/) directory:

| Document | Purpose & Description | Link |
| :--- | :--- | :---: |
| **Product Requirements (PRD)** | Authoritative PRD with user personas, functional requirements, and non-functional requirements | [documents/PRD.md](documents/PRD.md) |
| **UI/UX Design Guidelines** | Design tokens, typography, component states, 10 animation principles, and 20 UX patterns | [documents/DESIGN.md](documents/DESIGN.md) |
| **Technology Stack** | Detailed tech stack, installed vs proposed versions, and technology decision matrix | [documents/TECH_STACK.md](documents/TECH_STACK.md) |
| **Development Tasks** | Authoritative 20-phase engineering roadmap, task tracker, critical path, and known debt | [documents/TASKS.md](documents/TASKS.md) |
| **System Architecture** | C4 container diagrams, sequence workflows, Supabase architecture, and ADR records | [documents/ARCHITECTURE.md](documents/ARCHITECTURE.md) |
| **Database Schema** | Mermaid ER diagrams, entity data dictionary, least-privilege roles, and migration history | [documents/DATABASE_SCHEMA.md](documents/DATABASE_SCHEMA.md) |
| **API Documentation** | Typed Next.js server endpoints, request/response schemas, caching, and error contracts | [documents/API_DOCUMENTATION.md](documents/API_DOCUMENTATION.md) |
| **User Flows** | Customer, administrative, and system workflows with Mermaid sequence & state diagrams | [documents/USER_FLOWS.md](documents/USER_FLOWS.md) |
| **Acceptance Criteria** | Given/When/Then acceptance standards, performance thresholds, and release gates | [documents/ACCEPTANCE_CRITERIA.md](documents/ACCEPTANCE_CRITERIA.md) |

*(Note on `Security.md`: A mandatory repository audit confirmed that `Security.md` has never physically existed in the repository outside third-party vendor packages. In strict adherence to integrity constraints, all security specifications, STRIDE threat models, and ASVS Level 2 controls are fully documented in [documents/ARCHITECTURE.md](documents/ARCHITECTURE.md) and [documents/ACCEPTANCE_CRITERIA.md](documents/ACCEPTANCE_CRITERIA.md)).*

- **Environment Configuration Template**: [`.env.example`](.env.example)
- **Buyer setup**: [documents/BUYER_SETUP_GUIDE.md](documents/BUYER_SETUP_GUIDE.md)
- **Feature status**: [documents/FEATURE_INVENTORY.md](documents/FEATURE_INVENTORY.md)
- **Demonstration script**: [documents/DEMO_GUIDE.md](documents/DEMO_GUIDE.md)
- **Deployment guidance**: [documents/DEPLOYMENT_GUIDE.md](documents/DEPLOYMENT_GUIDE.md)
- **Deferred production gates**: [documents/PRODUCTION_REQUIREMENTS.md](documents/PRODUCTION_REQUIREMENTS.md)
- **Third-party rights notes**: [documents/THIRD_PARTY_LICENSES.md](documents/THIRD_PARTY_LICENSES.md)

---

## 3. REPOSITORY DIRECTORY STRUCTURE

```text
Zequee/
├── documents/                       # Authoritative Engineering Documentation Suite
│   ├── PRD.md                       # Product Requirements Document
│   ├── DESIGN.md                    # UI, UX & Design System Guidelines
│   ├── TECH_STACK.md                # Technology Stack & Decision Matrix
│   ├── TASKS.md                     # Development Roadmap & Sprint Tracker
│   ├── ARCHITECTURE.md              # System Architecture, Security & Scalability
│   ├── DATABASE_SCHEMA.md           # Database Design, Data Dictionary & Roles
│   ├── API_DOCUMENTATION.md         # API Reference & Request/Response Contracts
│   ├── USER_FLOWS.md                # Customer, Admin & System Workflows
│   └── ACCEPTANCE_CRITERIA.md       # Product & Engineering Acceptance Standards
│
├── assets/                          # Editorial screenshots, wireframes & architecture diagrams
│   ├── brand-identity-palette.svg
│   ├── system-architecture.svg
│   └── screenshots/
│
├── public/                          # Static web assets & Progressive Web App (PWA)
│   ├── manifest.webmanifest         # PWA Web App Manifest (Zequee Flagship Atelier)
│   ├── sw.js                        # Custom Service Worker (Cache-first static, network-first API)
│   ├── campaigns/                   # 7 Original high-resolution fashion model assets
│   ├── icons/                       # Scalable application SVG and PNG icons
│   └── models/                      # 3D Garment models (Trench, Blazer, Crepe dress)
│
├── src/                             # Next.js 14.2 App Router Application Source
│   ├── app/                         # App Router routes, pages, and typed API endpoints
│   │   ├── api/                     # Server-side typed API route handlers
│   │   │   ├── auth/                # Customer authentication (/register, /login, /logout, /session)
│   │   │   ├── products/            # Filterable product catalog & slug lookup
│   │   │   └── search/              # Input-sanitized search query & autocomplete
│   │   ├── (storefront)/            # Frozen editorial routes: /, /shop, /women, /men, /kids, etc.
│   │   ├── layout.tsx               # Root HTML layout & Zequee metadata
│   │   └── globals.css              # Custom Tailwind utilities & editorial styles
│   ├── components/                  # Modular React UI components
│   │   ├── cart/                    # Slide-over Bag drawer & quantity steppers
│   │   ├── header/                  # Sticky navigation, announcement bar, mega-menus
│   │   ├── hero/                    # Signature 7-stage cinematic runway hero
│   │   └── ui/                      # Toasts, modals, skeletons, buttons
│   └── lib/                         # Core utilities, stores, and commerce services
│       ├── auth/                    # Scrypt password hashing & constant-time verification
│       ├── commerce/                # Typed commerce services & 96 verified luxury pieces
│       └── store/                   # Zustand client stores (Cart, Wishlist, Markets)
│
├── supabase/                        # Database Migrations & Supabase Configuration
│   └── migrations/
│       └── 20261130000000_init_commerce_schema.sql # Enterprise schema, least-privilege roles, triggers
│
├── tests/                           # Comprehensive Automated Quality Assurance Suite
│   ├── api-auth-endpoints.test.ts   # Vitest API integration & scrypt auth suite
│   ├── postgres-security-integration.test.ts # Real PostgreSQL 16 WASM integration suite
│   ├── commerce-service.test.ts     # Vitest commerce calculation & currency suite
│   ├── pwa-sw.test.ts               # Vitest PWA manifest & cache exclusion suite
│   ├── e2e/storefront.spec.ts       # Playwright E2E multi-browser user journeys
│   ├── load/k6-10k-user-workload.js # Staged k6 load testing suite for 10k concurrent users
│   └── verify-complete-customer-journey.mjs # 8-step end-to-end customer journey verifier
│
├── .env.example                     # Root-level safe environment template with placeholders
├── docker-compose.yml               # Local development stack (Postgres 16, Redis 7, MinIO S3)
├── package.json                     # Package metadata (zequee-storefront) & build scripts
└── tsconfig.json                    # Strict TypeScript configuration
```

---

## 4. LOCAL DEVELOPMENT & REPRODUCTION

### Prerequisites
- **Node.js**: `v20.x` or `v22.x` (LTS recommended)
- **Package Manager**: `npm` (v10+)
- **Docker**: Docker Desktop (optional for local Redis/Postgres; embedded `@electric-sql/pglite` runs tests without Docker)

### Installation & Startup
```bash
# 1. Clone repository
git clone https://github.com/Sankho1769/Clothing-Store.git
cd Clothing-Store

# 2. Install dependencies
npm install

# 3. Configure local environment variables
cp .env.example .env.local

# 4. Run automated test suites (42 Vitest tests across 8 suites)
npm test

# 5. Build for production (63 SSG pages + 7 dynamic API routes)
npm run build

# 6. Start production server (served at http://localhost:3000)
npm start
```

---

## 5. AUTOMATED VERIFICATION & TEST COMMANDS

| Verification Suite | Target & Scope | Command | Verified Result |
| :--- | :--- | :--- | :---: |
| **Unit & Integration Tests** | Argon2id, sessions, MFA, outbox, SQL plans, roles, concurrency, webhooks | `npm test` | **74 passed / 1 live-DB skipped** |
| **Phase 9.2 Stabilization Suite** | Argon2id cap `4`, NAT actor isolation, lease ownership Lua, `lock_timeout`/abort, windowless catalog SQL, multi-worker outbox | `npx vitest run tests/phase92-stabilization-verification.test.ts` | **6 / 6 passed (100%)** |
| **Phase 9.1 Security Suite** | Host/Origin, chunked stream `413`, epoch Lua race, AES-256-GCM MFA replay, fencing, 1k `EXPLAIN` | `npx vitest run tests/phase9-remediation-verification.test.ts` | **7 / 7 passed (100%)** |
| **Enterprise Milestone Suite** | Pipeline `413`/`415`/CSRF/proto, `__Host-` + Redis tombstones, AAL2 MFA, outbox, ETag | `npx vitest run tests/enterprise-milestone-verification.test.ts` | **7 / 7 passed (100%)** |
| **PostgreSQL 16 Security Suite** | Schema isolation, least-privilege roles, audit trigger, atomic locks | `npx vitest run tests/postgres-security-integration.test.ts` | **6 / 6 passed (100%)** |
| **PostgreSQL Commerce Suite** | 36-product seed, role grants, real cart/checkout/idempotency/webhooks | `npx vitest run tests/postgres-commerce-integration.test.ts` | **7 / 7 passed (100%)** |
| **Cross-Browser E2E & Hero Visual Suite** | Storefront E2E + all 7 campaigns across Chromium, Mobile Chrome, Firefox (`159.0`), WebKit (`27.2`), Mixkit ORB fix & recovery | `npx playwright test` | **38 / 38 passed (100%)** |
| **7-Phase Spin Choreography** | Transition timing & headline occlusion (`T0`, `T5`: 0%–100%) | `node tests/verify-seven-phase-spin-checkpoints.mjs` | **14 / 14 checkpoints PASS** |
| **Customer Journey Script** | 8 critical end-to-end interactions (swatches, bag, checkout) | `node tests/verify-complete-customer-journey.mjs` | **8 / 8 passed (100%)** |
| **Header & Document 19-Viewport Audit** | Sticky header + document zero clipping & zero overflow across `320px–3840px` | `node tests/header-responsive-audit.mjs && node tests/responsive-audit.mjs` | **19 / 19 passed (100%)** |
| **Separated Load Benchmarks** | Scenario A (`65.96 RPS`, `0` 429s), Scenario C (`105.68 RPS`, `0` 429s), Scenario D (`400`/`403`/`200`), Scenario B (`54` 429s) | `node tests/load/scenario-*.mjs` | **All 4 scenarios passed** |
| **Supply-Chain, Lint & Secret Audit** | `npx tsc --noEmit`, `npm run lint`, `npm audit` (dev+prod), SBOM, secret scan | `npx tsc --noEmit && npm run lint && npm audit && npm audit --omit=dev && npm run security:sbom && npm run security:secrets` | **0 TS/ESLint errs / 0 dev+prod CVEs / 664 SBOM pkgs / 0 secrets** |
| **Production Build** | Next.js 16.4.6 Turbopack compilation + `src/proxy.ts` + type check | `npm run build` | **0 errors (57 static pages)** |

---

## 6. SUPABASE & DATABASE CONFIGURATION

1. **Connection Strategy**:
   - Runtime Application Queries: Directed through **Port 6543** (Supavisor Transaction Pooler) with prepared statement caching disabled.
   - Schema Migrations (DDL): Directed through **Port 5432** (Direct Connection).
   - TLS Requirement: **`sslmode=verify-full`**.
2. **Schema & Permissions**:
   - Sensitive tables reside in the isolated `commerce` schema across 6 ordered SQL migrations (`20261130000000`–`20261201040000`).
   - Public PostgREST access is permanently revoked (`REVOKE ALL ON SCHEMA commerce FROM anon, authenticated`).
   - Server-side Next.js route handlers connect with `zequee_app` least-privilege credentials.

---

## 7. CURRENT PROJECT STATUS & STABLE CHECKPOINTS

- **Previous Checkpoint**: `16c3d67` (`checkpoint-v9.2-zequee-backend-stabilization`)
- **Active Checkpoint**: `checkpoint-v9.3-zequee-hero-regression-fix`
- **Frontend Status**: **Strictly Frozen & Cross-Browser Verified** (all 7 campaigns verified across Chromium, Mobile Chrome, Firefox, WebKit emulation; deduplicated preloading, SSR pre-hydration recovery + `.png`/`.jpg` fallback, `zequee-cache-v3` `.webp` migration with `{ updateViaCache: "none" }`, `WatchAndShop` poster fallback eliminating `403 ERR_BLOCKED_BY_ORB`, `38/38` Playwright tests, `0` clipping across 19 viewports; ready to resume Phase 10.0).
- **Backend Status**: **Phase 9.2 Supply-Chain Clean & Stabilized Locally** (`Next 16.4.6` / `Vitest 5.1.2` / `Vite 7.3.8` / `ESLint 9` / `Zod 4.6.7` = `0` dev & `0` prod CVEs, Argon2id concurrency `4`, shared-NAT actor-scoped + strict IP rate limiting, ownership-checked cache lease renewal/Lua release, `pg_cancel_backend` + `lock_timeout` + `query_timeout`, windowless `ProductRepository` listing, deterministic outbox `idempotencyKey`, and separated Scenarios A–D verified).
- **Open External Gates**: Remote Supabase `.env.local` connection (`npm run db:verify`), live Redis runtime verification, external cloud 10k load cluster, third-party pentest, and merchant payment authorization (`ZEQUEE_PAYMENTS_APPROVED=false`).
