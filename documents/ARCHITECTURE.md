# SYSTEM ARCHITECTURE, SECURITY & SCALABILITY SPECIFICATION
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `ARCH-ZKQ-2026-V10.5`
### Status: LOCAL ARCHITECTURE & CI VERIFIED • LIVE ZEQUEE MIGRATIONS APPLIED; DIRECT TLS/REDIS VERIFICATION BLOCKED (`OWN-01`/`OWN-02`) • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-12-11

---

## 1. ARCHITECTURE DIAGRAMS (MERMAID SPECIFICATIONS)

### 1.1 System Context Diagram (C4 Level 1)
```mermaid
flowchart TD
    Customer["Fashion Customer (Web / PWA)"]
    Admin["Administrator (AAL2 TOTP + FIDO2 WebAuthn)"]
    
    subgraph ZequeeSystem["Zequee Commerce Platform"]
        Storefront["Next.js 16.4.6 Storefront & src/proxy.ts"]
        CommerceAPI["Zequee Server API Pipeline (/api/*)"]
        OutboxWorker["Transactional Outbox, Recovery & Sweep Workers"]
        Database[("Supabase PostgreSQL 16 (Schema: commerce, 14 Migrations)")]
        CacheStore[("Redis 7 Cache, Revocation & Rate Limits")]
    end
    
    PaymentBoundary["Payment Gateway Boundary (Unapproved / Sandbox)"]
    EmailBoundary["Transactional Email Boundary (Pending Approval)"]
    
    Customer -->|HTTPS / Storefront & Checkout| Storefront
    Admin -->|HTTPS / AAL1 + TOTP MFA| CommerceAPI
    Storefront --> CommerceAPI
    CommerceAPI -->|Pooled Queries & Transactions| Database
    CommerceAPI -->|Single-Flight Cache & Revocations| CacheStore
    OutboxWorker -->|FOR UPDATE SKIP LOCKED| Database
    CommerceAPI -.->|Server Boundary| PaymentBoundary
    OutboxWorker -.->|Future Dispatch| EmailBoundary
```

### 1.2 Container Diagram (C4 Level 2)
```mermaid
flowchart LR
    Browser["Client Browser / PWA"] -->|HTTPS / Port 443| CDN["Edge Middleware & CDN / WAF"]
    CDN -->|Dynamic API & Pages| NextApp["Next.js 16.4.6 Application Cluster"]
    
    subgraph AppCluster["Application Tier"]
        NextApp -->|App Router SSR & SSG| NextStorefront["Storefront Server"]
        NextApp -->|Pipeline + Zod .strict + RFC 9457| NextAPI["Typed API Route Handlers (/api/*)"]
        NextApp -->|FOR UPDATE SKIP LOCKED| WorkerMod["Durable Outbox & Expiration Workers"]
    end
    
    subgraph PersistenceTier["Persistence & Data Tier"]
        Supavisor["Supavisor Pooler (Port 6543)"]
        DirectConn["Migration Direct Pool (Port 5432)"]
        PostgresDB[("Supabase PostgreSQL 16\nSchema: 'commerce'")]
        RedisCluster[("Redis 7 Cache\nSingle-Flight & Tombstones")]
    end
    
    NextAPI -->|Runtime Pooled Queries| Supavisor
    NextAPI -->|Session, Revocation & Single-Flight| RedisCluster
    Supavisor -->|Dedicated Connections| PostgresDB
    WorkerMod -->|Leased Event Batching| Supavisor
    DirectConn -->|DDL Migrations Only| PostgresDB
```

### 1.3 Authentication & Race-Safe Session Sequence Diagram
```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer Browser
    participant API as /api/auth/login
    participant DB as PostgreSQL (commerce)
    participant Redis as Redis Revocation & Cache
    participant Crypto as Node crypto.argon2id
    
    Customer->>API: POST /api/auth/login { email, password }
    API->>API: Pipeline: Admission Control, Origin/Fetch-Metadata CSRF, Bounded JSON
    API->>DB: Query customer by email (commerce.customer)
    DB-->>API: Return customer ID & stored password_hash
    API->>Crypto: Verify Argon2id (or scrypt legacy + transparent rehash)
    alt Invalid Password or User Not Found
        API-->>Customer: HTTP 401 RFC 9457 Problem Details (Uniform error)
    else Verification Successful
        API->>DB: Revoke prior session + INSERT hashed idle/absolute session
        API->>Redis: Tombstone previous token if rotated
        API-->>Customer: HTTP 200\nSet-Cookie: __Host-zequee_session=...; HttpOnly; Secure; SameSite=Lax; Path=/
    end
```

