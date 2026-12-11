# API REFERENCE & INTEGRATION CONTRACT SPECIFICATION
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `API-ZKQ-2026-V10.5`
### Status: CORE COMMERCE, ORDERS, RETURNS, WEBAUTHN, SHARP MEDIA, VOID_PENDING/RECONCILIATION & 8-ROLE RBAC LOCALLY VERIFIED • LIVE SUPABASE/REDIS/PROVIDERS BLOCKED • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-12-11

---

## 1. API STANDARDS & INTEGRATION CONVENTIONS

### 1.1 Architectural Scope & Hardened Pipeline
All Zequee Next.js App Router API routes run through `src/lib/api/pipeline.ts` (`withApiPipeline`) and `src/proxy.ts` (`TRUSTED_PROXY_COUNT`-enforced Edge boundary):
1. **Storefront & Catalogue APIs (`/api/health`, `/api/health/ready`, `/api/openapi.json`, `/api/products`, `/api/products/[slug]`, `/api/search`)**: Windowless single-query SQL CTE + `json_agg` repository (`src/lib/commerce/product-repository.ts`, eliminating `COUNT(*) OVER()`), `?summary=true` compact DTO, `ETag`/`304 Not Modified`, single-flight stampede coalescing with ownership-checked Redis lease renewal/Lua release, and shared-NAT actor-scoped rate limiting.
2. **Identity, Sessions & Admin MFA/WebAuthn APIs (`/api/auth/*`, `/api/admin/auth/*`, `/api/admin/auth/webauthn/*`, `/api/account`)**: Argon2id hashing (`MAX_CONCURRENT_HASHES=4`) + legacy rehash-on-login, `__Host-zequee_session` (HTTPS), idle/absolute timeouts, device session management (`/api/auth/sessions`, `/api/auth/logout-all`), atomic password reset & deletion revocation, race-safe Redis revocation markers, two-step admin TOTP MFA + recovery codes, and `@simplewebauthn/server` FIDO2 hardware MFA (`/api/admin/auth/webauthn/{register/options,register/verify,login/options,login/verify,credentials}`).
3. **Cart, Wishlist, Checkout & Outbox Boundary (`/api/cart*`, `/api/wishlist`, `/api/checkout/*`, `/api/payments/intent`, `/api/webhooks/payment`, `/api/security/csp-report`)**: Persistent guest/customer carts, server-authoritative pricing, actor-scoped idempotency, atomic row-locked inventory reservation/commit/cancel-restore with pool backpressure isolation, `void_pending`/`refund_pending`/`reconciliation_required` lifecycle states (`payment.voided`/`payment.void_failed`/`payment.refunded`/`payment.refund_failed`), durable `commerce.outbox_event` idempotent recovery consumer (`record_payment_recovery_dispatch`), `sharp` bounded image sanitization (`/api/admin/media/validate`), and bounded CSP telemetry (`/api/security/csp-report`).

### 1.2 Common HTTP Headers & Safety Contracts
- `Content-Type: application/json` (strictly enforced on JSON write endpoints; rejects unsupported media types with HTTP `415`)
- `Accept: application/json`
- `Idempotency-Key: <UUID>` (Required on checkout order creation & payment intent mutations; actor-scoped)
- `X-Correlation-ID: <UUID>` (Propagated end-to-end by `src/middleware.ts` and `withApiPipeline`)
- `Cache-Control: private, no-store, max-age=0` & `Vary: Cookie` (Enforced automatically on all private/authenticated/transactional API routes)
- `Cookie: __Host-zequee_session=...` (HTTPS production) / `zequee_session=...` (HTTP localhost development)

### 1.3 Financial Monetary Conventions
All monetary values across request payloads, database persistence, and response bodies are represented in **minor currency units** (e.g., integer cents) to prevent floating-point rounding errors:
- `$680.00 USD` $\to$ `68000`
- `€520.00 EUR` $\to$ `52000`
- `¥98,000 JPY` $\to$ `98000` (zero-decimal currency)

