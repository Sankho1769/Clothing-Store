# Zequee Feature Inventory

Statuses distinguish code presence from live acceptance. Database counts and local test results are historical evidence; see `OWNER_ACTION_REGISTER.md` for dated evidence and limitations.

| Feature | Scope and status | Verification / dependencies | Limitations and activation |
|---|---|---|---|
| Editorial storefront | Implemented; premium responsive landing pages, campaigns and self-hosted fonts | Existing browser and responsive evidence | Review media rights and current route behavior before transfer |
| Product catalogue, search, filters | Implemented; demo catalog has 36 products, 320 variants, 108 image records and 9 categories | Supabase catalog/API and local browser tests | Buyer must configure a database and replace/review demo assets |
| Wishlist and guest cart | Implemented in application | Local and previous guest-cart evidence | Customer identity and cross-instance persistence require live Redis/session tests |
| Inventory reservations | Implemented with PostgreSQL atomic functions | Live reserve/release evidence recorded in owner register | Repeat against buyer-owned database and concurrency profile |
| Customer authentication | Implemented but not fully verified | Session, password and email-token routes exist | Email delivery is dry-run; do not bypass verification |
| Orders and checkout | Sandbox/demo boundary | PostgreSQL order/inventory code exists | No live payment provider; simulated events are not financial settlement |
| Administration and RBAC | Implemented but onboarding not accepted | Eight database role names and MFA/WebAuthn routes documented | No test admin identity; bootstrap, TOTP, recovery and per-role journeys remain unverified |
| Product-media Storage | Bucket and verifier code exist | Metadata checked; Storage API acceptance pending | Server-only key missing; no application upload/ownership route is accepted |
| Private studio storage | Private bucket boundary exists | Metadata checked | Customer photo processing and Virtual Studio remain disabled; cross-customer tests pending |
| Redis cache, rate limits, sessions | Implemented with `ioredis` and Lua paths | Unit/mock coverage exists | No live Redis; local Memurai installation was canceled at UAC; distributed behavior unverified |
| Outbox and workers | Transactional outbox and worker module implemented | Database routines documented | No dedicated worker start script or live multi-worker acceptance |
| Email | Provider boundary and outbox event handling | Dry-run path only | No email is delivered; choose a no-cost test transport before auth journeys |
| Shipping | Planned/provider boundaries only | No active credentials or contracts | Buyer configuration and provider integration required |
| Payments | Disabled by default | `ZEQUEE_PAYMENTS_APPROVED=false`, sandbox mode on | No real PSP integration or charge; never claim settlement |
| Virtual Studio | Independent feature boundary only | Boundary documentation exists | No generation or customer photo processing; separate integration/security review required |
| PWA | Implemented | Routes and service worker exist | Validate offline behavior and caching against current target browsers |
| Monitoring and operations | Partial | Structured logging and health routes | Production telemetry, alerting, WAF and incident response are buyer-owned |