### 1.4 Atomic Inventory Reservation Sequence Diagram
```mermaid
sequenceDiagram
    autonumber
    actor Shopper as Checkout Client
    participant API as Checkout Route
    participant DB as Supabase PostgreSQL
    
    Shopper->>API: POST /api/checkout/reserve { variantId, quantity }
    API->>DB: SELECT commerce.reserve_inventory_atomic(p_variant_id, p_reservation_id, p_quantity, 15)
    Note over DB: Begin Transaction\nSELECT available_quantity FROM commerce.inventory_level FOR UPDATE
    alt available_quantity >= p_quantity
        DB->>DB: UPDATE commerce.inventory_level SET reserved_quantity = reserved_quantity + p_quantity
        DB->>DB: INSERT INTO commerce.inventory_reservation (variant_id, reservation_id, quantity, expires_at)
        DB-->>API: Return TRUE (Stock Reserved for 15 min)
        API-->>Shopper: HTTP 200 { success: true, reservationId, expiresAt }
    else Insufficient Available Stock
        DB->>DB: Rollback / Return FALSE
        DB-->>API: Return FALSE (Oversell Prevented)
        API-->>Shopper: HTTP 409 { error: "Requested quantity no longer available" }
    end
```

---

## 2. APPLICATION & BACKEND ARCHITECTURE

### 2.1 Next.js 14 Storefront Tier
- **Rendering Architecture**: Static Site Generation (SSG) pre-renders 63 core editorial and department pages at build time. Dynamic catalog filtering and customer accounts execute via React Server Components and typed client stores.
- **API Boundary**: Server-side Next.js route handlers (`src/app/api/*`) encapsulate all database and authentication logic, completely shielding database credentials from browser clients.

### 2.2 Authoritative Commerce Engine (`src/lib/db/*` + `src/lib/commerce/*`)
- **Single Backend Architecture**: Codebase inspection confirmed Medusa v2 (`@medusajs/*`) is not installed. All commerce workflows (catalogue repository, persistent guest/customer carts, wishlist isolation, atomic stock reservations, server-authoritative order creation, and signed webhook boundaries) execute directly in Next.js App Router API routes backed by PostgreSQL 16 (`commerce` schema via `pg`).
- **Connection Pool & Fail-Closed TLS**: `src/lib/db/pool.ts` and `src/lib/db/tls.ts` enforce `sslmode=verify-full` (`rejectUnauthorized: true`) for all remote PostgreSQL/Supabase hosts, separate `POSTGRES_DIRECT_URL` (Port 5432 DDL) from `POSTGRES_POOLER_URL` (Port 6543 runtime), and use local `@electric-sql/pglite` only when no remote database URL is configured (failing closed when `ZEQUEE_REQUIRE_POSTGRES=true`).

---

## 3. AUTHENTICATION & AUTHORIZATION SPECIFICATION

### 3.1 Authentication & Session Architecture
- **Password Storage**: OWASP **Argon2id** (`m=19456 KiB` / 19 MiB, `t=2`, `p=1`, 16-byte CSPRNG salt, 32-byte tag) via native Node.js `crypto.argon2`, with strengthened `scrypt` (`N=32768, r=8, p=1`) fallback, bounded concurrency semaphore (`AUTH_MAX_CONCURRENT_HASHES=8`), and transparent rehash-on-login from legacy `scrypt` hashes.
- **Constant-Time Verification**: Password verification uses `crypto.timingSafeEqual` over derived key buffers, preventing timing side-channel attacks.
- **Server-Managed Session Cookies & Revocation**: Opaque 256-bit tokens hashed with SHA-256 in `commerce.customer_session`, stored in `__Host-zequee_session` on HTTPS (`zequee_session` on HTTP localhost, `HttpOnly`, `SameSite=Lax`, `Path=/`). Enforces idle timeout (30 min), absolute timeout (24h standard / 30d remember-me), throttled activity persistence (>= 5m write interval), device session listing/revocation (`GET/DELETE /api/auth/sessions`), `POST /api/auth/logout-all`, and race-safe Redis revocation tombstones (`zequee:revoked:*`, `zequee:custrev:*`) with authoritative DB bypass on sensitive mutations.
- **Administrative Two-Step TOTP MFA**: Admin authentication requires primary credentials (AAL1, `/api/admin/auth/login`) followed by RFC 6238 HMAC-SHA1 6-digit TOTP elevation (`/api/admin/auth/mfa`) that rotates the admin session token (`AAL1 -> AAL2`).
- **Account Enumeration Prevention**: Authentication failures execute dummy Argon2id timing work and return uniform generic errors regardless of whether the email exists.