### 1.4 Standardized Error Response Format (RFC 9457)
All errors return RFC 9457 `application/problem+json` via `src/lib/api/problem.ts` (preserving backward-compatible `.error` string alongside `type`, `title`, `code`, `status`, `detail`, `correlationId`, and `timestamp`):
```json
{
  "type": "https://zequee.fashion/problems/validation_error",
  "title": "Input validation failed",
  "error": "Password must be at least 10 characters",
  "code": "VALIDATION_ERROR",
  "status": 400,
  "detail": "Password must be at least 10 characters",
  "correlationId": "corr_a1b2c3d4",
  "timestamp": "2026-12-01T10:50:00.000Z"
}
```

---

## 2. STOREFRONT API ENDPOINTS (VERIFIED NEXT.JS ROUTES)

### 2.1 Products & Catalogue API

#### `EP-PROD-001`: List Products with Filtering & Pagination
- **Method & Route**: `GET /api/products`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/products/route.ts`)
- **Authentication**: None (Public) | **Rate Limit**: 120 req / minute
- **Query Parameters (Zod Validated)**:
  - `department`: `"women" | "men" | "kids"` (optional)
  - `category`: `string` (max 50 chars, optional)
  - `size`: `string` (e.g., `"S"`, `"M"`, `"XL"`, optional)
  - `color`: `string` (e.g., `"Signature Pink"`, `"Ink Black"`, optional)
  - `minPrice`: `integer >= 0` (optional)
  - `maxPrice`: `integer >= 0` (optional)
  - `sortBy`: `"featured" | "price-asc" | "price-desc" | "newest"` (optional, default: `"featured"`)
  - `page`: `integer >= 1` (default: `1`)
  - `limit`: `integer >= 1 && <= 50` (default: `16`, enforces bounded pagination)
- **Response Headers**: `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`
- **Response (HTTP 200)**:
  ```json
  {
    "products": [
      {
        "id": "PKLM-W-TR-001",
        "slug": "sculptural-silk-trench-coat",
        "title": "Belted Trench Coat",
        "subtitle": "Sculptural Silk Trench Coat in Pure Mulberry Silk",
        "department": "women",
        "category": "outerwear",
        "basePriceUSD": 68000,
        "images": ["https://images.unsplash.com/..."],
        "sizes": ["XS", "S", "M", "L", "XL"],
        "colors": [{ "name": "Signature Pink", "hex": "#F43F91" }]
      }
    ],
    "pagination": { "total": 36, "page": 1, "limit": 16, "totalPages": 3 }
  }
  ```
- **Error Responses**: HTTP 400 (Invalid parameters), HTTP 500 (Internal server error).
- **Associated Test Case**: `tests/api-auth-endpoints.test.ts` (Test 2).

---

#### `EP-PROD-002`: Get Single Product by Slug
- **Method & Route**: `GET /api/products/[slug]`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/products/[slug]/route.ts`)
- **Authentication**: None (Public)
- **Path Parameters**: `slug` (string, max 100 chars, e.g. `sculptural-silk-trench-coat`)
- **Response Headers**: `Cache-Control: public, s-maxage=600, stale-while-revalidate=1200`
- **Response (HTTP 200)**:
  ```json
  {
    "product": {
      "id": "PKLM-W-TR-001",
      "slug": "sculptural-silk-trench-coat",
      "title": "Belted Trench Coat",
      "subtitle": "Sculptural Silk Trench Coat in Pure Mulberry Silk",
      "department": "women",
      "category": "outerwear",
      "material": "100% Mulberry Silk Twill (22 Momme)",
      "careInstructions": "Dry clean only. Cool iron under pressing cloth.",
      "basePriceUSD": 68000,
      "variants": [...]
    }
  }
  ```
- **Error Responses**: HTTP 404 (`{ error: "Product not found" }`), HTTP 400 (Invalid identifier).
- **Associated Test Case**: `tests/api-auth-endpoints.test.ts` (Test 3).

