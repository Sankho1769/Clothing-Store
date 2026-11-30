# API REFERENCE & INTEGRATION CONTRACT SPECIFICATION
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `API-ZKQ-2026-V6.1`
### Status: APPROVED & VERIFIED • OFFICIAL SYSTEM: ZEQUEE
### Last Updated: 2026-11-30

---

## 1. API STANDARDS & INTEGRATION CONVENTIONS

### 1.1 Architectural Scope
Zequee provides a dual API integration model:
1. **Next.js Server API Routes (`/api/*`)**: High-performance, edge-cached endpoints handling catalog queries, input-sanitized search, and customer session authentication.
2. **Medusa v2 Core Commerce APIs (`/store/*` & `/admin/*`)**: Planned modular commerce pipeline handling cart state machines, payment token capture, fulfillment, and administration.

### 1.2 Common HTTP Headers
- `Content-Type: application/json`
- `Accept: application/json`
- `Idempotency-Key: <UUID>` (Required for all order creation, reservation, and payment mutations)
- `X-Correlation-ID: <UUID>` (Distributed tracing identifier)
- `Cookie: zequee_session=sess_<ID>_<Timestamp>` (Stateful authentication session cookie)

### 1.3 Financial Monetary Conventions
All monetary values across request payloads, database persistence, and response bodies are represented in **minor currency units** (e.g., integer cents) to prevent floating-point rounding errors:
- `$680.00 USD` $\to$ `68000`
- `€520.00 EUR` $\to$ `52000`
- `¥98,000 JPY` $\to$ `98000` (zero-decimal currency)

### 1.4 Standardized Error Response Format
All error responses adhere to RFC 7807 problem details:
```json
{
  "error": "Short human-readable error title",
  "code": "ERROR_CONSTANT_CODE",
  "status": 400,
  "details": ["Specific validation issue 1", "Specific validation issue 2"],
  "timestamp": "2026-11-30T19:00:00.000Z"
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
    "pagination": { "total": 96, "page": 1, "limit": 16, "totalPages": 6 }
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

## 3. PLANNED MEDUSA V2 COMMERCE ENGINE ENDPOINTS

| Endpoint ID | Method | Route | Purpose | Target Engine | Auth Level |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **`EP-CART-001`** | `POST` | `/store/carts` | Create new customer cart session | Medusa Core | Public / Session |
| **`EP-CART-002`** | `POST` | `/store/carts/:id/line-items`| Add item with server price check | Medusa Core | Public / Session |
| **`EP-CART-003`** | `POST` | `/store/carts/:id/promotions`| Apply promotional voucher code | Medusa Core | Public / Session |
| **`EP-CHK-001`** | `POST` | `/store/carts/:id/reserve` | Atomic inventory reservation hold | Zequee Extension| Public / Session |
| **`EP-PAY-001`** | `POST` | `/store/payment-collections` | Create Stripe payment intent | Medusa Stripe | Authenticated / Guest |
| **`EP-PAY-002`** | `POST` | `/store/webhooks/stripe` | Stripe raw webhook processor | Zequee Extension| Stripe HMAC Signature |
| **`EP-ORD-001`** | `POST` | `/store/orders` | Place order with idempotency key | Medusa Core | Public / Session |
| **`EP-ORD-002`** | `GET` | `/store/orders/:id` | Order status & DHL tracking | Medusa Core | Customer Ownership |
| **`EP-ADM-001`** | `POST` | `/admin/auth/tokens` | Administrative login with MFA | Medusa Admin | Staff Credentials |
| **`EP-ADM-002`** | `POST` | `/admin/inventory/adjust` | Warehouse stock adjustment | Medusa Core | Super Admin |