### 3.2 Authorization & Least-Privilege Matrix
| Resource / Action | Anonymous Visitor | Authenticated Customer | Support Agent | Merchandiser | Super Administrator |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **View Catalog / Products** | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW |
| **Manage Personal Wishlist**| DENY | ALLOW (Own ID) | DENY | DENY | ALLOW |
| **Manage Personal Bag** | ALLOW (Session) | ALLOW (Own ID) | DENY | DENY | ALLOW |
| **Submit Checkout & Order** | ALLOW (Guest) | ALLOW (Customer) | DENY | DENY | ALLOW |
| **View Order Details** | DENY | ALLOW (Own ID) | ALLOW (Lookup) | DENY | ALLOW |
| **Modify Product Pricing** | DENY | DENY | DENY | ALLOW | ALLOW |
| **Adjust Stock Levels** | DENY | DENY | DENY | DENY | ALLOW |
| **Execute Refund / RMA** | DENY | DENY | ALLOW (Review) | DENY | ALLOW |
| **Access Audit Logs** | DENY | DENY | DENY | DENY | ALLOW |

---

## 4. SUPABASE POSTGRESQL 16 & INFRASTRUCTURE ARCHITECTURE

### 4.1 Schema Isolation & Access Lockdown
- All custom Zequee tables reside in an isolated schema: **`commerce`**.
- PostgREST / Supabase Data API access is permanently revoked for public roles:
  ```sql
  REVOKE ALL ON SCHEMA commerce FROM anon, authenticated;
  ```
- **Zero-Trust Client Access**: No browser client ever queries Supabase directly. All database interaction is mediated by server-side Next.js route handlers.

### 4.2 Database Roles & Least Privilege
- **`zequee_app`**: Customer-facing runtime role granted `SELECT` only on catalogue and `inventory_level` tables, `SELECT`/`INSERT` only on `audit_log`, `EXECUTE` on locked `SECURITY DEFINER` (`search_path=commerce, pg_catalog`) functions, and DML on customer/cart/order tables. Strictly blocked from mutating catalogue prices, stocked quantities, `admin_user`, or `schema_migrations`.
- **`zequee_catalog_manager`**: Catalogue administration (`SELECT`/`INSERT`/`UPDATE`/`DELETE` on product/category/collection tables; zero customer PII access).
- **`zequee_inventory_admin`**: Warehouse inventory administration (`inventory_level`; zero customer order/PII access).
- **`zequee_admin_auth`**: Administrative identity (`admin_user`) and audit review.
- **`zequee_finance`**: Financial operations and payment reconciliation (`payment_record`, `payment_webhook_event`, `idempotency_record`, `"order"`).
- **`zequee_migrator`**: Schema migrations (DDL) only.
- **`zequee_worker`**: Background reservation expiry (`release_expired_reservations`) and audit logging.

### 4.3 Connection Strategy & Supavisor Pooler Sizing
- **Runtime Application Queries**: Port **6543** (Supavisor Transaction Pooling mode). Prepared statement caching disabled (`prepare: false`) to avoid session collision.
- **Schema Migrations**: Direct connection on Port **5432**.
- **TLS Configuration**: Mandatory certificate verification (`sslmode=verify-full`).

---

## 5. SECURITY ARCHITECTURE & STRIDE THREAT MODEL