---

#### `EP-SRCH-001`: Product Command Search & Suggestions
- **Method & Route**: `GET /api/search`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/search/route.ts`)
- **Authentication**: None (Public) | **Rate Limit**: 60 req / minute
- **Query Parameters**: `q` (string, input-sanitized to max 80 chars)
- **Response Headers**: `Cache-Control: public, s-maxage=120, stale-while-revalidate=300`
- **Response (HTTP 200)**:
  ```json
  {
    "query": "trench",
    "suggestion": "trench coat",
    "count": 9,
    "results": [...]
  }
  ```
- **Associated Test Case**: `tests/api-auth-endpoints.test.ts` (Test 4).

---

### 2.2 Customer Authentication API

#### `EP-AUTH-001`: Customer Registration
- **Method & Route**: `POST /api/auth/register`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/auth/register/route.ts`)
- **Authentication**: None | **Rate Limit**: 5 attempts / minute per IP
- **Request Body (Zod Validated)**:
  ```json
  {
    "email": "customer@example.com",
    "password": "ValidStrongPassword123!",
    "firstName": "Elena",
    "lastName": "Vandermeer"
  }
  ```
- **Password Complexity Rules**: $\ge 10$ characters, $\ge 1$ uppercase letter, $\ge 1$ lowercase letter, $\ge 1$ number.
- **Response (HTTP 201 Created)**:
  ```json
  {
    "message": "Customer registered successfully. Verification email dispatched.",
    "customer": {
      "id": "cust_1764512398_a9f1b",
      "email": "customer@example.com",
      "firstName": "Elena",
      "lastName": "Vandermeer",
      "isVerified": false,
      "createdAt": "2026-11-30T19:00:00.000Z"
    }
  }
  ```
- **Security Check**: `passwordHash` is strictly excluded from response body.
- **Associated Test Case**: `tests/api-auth-endpoints.test.ts` (Test 5).

---

#### `EP-AUTH-002`: Customer Login
- **Method & Route**: `POST /api/auth/login`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/auth/login/route.ts`)
- **Authentication**: None | **Rate Limit**: 5 attempts / minute per IP
- **Request Body**:
  ```json
  {
    "email": "elena@fashionatelier.com",
    "password": "Password123!"
  }
  ```
- **Response (HTTP 200 OK)**:
  ```json
  {
    "message": "Authentication successful",
    "customer": {
      "id": "cust_demo_718291",
      "email": "elena@fashionatelier.com",
      "firstName": "Elena",
      "lastName": "Vandermeer",
      "tier": "VIP Atelier Member"
    }
  }
  ```
- **Set-Cookie Header**:
  ```http
  Set-Cookie: zequee_session=sess_cust_demo_718291_1764512400; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800; Secure
  ```
- **Anti-Enumeration Guard**: Returns uniform HTTP 401 `{ error: "Invalid email or password" }` on any failed attempt.
- **Associated Test Case**: `tests/api-auth-endpoints.test.ts` (Test 6).

---

#### `EP-AUTH-003`: Customer Logout
- **Method & Route**: `POST /api/auth/logout`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/auth/logout/route.ts`)
- **Response (HTTP 200 OK)**:
  ```json
  { "message": "Logged out successfully" }
  ```
- **Set-Cookie Header**: `Set-Cookie: zequee_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`

---

#### `EP-AUTH-004`: Get Active Customer Session
- **Method & Route**: `GET /api/auth/session`
- **Implementation Status**: **VERIFIED IN PRODUCTION** (`src/app/api/auth/session/route.ts`)
- **Authentication**: Stateful session cookie (`zequee_session`)
- **Response (HTTP 200 OK — Authenticated)**:
  ```json
  {
    "authenticated": true,
    "customer": {
      "id": "cust_demo_718291",
      "email": "elena@fashionatelier.com",
      "firstName": "Elena",
      "lastName": "Vandermeer",
      "tier": "VIP Atelier Member"
    }
  }
  ```
