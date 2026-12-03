# ZEQUEE — FUTURE NATIVE MOBILE (iOS & ANDROID) API COMPATIBILITY STRATEGY

> Status: **Architecture & Contract Specification (Native Mobile Apps Not Started)**  
> Shared Backend: Next.js App Router APIs + PostgreSQL `commerce` schema + Redis + server-managed `commerce.customer_session`.

---

## 1. Unified Identity & Session Strategy (Zero Duplicate Auth Systems)

- Website, PWA, and future native iOS/Android clients share a single `commerce.customer` identity and `commerce.customer_session` lifecycle (idle expiry, absolute expiry, monotonic `session_epoch`, single-session/global revocation).
- **Web / PWA**: `__Host-zequee_session` HttpOnly/Secure/SameSite=Lax cookies validated by `resolveCustomerFromRequest`.
- **Future Native Mobile Adapter**: Reuses the same `256-bit` CSPRNG opaque token stored only as SHA-256 `token_hash` inside `commerce.customer_session`, stored client-side exclusively in iOS Keychain / Android Keystore (never unencrypted localStorage/SharedPreferences) and validated over TLS (`Authorization: Bearer <opaque_token>` extension point on `extractRawSessionToken` when mobile phase begins).

---

## 2. Stable Endpoint & Pagination Contracts

| Capability | Endpoint | Stability & Contract |
| :--- | :--- | :--- |
| Catalogue Listing | `GET /api/products?summary=true&page=&limit=` | Bounded pagination (`limit <= 100`), weak `ETag` + `304 Not Modified` caching |
| Product Detail | `GET /api/products/[slug]` | Full garment specs, variants, availability, sizing metadata |
| Search & Suggestions | `GET /api/search?q=` | Indexed FTS/ILIKE + typo correction suggestions |
| Cart & Guest Merge | `GET/PATCH /api/cart`, `POST/PATCH/DELETE /api/cart/items` | Authoritative USD-cent pricing, stock availability validation |
| Wishlist | `GET/POST/DELETE /api/wishlist` | Deduplicated per customer (`uq_wishlist_product`) |
| Account & Privacy | `GET/PATCH/DELETE /api/account`, `PATCH/DELETE /api/account/addresses/[id]` | Profile preferences, address book, GDPR/account anonymization + global revocation |
| Checkout & Payments | `POST /api/checkout/reserve`, `POST /api/checkout/orders`, `POST /api/payments/intent` | Mandatory `Idempotency-Key`, atomic `reserve_inventory_atomic`, provider adapter |
| Orders & Returns | `GET /api/orders/[id]`, `POST /api/orders/[id]/cancel`, `POST /api/orders/[id]/returns` | Server-validated state machine & refund caps |
| Virtual Studio Boundary | Reserved (`studio` schema + async worker queues) | Signed private URLs; never runs inside synchronous commerce routes |

All error responses standardize on RFC 9457 Problem Details (`application/problem+json` via `problemResponse`) with structured error codes and correlation IDs (`x-correlation-id`).
