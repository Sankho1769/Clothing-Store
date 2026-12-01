# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `PRD-ZKQ-2026-V6.1`
### Status: APPROVED & BASELINED • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-11-30

---

## 1. PRODUCT OVERVIEW

### 1.1 Official Product Name
The official commercial system and application name is **Zequee** (previously operating under the development code name *Pink & Lemon*). The customer-facing visual identity, luxury editorial aesthetics, approved color palette (Signature Pink `#F43F91` and Lemon Yellow `#FFE51A`), and photographic assets remain preserved and frozen.

### 1.2 Product Vision
Zequee is an international, single-brand luxury fashion direct-to-consumer (D2C) platform. It unifies editorial fashion runway art direction with commercial shopping usability across desktop, mobile web, Progressive Web Application (PWA), and future native mobile applications (iOS and Android).

### 1.3 Business Objectives
1. **Commercial Fashion Usability**: Deliver an immediate, shopping-first experience with a frictionless path from high-impact editorial storytelling to catalog browsing and localized checkout.
2. **International Scalability**: Support global commerce across multi-currency regions (USD, EUR, GBP, JPY, CAD, AUD) with localized tax compliance (Delivered Duty Paid - DDP) and real-time inventory synchronization.
3. **Enterprise Reliability & Concurrency**: Support a verified baseline of **10,000 concurrent active users** during flash collection launches and seasonal drops without service degradation or overselling.
4. **Omnichannel Roadmap**: Maintain a single headless commerce backend powering the Next.js web storefront, PWA, and upcoming React Native/Expo mobile apps.

### 1.4 Value Proposition
- **Signature 7-Campaign Runway Hero**: Immersive, scroll-driven visual runway presenting 7 complete collection edits across Women, Men, and Kids with 0 blank frames and zero-clipping subject framing.
- **Instant Shopping Bypass**: Two distinct customer paths: Path A allows full cinematic exploration, while Path B provides an instant 50–70px "Skip to Shopping" anchor.
- **Server-Authoritative Commerce**: Zero trust placed in client-side state. Authoritative pricing, atomic inventory reservation, and tamper-resistant audit logs.

### 1.5 Target Customers
- **Affluent Fashion Shoppers**: Demanding high visual fidelity, seamless responsive performance, and effortless checkout.
- **Mobile First Shoppers**: Seeking fast touch interactions, gesture navigation, and offline PWA capability.
- **Global International Clientele**: Requiring localized pricing, transparent landed costs, and localized shipping carrier tracking.