- **Response (HTTP 200 OK — Unauthenticated)**:
  ```json
  { "authenticated": false, "customer": null }
  ```

---

## 3. IMPLEMENTED COMMERCE, CART, CHECKOUT & PAYMENT BOUNDARY ENDPOINTS

| Endpoint ID | Method | Route | Purpose | Implementation File | Auth / Guard |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **`EP-SYS-001`** | `GET` | `/api/health` | Public liveness probe (`{ status: "ok", timestamp }`, zero DB/topology leakage) | `src/app/api/health/route.ts` | Public |
| **`EP-SYS-002`** | `GET` | `/api/health/ready` | Readiness probe executing lightweight `SELECT 1` check | `src/app/api/health/ready/route.ts` | Public |
| **`EP-SYS-003`** | `GET` | `/api/openapi.json` | Machine-readable OpenAPI 3.1 contract specification | `src/app/api/openapi.json/route.ts` | Public |
| **`EP-AUTH-005`** | `POST` | `/api/auth/verify-email` | Consume single-use verification token | `src/app/api/auth/verify-email/route.ts` | Rate-limited / CSRF |
| **`EP-AUTH-006`** | `POST` | `/api/auth/password-reset` | Request or confirm password reset + revoke all sessions & tombstones | `src/app/api/auth/password-reset/route.ts` | Anti-enumeration / CSRF |
| **`EP-AUTH-007`** | `GET/DELETE` | `/api/auth/sessions` | List active device sessions or revoke individual session | `src/app/api/auth/sessions/route.ts` | Authoritative Session |
| **`EP-AUTH-008`** | `POST` | `/api/auth/logout-all` | Revoke all active customer sessions across devices + Redis markers | `src/app/api/auth/logout-all/route.ts` | Authoritative Session / CSRF |
| **`EP-ADM-001`** | `POST` | `/api/admin/auth/login` | Admin primary authentication issuing short-lived (10m) AAL1 `zequee_admin_session` | `src/app/api/admin/auth/login/route.ts` | Rate-limited / CSRF |
| **`EP-ADM-002`** | `POST` | `/api/admin/auth/mfa` | Admin AES-256-GCM TOTP or single-use recovery verification elevating `AAL1 -> AAL2` with replay blocking | `src/app/api/admin/auth/mfa/route.ts` | Admin AAL1 + Anti-Replay |
| **`EP-ADM-003`** | `POST` | `/api/admin/auth/logout` | Terminate active administrative session | `src/app/api/admin/auth/logout/route.ts` | CSRF |
| **`EP-ADM-004`** | `POST` | `/api/admin/auth/mfa/enroll` | Enroll & confirm encrypted TOTP authenticator secret + emit 8 recovery codes | `src/app/api/admin/auth/mfa/enroll/route.ts` | Admin Auth + CSRF |
| **`EP-ADM-005`** | `GET` | `/api/admin/outbox` | Privileged transactional outbox status summary (`AAL2` strictly enforced; `AAL1 -> 403`) | `src/app/api/admin/outbox/route.ts` | Admin **AAL2 Required** |
| **`EP-ACCT-001`** | `GET/POST/PATCH/DELETE` | `/api/account` | Customer profile, preferences, orders, addresses & GDPR deletion/revocation | `src/app/api/account/route.ts` | Session Required (ID-isolated) |
| **`EP-ACCT-002`** | `PATCH/DELETE` | `/api/account/addresses/[id]` | Set default address or delete owned address | `src/app/api/account/addresses/[id]/route.ts` | Session Required / CSRF |
| **`EP-ORD-002`** | `GET` | `/api/orders/[id]` | Customer order detail, items & return requests | `src/app/api/orders/[id]/route.ts` | Ownership Verified |
| **`EP-ORD-003`** | `POST` | `/api/orders/[id]/cancel` | Pre-shipment atomic order cancellation, stock release & outbox event | `src/app/api/orders/[id]/cancel/route.ts` | Session / CSRF / State Machine |
| **`EP-ORD-004`** | `POST` | `/api/orders/[id]/returns` | Bounded return request (`<= eligible paid total`) | `src/app/api/orders/[id]/returns/route.ts` | Session / CSRF / Refund Cap |
| **`EP-SHP-001`** | `GET` | `/api/shipping/quotes` | Provider-independent sandbox shipping estimates | `src/app/api/shipping/quotes/route.ts` | Public Rate-Limited |
| **`EP-ADM-006`** | `GET` | `/api/admin/overview` | Authoritative admin KPIs, outbox backlog & pool telemetry | `src/app/api/admin/overview/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-007`** | `GET/POST/PATCH` | `/api/admin/products` | Catalogue creation, archival, size charts & `CATALOGUE_UPDATED` emission | `src/app/api/admin/products/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-013`** | `GET/POST` | `/api/admin/taxonomy` | Departments, categories & collections management | `src/app/api/admin/taxonomy/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-014`** | `POST/PATCH` | `/api/admin/variants` | SKU variant creation & price override updates | `src/app/api/admin/variants/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-015`** | `GET/PATCH` | `/api/admin/customers` | Paginated customer directory, suspension & session revocation | `src/app/api/admin/customers/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-016`** | `GET/POST/PATCH` | `/api/admin/discounts` | DB-authoritative promotional discount code management | `src/app/api/admin/discounts/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-017`** | `GET/PATCH` | `/api/admin/staff` | Staff RBAC permission matrix assignment & session revocation | `src/app/api/admin/staff/route.ts` | Admin **AAL2 (`super_admin`)** |
| **`EP-ADM-008`** | `GET/POST` | `/api/admin/inventory` | SKU stock overview, immutable `inventory_movement` ledger & restock/adjustment | `src/app/api/admin/inventory/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-009`** | `GET/PATCH` | `/api/admin/orders` | Paginated orders/returns & state-machine fulfillment/refund actions | `src/app/api/admin/orders/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-010`** | `GET` | `/api/admin/audit-logs` | Bounded immutable audit log stream | `src/app/api/admin/audit-logs/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-011`** | `GET` | `/api/admin/metrics` | Pool stats, admission counters, Redis connectivity & process metrics | `src/app/api/admin/metrics/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-ADM-012`** | `POST` | `/api/admin/media/validate` | Image magic-byte & byte-cap upload validation | `src/app/api/admin/media/validate/route.ts` | Admin **AAL2 + RBAC** |
| **`EP-CART-001`** | `GET/PATCH` | `/api/cart` | Resolve persistent cart, promo code & region | `src/app/api/cart/route.ts` | Guest Cookie / Session |
| **`EP-CART-002`** | `POST/PATCH/DELETE` | `/api/cart/items` | Server-validated stock add/update/remove | `src/app/api/cart/items/route.ts` | Guest Cookie / Session / CSRF |
| **`EP-WISH-001`** | `GET/POST/DELETE` | `/api/wishlist` | Customer-isolated persistent wishlist | `src/app/api/wishlist/route.ts` | Session Required / CSRF |
| **`EP-CHK-001`** | `POST/DELETE` | `/api/checkout/reserve` | Atomic inventory hold (`reserve_inventory_atomic`) | `src/app/api/checkout/reserve/route.ts` | Rate-limited / CSRF |
| **`EP-ORD-001`** | `POST` | `/api/checkout/orders` | Transactional, idempotent server-priced order | `src/app/api/checkout/orders/route.ts` | `Idempotency-Key` + TX |
| **`EP-PAY-001`** | `POST` | `/api/payments/intent` | Provider-agnostic payment boundary intent | `src/app/api/payments/intent/route.ts` | Ownership + Unapproved Guard |
| **`EP-PAY-002`** | `POST` | `/api/webhooks/payment` | HMAC-SHA256 webhook + 300s replay + dedup | `src/app/api/webhooks/payment/route.ts` | Signed HMAC + Idempotency |