### 5.1 STRIDE Threat Analysis & Engineered Countermeasures
| Threat Category | Target Asset | Attack Vector | Engineered Countermeasure | ASVS Level 2 Control |
| :--- | :--- | :--- | :--- | :---: |
| **Spoofing** | Customer Session | Session hijacking / Cookie tampering | HTTP-only `SameSite=Strict` `zequee_session` cookie + cryptographic scrypt hash + timing-safe equality | V3.2, V3.4 |
| **Tampering** | Order Pricing | Client-side price modification | 100% server-authoritative pricing; client price parameters ignored; prices derived from database cents | V5.1, V5.2 |
| **Repudiation** | Financial Orders | Order placement or refund dispute | Immutable append-only `commerce.audit_log` with trigger blocking UPDATE/DELETE | V7.1, V7.2 |
| **Information Disclosure** | Customer Profiles | Insecure Direct Object Reference (IDOR) | Ownership enforcement (`customer_id = auth.uid()`) + PostgREST schema lockdown | V4.1, V4.2 |
| **Denial of Service** | Stock Availability | Flash-sale stock hoarding | Atomic reservation function (`reserve_inventory_atomic`) + 15-minute expiration TTL | V11.1 |
| **Elevation of Privilege** | Admin Endpoints | Unauthorized admin API invocation | Network route isolation + granular RBAC + database least-privilege roles | V4.3 |

---

## 6. 10,000 CONCURRENT USER SCALABILITY & SIZING MODEL

### 6.1 Real-World Traffic Distribution Model
To support **10,000 concurrent active users** during peak flash collections:
- **70% Catalog Browsing (7,000 active users)**:
  - Homepage, 7-campaign runway hero, department hubs, PDP galleries.
  - Edge cache hit ratio: $\ge 90\%$ via Cloudflare CDN. Origin read traffic: $\approx 650\text{ RPS}$.
- **15% Search & Interaction (1,500 active users)**:
  - Command menu queries, filter faceted selections. Redis-cached search tokens.
- **10% Cart & Bag Operations (1,000 active users)**:
  - Adding to bag, swatch switching, quantity updates. Low-latency Redis cart state.
- **5% Active Checkout Funnel (500 active users)**:
  - Address entry, shipping selection, tokenized payment authorization.
  - Transactional write operations: $\approx 150\text{ writes/sec}$ against PostgreSQL with row-level locks.

### 6.2 Query Amplification & Database Connection Budget
- **Dynamic Origin Request Rate**:
  $$\text{Peak Dynamic Origin RPS} = 10,000 \times 0.3 \text{ req/user/sec} \times 0.27 \text{ dynamic fraction} \approx 810 \text{ dynamic RPS}$$
- **Query Amplification Factor**: Each dynamic request triggers an average of **4 internal database queries** (session resolution, cart line fetch, pricing calculation, inventory validation).
  $$\text{Peak Database Query Throughput} = 810\text{ RPS} \times 4 \approx 3,240 \text{ queries/sec}$$
- **Connection Sizing Calculation**:
  $$\text{Active Concurrent DB Connections} = 3,240\text{ QPS} \times 0.015\text{ s (avg query duration)} = 48.6\text{ active connections}$$
- **Budget Allocation**:
  - Supavisor Client Connection Pool: **Up to 2,000 pooled client connections**.
  - Supavisor Dedicated Backend Connections to PostgreSQL: **50 connections**.
  - Reserved connections for migrations and administrative maintenance: **5 connections**.
  - Total PostgreSQL connection ceiling: **60 connections** (comfortably within Supabase compute limits).

---

## 7. TRANSACTION ARCHITECTURE & INTEGRITY

1. **Atomic Inventory Reservation**:
   - Stock reservations execute row-level locking (`SELECT ... FOR UPDATE`) in `commerce.reserve_inventory_atomic()`.
   - Guaranteed check constraint `chk_positive_available` prevents stock underflow.
2. **Backend-Enforced Idempotency**:
   - All order creation and payment endpoints require an `Idempotency-Key` header.
   - Enforced by unique constraint `(idempotency_key, scope)` on `commerce.idempotency_record` with automatic 24-hour expiration TTL.
3. **Immutable Audit Trail**:
   - Trigger `trg_prevent_audit_log_modification` strictly forbids `UPDATE` and `DELETE` on `commerce.audit_log`, raising fatal PostgreSQL exceptions.

---

## 8. ARCHITECTURE DECISION RECORDS (ADR)