### 1.6 Current Release Scope (Phase 9.1 - Remediated & Locally Verified)
- Frozen responsive Next.js 16.4 App Router web application (19 viewports verified with zero overflow).
- Progressive Web App (PWA) with service worker caching, installable manifest, and offline fallback.
- Supabase PostgreSQL 16 schema with isolated `commerce` schema, least-privilege roles (`zequee_app`, `zequee_migrator`, `zequee_worker`), check constraints, and atomic reservation functions.
- Typed Next.js API routes (`/api/products`, `/api/products/[slug]`, `/api/search`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/session`).
- Verified unit, integration, and E2E suites (42 Vitest, 26 Playwright, 8 customer journeys).

### 1.7 Future Release Scope
- Phase 8–12: Medusa v2 headless commerce engine deployment and Medusa Admin dashboard integration.
- Phase 13–15: Live Stripe Elements checkout sandbox, DHL Express rate quoting, and Redis BullMQ queues.
- Phase 16–17: 10,000 concurrent user load test execution against live infrastructure.
- Phase 18–19: Zequee Native iOS and Android applications built with React Native and Expo.

### 1.8 Product Constraints & Known Limitations
- The public-facing logo and editorial typography are frozen and must not be altered without explicit executive approval.
- PostgREST / Supabase Data API is disabled by default; all database access must route through server-side authenticated boundaries.
- Live payment processing is restricted until business contracts and merchant accounts are formally finalized.

---

## 2. USER PERSONAS

| Persona ID | Role Title | Core Goals & Responsibilities | Key Access Permissions |
| :--- | :--- | :--- | :--- |
| **USR-001** | **Anonymous Visitor** | Discover seasonal collections, browse departments, filter catalog, read product details, add items to bag. | Public read-only access to published products, categories, reviews, and search. |
| **USR-002** | **Registered Customer** | Manage private client profile, saved shipping addresses, order history, and personal wishlist across devices. | Authenticated customer role (`customer`). Ownership restricted to their own data (`customer_id = auth.uid()`). |
| **USR-003** | **Mobile / PWA Shopper** | Seamless mobile touch shopping, fast loading on poor networks, homescreen installation, offline catalog viewing. | Same as USR-001 / USR-002; cached resource access via Service Worker. |
| **USR-004** | **International Customer** | Browse in local currency (EUR, GBP, JPY, etc.), view duty-inclusive pricing, select international shipping. | Localized pricing calculation; regional catalog filtering. |
| **USR-005** | **Customer Support Agent** | Search orders, view delivery tracking, assist with returns/exchanges, view customer profile notes. | Admin portal access (`support_agent` role); read-only customer PII; initiate replacement orders. |
| **USR-006** | **Merchandiser** | Create seasonal collections, configure hero campaigns, manage product pricing, configure promotional rules. | Admin portal access (`merchandiser` role); write access to products, variants, collections, promotions. |
| **USR-007** | **Inventory Manager** | Manage multi-location stock levels, track reserved inventory, initiate restock alerts. | Admin portal access (`inventory_manager` role); write access to `commerce.inventory_level`. |
| **USR-008** | **Fulfillment Operator** | Pick, pack, dispatch orders, generate DHL shipping labels, register dispatch tracking numbers. | Admin portal access (`fulfillment_operator` role); write access to shipments and fulfillment records. |
| **USR-009** | **Super Administrator** | Manage system settings, audit logs, database migrations, security roles, API keys, and staff access. | Full administrative RBAC privileges; MFA required; audit logging mandatory. |

---

## 3. FUNCTIONAL REQUIREMENTS (FR)

### 3.1 Homepage & Cinematic Hero
- **`FR-HERO-001`**: The homepage hero must present a 7-stage scroll-controlled fashion runway representing Women, Men, and Kids.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [DESIGN.md](DESIGN.md#4-cinematic-hero-specification), [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md#ac-hero-001), `TASK-FE-004`.
- **`FR-HERO-002`**: Transitions between consecutive campaigns must execute a 7-phase sequence (Content Exit -> Anticipation -> Center Travel -> Central Outfit Transformation -> Opposite Travel -> Settling -> New Content Reveal).
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [DESIGN.md](DESIGN.md#4-cinematic-hero-specification), `TASK-FE-005`.
- **`FR-HERO-003`**: An instant "Skip to Shopping" bypass banner (50–70px) must anchor directly to `#storefront-content` for shoppers seeking immediate product access.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [USER_FLOWS.md](USER_FLOWS.md#3-skip-to-shopping-bypass), `TASK-FE-006`.
- **`FR-HERO-004`**: Alternating spatial compositions (Left/Right) must ensure complete separation between photography and editorial typography across all viewports.
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [DESIGN.md](DESIGN.md#4-cinematic-hero-specification), `TASK-FE-007`.

### 3.2 Catalog, Department & Product Discovery
- **`FR-CAT-001`**: Support distinct department hubs for Women (`/women`), Men (`/men`), and Kids (`/kids`).
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [USER_FLOWS.md](USER_FLOWS.md#4-department-browsing), `TASK-FE-008`.
- **`FR-CAT-002`**: Dedicated shopping destination (`/shop`) supporting multi-facet filtering (Department, Category, Size, Color, Price range) synchronized with URL search parameters.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#ep-prod-001), `TASK-FE-009`.
- **`FR-CAT-003`**: Dual layout density switcher (4-column grid vs 2-column editorial view) on `/shop`.
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [DESIGN.md](DESIGN.md#3-component-guidelines), `TASK-FE-010`.
- **`FR-CAT-004`**: Command Search modal (`⌘K` / `Ctrl+K`) supporting instant keyword matching and autocomplete suggestions.
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#ep-srch-001), `TASK-FE-011`.
- **`FR-CAT-005`**: Quick View modal allowing color selection, size selection, and direct add-to-bag without leaving the catalog view.
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [USER_FLOWS.md](USER_FLOWS.md#8-product-quick-view), `TASK-FE-012`.
- **`FR-CAT-006`**: Product Details Page (PDP) displaying multi-angle gallery, fabric composition, care guide, size selector, and localized pricing.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#ep-prod-002), `TASK-FE-013`.

### 3.3 Shopping Bag, Wishlist & Customer State
- **`FR-CART-001`**: Slide-over Shopping Bag drawer displaying line items, color/size tags, quantity increment/decrement, and live subtotal calculations.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [DESIGN.md](DESIGN.md#3-component-guidelines), `TASK-FE-014`.
- **`FR-CART-002`**: Wishlist instant toggle with optimistic UI updates and live header badge synchronization.
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [USER_FLOWS.md](USER_FLOWS.md#11-wishlist-management), `TASK-FE-015`.
- **`FR-CART-003`**: Promotional discount code validation supporting percentage and fixed-value vouchers.
  - *Priority*: P2 (Medium) | *Status*: **VERIFIED** | *Traceability*: `tests/cart-store.test.ts`, `TASK-FE-016`.

### 3.4 Customer Authentication & Account
- **`FR-AUTH-001`**: Customer registration validating email syntax and password complexity ($\ge 10$ chars, uppercase, lowercase, numeric).
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#ep-auth-001), `TASK-BE-001`.
- **`FR-AUTH-002`**: Secure login verifying passwords via Node `crypto.scrypt` in constant time (`crypto.timingSafeEqual`) with uniform error responses.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#ep-auth-002), `TASK-BE-002`.
- **`FR-AUTH-003`**: Secure session management using HTTP-only `SameSite=Strict` cookie (`zequee_session`).
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [API_DOCUMENTATION.md](API_DOCUMENTATION.md#ep-auth-004), `TASK-BE-003`.
- **`FR-AUTH-004`**: Customer portal displaying order history, personal profile, and saved delivery addresses.
  - *Priority*: P1 (High) | *Status*: **IMPLEMENTED** | *Traceability*: `src/app/account/page.tsx`, `TASK-FE-017`.

### 3.5 Checkout, Payments & Concurrency
- **`FR-CHK-001`**: Server-authoritative checkout enforcing that line-item pricing is calculated server-side from PostgreSQL records, ignoring any client price parameters.
  - *Priority*: P0 (Critical) | *Status*: **IMPLEMENTED** | *Traceability*: [ARCHITECTURE.md](ARCHITECTURE.md#8-transaction-architecture), `TASK-BE-004`.
- **`FR-CHK-002`**: Atomic inventory reservation (`commerce.reserve_inventory_atomic`) locking stock during checkout with configurable TTL (15 minutes).
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md#3-transactional-functions), `TASK-BE-005`.
- **`FR-CHK-003`**: Storage-layer check constraint (`chk_positive_available`) guaranteeing stock cannot become negative under any concurrent race condition.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md#1-entity-data-dictionary), `TASK-DB-001`.
- **`FR-CHK-004`**: Idempotency enforcement on order submission via `Idempotency-Key` header and database table `commerce.idempotency_record`.
  - *Priority*: P0 (Critical) | *Status*: **VERIFIED** | *Traceability*: [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md#1-entity-data-dictionary), `TASK-BE-006`.
- **`FR-CHK-005`**: Tokenized payment integration using Stripe Elements / Apple Pay (SAQ-A compliance) with zero raw cardholder data touching Zequee servers.
  - *Priority*: P0 (Critical) | *Status*: **PLANNED** | *Traceability*: [ARCHITECTURE.md](ARCHITECTURE.md#8-transaction-architecture), `TASK-BE-007`.

### 3.6 Editorial Content, Video Reels & Engagement
- **`FR-ED-001`**: "Watch & Shop" portrait video carousel (9:16) with play/pause, mute toggle, and anchored shoppable product cards.
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [USER_FLOWS.md](USER_FLOWS.md#30-watch--shop-interaction), `TASK-FE-018`.
- **`FR-ED-002`**: Dual-row opposing continuous image marquees with accessible pause controls (`aria-label="Pause marquee"`).
  - *Priority*: P1 (High) | *Status*: **VERIFIED** | *Traceability*: [DESIGN.md](DESIGN.md#3-component-guidelines), `TASK-FE-019`.
- **`FR-ED-003`**: Newsletter subscription with client/server email validation, consent checkbox, and confirmation feedback.
  - *Priority*: P2 (Medium) | *Status*: **VERIFIED** | *Traceability*: `tests/e2e/storefront.spec.ts`, `TASK-FE-020`.
- **`FR-ED-004`**: Fabric Craftsmanship storytelling section (*A Closer Look*) with interactive texture zoom and textile specifications.
  - *Priority*: P2 (Medium) | *Status*: **VERIFIED** | *Traceability*: `src/components/home/CraftsmanshipStory.tsx`, `TASK-FE-021`.

---

## 4. NON-FUNCTIONAL REQUIREMENTS (NFR)

### 4.1 Security (`NFR-SEC`)
- **`NFR-SEC-001`**: Strict adherence to **OWASP ASVS Level 2** baseline across authentication, session management, access control, and cryptographic storage.
- **`NFR-SEC-002`**: Database traffic must enforce certificate-verified TLS (`sslmode=verify-full`).
- **`NFR-SEC-003`**: Supabase Data API / PostgREST must be disabled for public roles (`REVOKE ALL ON SCHEMA commerce FROM anon, authenticated`).
- **`NFR-SEC-004`**: Least-privilege database roles: `zequee_app` (DML only), `zequee_migrator` (DDL only), and `zequee_worker` (background tasks).
- **`NFR-SEC-005`**: Immutable audit logs (`commerce.audit_log`) guarded by database triggers rejecting `UPDATE` and `DELETE`.
- **`NFR-SEC-006`**: Passwords hashed with OWASP Argon2id ($m=19456\text{ KiB}, t=2, p=1$) with 16-byte random salt, bounded concurrency, transparent legacy scrypt rehash-on-login, and constant-time comparison (`crypto.timingSafeEqual`).

### 4.2 Performance & Scalability (`NFR-PERF`)
- **`NFR-PERF-001`**: Core Web Vitals targets: LCP $\le 2.5\text{s}$, INP $\le 200\text{ms}$, CLS $\le 0.1$.
- **`NFR-PERF-002`**: Target capacity of **10,000 concurrent active users** (70% browsing, 15% search, 10% cart, 5% checkout).
- **`NFR-PERF-003`**: API latency targets under peak load: Browsing p95 $\le 300\text{ms}$, Cart p95 $\le 500\text{ms}$, Internal Checkout p95 $\le 1000\text{ms}$.
- **`NFR-PERF-004`**: Maximum 50 backend database connections to PostgreSQL via Supavisor pooler, supporting up to 2,000 pooled client connections.

### 4.3 Accessibility (`NFR-A11Y`)
- **`NFR-A11Y-001`**: Compliance with **WCAG 2.2 Level AA** across all interactive controls, color contrast ratios ($\ge 4.5:1$ for normal text), and keyboard navigation.
- **`NFR-A11Y-002`**: Support for `prefers-reduced-motion` media query, disabling continuous parallax and auto-scrolling marquees.

### 4.4 Reliability & Maintainability (`NFR-REL`)
- **`NFR-REL-001`**: 99.9% monthly service availability target (excluding scheduled maintenance).
- **`NFR-REL-002`**: Automated regression test suite enforcing 100% pass rates across Vitest unit tests, Playwright E2E tests, and customer journeys before any production release.
- **`NFR-REL-003`**: Zero TypeScript errors (`tsc --noEmit`) and strict linter adherence.

---

## 5. BUSINESS RULES

| Rule ID | Domain | Business Rule Statement | Enforcement Layer |
| :--- | :--- | :--- | :--- |
| **`BR-001`** | Pricing | Customer line item prices are calculated strictly from server-side database records. Client-submitted prices are discarded. | Backend API / Medusa Engine |
| **`BR-002`** | Inventory | Adding to cart does not guarantee stock. Inventory is reserved only upon initiating the checkout payment flow for exactly 15 minutes. | PostgreSQL atomic function |
| **`BR-003`** | Stock Overwrite | Available stock can never be reduced below zero (`available_quantity >= 0`). Requests exceeding available stock are rejected. | Database Check Constraint |
| **`BR-004`** | Refunds | Refund requests must be associated with a delivered order and approved by an authorized administrator within 30 days of dispatch. | Order state machine / Medusa |
| **`BR-005`** | Review Moderation | Product reviews are in `pending_moderation` status by default and visible to the public only after explicit staff approval. | PostgreSQL RLS / Review API |
| **`BR-006`** | Promotion Codes | Only one promotional discount code can be active per cart session. Promos cannot be combined with clearance pricing unless flagged. | Cart Store / Backend API |

---

## 6. SUCCESS CRITERIA & MEASUREMENT MATRIX

| Objective | Target Metric | Current Verified Measurement | Status |
| :--- | :--- | :--- | :---: |
| **Unit & Integration Testing** | $\ge 40$ automated tests | **42 / 42 passed (100%)** | **VERIFIED** |
| **End-to-End User Journeys** | 100% core journeys pass | **26 / 26 Playwright passed (100%)** | **VERIFIED** |
| **Critical Customer Journeys** | 8 core customer flows | **8 / 8 verified passed (100%)** | **VERIFIED** |
| **Responsive Coverage** | 19 Viewports (320px–3840px) | **19 of 19 Zero Overflow (100%)** | **VERIFIED** |
| **Database Concurrency Safety** | Zero overselling under race | **Embedded Postgres 16 atomic locks verified (6/6)** | **VERIFIED** |
| **Next.js Production Build** | Zero TypeScript / build errors | **63 SSG pages + 7 dynamic API routes compiled cleanly** | **VERIFIED** |
| **10k Concurrency Readiness** | 10,000 active concurrent users | Workload modeled in k6 (`tests/load/k6-10k-user-workload.js`) | **STAGED / PROVISIONAL** |