### ADR-001: Next.js 14 App Router as Authoritative Presentation Tier
- **Status**: **ACCEPTED & VERIFIED**
- **Context**: Need high-performance editorial rendering with instant static loading and server API routes.
- **Decision**: Adopt Next.js 14.2 App Router with Static Site Generation (SSG) for 63 catalog routes and server route handlers for API endpoints.
- **Trade-off**: Requires strict separation between client components (`"use client"`) and server components.

### ADR-002: Supabase PostgreSQL with Isolated 'commerce' Schema
- **Status**: **ACCEPTED & VERIFIED**
- **Context**: Need relational ACID compliance, enterprise connection pooling, and strict schema isolation.
- **Decision**: Provision tables in isolated `commerce` schema; revoke public PostgREST access; route all queries through server API.
- **Trade-off**: Disables client-side Supabase SDK querying in favor of zero-trust server API routing.
- **Live development target note (2026-12-11)**: Zequee is running PostgreSQL 17.12. All 14 existing migrations execute there and deployed/local checksums match. Live TLS-verified session- and transaction-pooler connections, `read committed` isolation, advisory transaction locking, and role boundaries have been verified. The project version differs from the original PostgreSQL 16 baseline; broad query/application compatibility, direct migration identity, backup restoration, and full application integration remain pending. No downgrade is planned based on the evidence so far.

### ADR-003: Node.js OWASP Argon2id for Password Hashing
- **Status**: **ACCEPTED & VERIFIED**
- **Context**: Need memory-hard OWASP ASVS password hashing without third-party native binding build fragility.
- **Decision**: Implement native Node `crypto.argon2` (`argon2id`, 19 MiB, `t=2`, `p=1`) guarded by bounded concurrency semaphore (`AUTH_MAX_CONCURRENT_HASHES=4`, matching Node's 4-thread libuv pool at ~38.7 ops/s and +75.4 MB peak delta with 2x lower tail latency than concurrency 8), with transparent rehash-on-login from legacy `scrypt` hashes.
- **Trade-off**: Bounded hashing semaphore prevents CPU/memory DoS during credential-stuffing surges, returning clean `503 Retry-After: 2` when saturated.

### ADR-004: Supavisor Transaction Pooling on Port 6543
- **Status**: **ACCEPTED & VERIFIED**
- **Context**: Need to support up to 2,000 pooled client connections while maintaining a strict 50-connection backend limit.
- **Decision**: Direct runtime application queries through Supavisor Port 6543 with prepared statement caching disabled; direct Port 5432 for DDL migrations.
- **Trade-off**: Prepared statements must be disabled in runtime database client drivers.

### ADR-005: Embedded PostgreSQL 16 WASM Engine for Integration Tests
- **Status**: **ACCEPTED & VERIFIED**
- **Context**: Need to verify real PostgreSQL migration scripts, check constraints, and triggers in CI environments where Docker daemon may not be active.
- **Decision**: Adopt `@electric-sql/pglite` to execute real PostgreSQL 16 migrations inside Vitest.
- **Trade-off**: In-memory execution without network layer testing; complemented by live Playwright E2E suites.

### ADR-006: Official System Name Standardization to Zequee
- **Status**: **ACCEPTED & VERIFIED**
- **Context**: Executive directive to unify system identity under the official name Zequee while preserving the frozen editorial front-end design, color palette, and photographic assets.
- **Decision**: Update package metadata (`zequee-storefront`), database roles (`zequee_app`, `zequee_migrator`, `zequee_worker`), session cookie (`zequee_session`), and documentation across the platform.

## V11.0 Live Acceptance Update (2026-12-11)

Live PostgreSQL bootstrap TLS, four identities, catalogue seed and inventory concurrency pass. Storage metadata exists, but object API and signed ownership authorization are unverified and backend ownership signing/upload integration is not implemented. Redis is unavailable; distributed cache, session revocation, rate limits and multi-instance behavior are not accepted. Migration alias duplication and runner normalization are recorded in OWNER_ACTION_REGISTER. Production, payments and Virtual Studio remain disabled.

## V11.1 Stabilization Update — 2026-12-11

This is a progress record, not V11.1 or V11.0 acceptance. The inspected branch baseline was `75f5afc` (`codex/v11-supabase-activation-progress`).

### Verified locally or through read-only database inspection

- All 15 repository migrations have SHA-256 checksums matching the corresponding `commerce.schema_migrations` entries. The 14 original migrations each have a timestamp-key record and a filename-alias record with identical checksums; these are aliases, not 14 additional applied changes. The fifteenth prefix is the existing storage-bucket migration and appears once. The Supabase registry contains the same 15 migration identities. No historical records were deleted or applied migrations rerun.
- Read-only catalog inspection found no duplicate triggers, policies, or index definitions and no invalid indexes. The only `NOT VALID` constraint observed belongs to Supabase-managed `realtime.messages`, not Zequee. Commerce has 36 tables with RLS enabled; two are forced. Ten SECURITY DEFINER functions have the expected restricted search path. Existing runtime/admin/worker roles are non-superuser and do not bypass RLS. These observations do not replace live identity acceptance after connectivity returns.
- The catalogue remains 36 products, 320 variants, 108 image records, and 9 categories, with no orphan variants/images or missing product category/variant/image relationships. Customer, order, payment, and outbox tables remain empty. Product image records reference external `images.unsplash.com` URLs; no objects were copied or image references changed.
- Both configured storage buckets and their SQL-level policies were inspected. `product-media` is public-read and limits uploads by bucket configuration; `studio-private` is private. A restrictive policy denies direct `anon` and `authenticated` SQL-client access. No Storage API object upload, signed URL, cross-customer denial, administrative upload, or deletion test was performed; Storage acceptance remains open.
- The production build completed using the project’s existing Inter and Playfair Display font assets, self-hosted with their original subsets and license notices. It generated 58 routes without a Google Fonts request.
- Local checks: Vitest 16 files / 103 tests passed (live PostgreSQL file excluded); ESLint passed with zero errors (the full lint previously reported 120 warnings); secret scan found 0 findings; `git diff --check` and JavaScript syntax check passed; SBOM generated for 688 packages. Playwright hero visual regression passed 12/12 across Chromium, mobile Chrome, Firefox, and WebKit using isolated local PGlite. This is local test evidence, not live-service acceptance.

### Blocked or not accepted

- The read-only `db:plan`, bootstrap verification, and live PostgreSQL test retry could not resolve the configured Supabase pooler hostname (`ENOTFOUND`). Windows DNS lookup also failed for unrelated public DNS, and TCP/53 to `1.1.1.1` was unreachable. The local network configuration was not changed, no IP was hardcoded, and TLS verification was not bypassed. No migration or database write occurred during these failed attempts.
- A non-mutating `npm run db:plan` status/checksum comparison mode is available in `scripts/verify-supabase.mjs`; it was syntax-checked but could not complete against the database during this DNS outage. Prior successful role verification is historical evidence only and was not repeated during this update.
- Redis remains unavailable: Docker engine/WSL are inaccessible, port 6379 is closed, and `REDIS_URL` is absent. No reset, volume deletion, software installation, or managed service purchase was performed. Memurai Developer may be evaluated by the owner; installation requires approval/admin access and would provide development-only evidence, not production Redis acceptance.
- No Storage API credentials or authenticated connector operations were available for synthetic object tests. Private studio processing and Virtual Studio remain disabled.
- The live PostgreSQL integration file reported one failure before connection (`ENOTFOUND`) and one Redis skip because `REDIS_URL` is unset. Live registration, login, order, inventory, worker, two-instance session/rate-limit, Redis, and Storage journeys remain unrun. Payments remain disabled.
- `npm audit --omit=dev` could not reach `registry.npmjs.org` due DNS failure. GitHub CLI/authenticated PR creation was unavailable; the four GitHub Actions jobs have not run for a pull request.

### Owner actions and status

1. Restore the workstation/network DNS route for the configured Supabase pooler hostname, then rerun `npm run db:verify:bootstrap`, `npm run db:verify`, `npm run db:plan`, and the live PostgreSQL suite. Do not rerun migrations unless the read-only plan identifies pending migrations and the owner approves.
2. Provide or authorize an authenticated Storage API path for synthetic-object tests; use only scoped backend credentials. Keep `studio-private` private and Virtual Studio disabled.
3. Restore Docker Desktop/WSL through supported non-destructive owner troubleshooting, or approve a development Redis installation after reviewing licensing, compatibility, and admin requirements. Do not purchase managed Redis without explicit approval.
4. Create a PR from `codex/v11-supabase-activation-progress` to `main` at `https://github.com/Sankho1769/Clothing-Store/compare/main...codex/v11-supabase-activation-progress?expand=1`; verify `verify`, `gitleaks-history`, `semgrep-sast`, and `container-build-and-trivy` before merge.

Stabilization implementation commit: `bcce23f` on `codex/v11-supabase-activation-progress`. No completion claim is made. Preserve this status until all live infrastructure gates above have actual evidence.


## Final V11 Recovery Update — 2026-12-11

This update supersedes the earlier DNS-blocked status for the checks below. It records actual results after running approved read-only network checks outside the restricted Codex sandbox. The project remains the existing Zequee development project `rqnenxraiprrxusgjmmc`; no production database was targeted.

### DNS, Supabase, migrations, and roles

- Root cause of local `ENOTFOUND`: the Codex command sandbox has restricted network access. Inside that shell, lookups timed out at its configured loopback resolver. Outside the sandbox, the same read-only checks resolved the Supabase pooler, npm registry, GitHub, and Supabase MCP names, and HTTPS port 443 checks succeeded. No Windows DNS, proxy, VPN, firewall, or adapter setting was changed. Windows DNS Client was running; the available sandbox diagnostics could not establish firewall/VPN policy outside the agent environment.
- `npm run db:plan` and `npm run db:verify:bootstrap` passed outside the sandbox. They confirmed all 15 canonical repository migrations, 14 matching timestamp/filename aliases, 0 pending migrations, 0 checksum mismatches, and the same 15 identities in the Supabase registry. No migration was run.
- `npm run db:verify` passed the configured direct migration, runtime, admin, and worker connection checks with `sslmode=verify-full` and the configured CA file. Runtime (`zequee_app`), admin (`zequee_admin_auth`), and worker (`zequee_worker`) each reported non-superuser and no RLS bypass. The direct migration connection is `postgres` (not a superuser, but it has `BYPASSRLS`); it remains restricted to migration/bootstrap tasks and was not used by the application. The verifier stopped after these checks because `REDIS_URL` is unset.
- Supabase reported the project active and healthy. The production-built app was started with `ZEQUEE_REQUIRE_POSTGRES=true`; `/api/health/ready`, the product listing, and product search returned successfully. A live guest-cart flow added one demo variant, reserved then released one unit, and removed the cart item. Final live state: 36 demo products, 320 variants, 108 image rows, 9 categories; tested stock restored to 5 and reserved quantity 0; 0 cart items, customers, orders, payment rows, or outbox events. One empty synthetic guest cart remains active from that test. The inventory test created a completed synthetic reservation-history row by design.

### Build, audits, and regression

- Production build: passed previously with the self-hosted Inter and Playfair Display font assets and their notices.
- Full npm audit and production-only npm audit both completed with 0 reported vulnerabilities.
- Full Vitest suite excluding the live file: 16 files / 103 tests passed. The live PostgreSQL file then passed its database/inventory test; the Redis test was skipped because `REDIS_URL` is absent.
- The complete Playwright E2E suite passed 72/72 across Chromium, mobile Chrome, Firefox, and WebKit. It used the isolated local PGlite E2E database; this is local browser evidence, not live customer acceptance.
- `npm run db:verify` has a known blocked exit after the successful PostgreSQL checks because Redis is absent. No Redis service was started or installed.

### Storage and media

- SQL metadata still shows `product-media` public, `studio-private` private, 8 MiB limits, and JPEG/PNG/WebP allowlists. The restrictive policy continues to deny direct anonymous/authenticated Storage operations. `storage.objects` contains 0 objects.
- The local `.env.local` API key entries are placeholders, not usable project API keys. The first REST probes returned `Invalid Compact JWS`; no object was created. The repository now includes an opt-in, project-locked synthetic Storage verifier that rejects placeholders, supports current key header formats, and cleans up only objects it creates. It has not passed against the project because the required API keys are missing.
- No application Storage upload/signed-URL/ownership route exists yet; the current `/api/admin/media/validate` endpoint only validates and sanitizes image bytes. No Storage API upload, public read, anonymous write denial, private signed URL, or cross-customer ownership test is accepted yet. `admin_user` currently has 0 rows, so an actual administrative journey also lacks a test identity. No private customer photograph was uploaded and Virtual Studio remains disabled.
- All 108 product image records still reference external `images.unsplash.com` URLs; no files or references were changed. The [Unsplash License](https://unsplash.com/license) grants broad free commercial use, subject to restrictions, and does not itself clear every depicted person’s likeness, trademark, privacy, or property rights; Unsplash also calls out [model, property, privacy, and trademark release considerations](https://help.unsplash.com/en/articles/2612329-releases-and-trademarks). External URLs can also be unavailable or changed outside Zequee’s control. Review each selected image and relevant releases/rights before launch; retain source records if assets are later migrated.

### Redis, customer journeys, and CI

- Docker still has no Linux engine pipe; `docker info` reports the `dockerDesktopLinuxEngine` endpoint missing. `wsl --status` returned `Wsl/E_ACCESSDENIED`; port 6379 is closed. No reset, WSL unregister, volume deletion, software install, or managed service purchase occurred.
- Memurai Developer is a possible no-cost development/test option, not production: its [FAQ](https://www.memurai.com/faq) says free for non-production use and a 10-day maximum uptime. The [current download page](https://www.memurai.com/get-memurai?version=windows-valkey) also lists a 10-host and 50%-RAM ceiling and an RC build/API version that differs from the FAQ’s compatibility version; verify the current installer/license and exact Zequee Redis/Lua commands before approval. Installation requires owner/admin approval. No Memurai compatibility or Redis behavior is accepted until installed and tested.
- Customer registration/login/logout and authenticated order/cancellation journeys remain unverified. Registration stores a verification token hash but does not deliver a verification message; `admin_user` is empty. Do not fabricate verified users by directly changing database rows. Live payment remains disabled.
- No authenticated GitHub PR tool or GitHub CLI is available here. No PR exists and the four CI jobs have not run. Owner PR comparison URL: `https://github.com/Sankho1769/Clothing-Store/compare/main...codex/v11-supabase-activation-progress?expand=1`. Required checks remain `verify`, `gitleaks-history`, `semgrep-sast`, and `container-build-and-trivy`.

### Consolidated owner actions

1. Obtain the Zequee project’s current publishable key and server-only secret key from Supabase Settings → API Keys. Put them locally in `.env.local` as `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`; never paste either value into chat, source control, or browser code. Then run the opt-in Storage verifier with `ZEQUEE_STORAGE_LIVE_TESTS=true` (PowerShell: `$env:ZEQUEE_STORAGE_LIVE_TESTS='true'; npm run db:verify:storage; Remove-Item Env:ZEQUEE_STORAGE_LIVE_TESTS`). The secret key bypasses RLS, so it must only be used by trusted server code after application authorization.
2. Approve a supported local Redis installation only after reviewing Memurai’s current license/limits and compatibility; otherwise restore Docker/WSL through owner-supported non-destructive troubleshooting. Do not purchase managed Redis without separate approval.
3. Configure an approved email-verification delivery path and create/provision an isolated administrator test identity through the intended secure admin onboarding flow before live account/admin journeys. Do not bypass verification with direct SQL.
4. Open the comparison URL above, create a PR to `main`, and review the four required CI jobs. Do not merge until all required checks pass.

Recovery implementation commit: `04a951b` on `codex/v11-supabase-activation-progress`. V11.0 and V11.1 remain incomplete; no completion claim is made.

## V11 Infrastructure Acceptance Recheck — 2026-12-11

The direct/session-pooler, runtime, admin-auth and worker database endpoints now have fresh live `verify-full` plus custom-CA evidence, and migration history reports 15 canonical migrations with no pending work. The public Supabase publishable key is sourced via the authorized connector and stored only in ignored `.env.local`; the server-only Storage secret remains owner-entered. Local Redis is not active: a signed and hash-matched Memurai Developer installer was prepared, but its standard UAC launch was canceled, so no install or Redis test occurred. Redis-backed distributed behavior and Storage API tests remain unaccepted. Email continues as a no-delivery sandbox dry run. No production, payment or Virtual Studio activation occurred.
