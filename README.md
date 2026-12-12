# ZEQUEE

**A fashion commerce platform built around an editorial storefront and a security-conscious commerce backend.**

ZEQUEE brings product discovery, shopping, customer accounts, inventory-aware orders, and administrative workflows into a single Next.js application. It is a portfolio project and commercially transferable software product. The source repository is public; the application is not publicly deployed and is not represented as production-ready.

> **Release status — portfolio handover preparation.** This public repository contains source code and demonstration materials; it does not publish or deploy the Zequee application. Live payments and Virtual Studio processing are disabled. Redis, Storage authorization, email delivery, and authenticated customer/admin acceptance still have open gates.

## Product preview

![ZEQUEE storefront captured from the running desktop and mobile application](assets/readme/zequee-cover.webp)

These are genuine browser captures from the checked-out application using the isolated demonstration catalogue and synthetic customer details. The desktop catalogue, filtered search, and corrected mobile product-detail view were captured from the rebuilt application. No order was submitted and no live payment, storage, email, Redis, or customer-photo service was used.

The demonstration catalogue and screenshots include Unsplash photography. The Unsplash License permits copying, distribution, and commercial use of its images; it does not guarantee every depicted person, property, or trademark right. These images are illustrative demo assets, not buyer-cleared brand photography. See the [Unsplash License](https://unsplash.com/license) and [Unsplash guidance on releases and trademarks](https://help.unsplash.com/en/articles/2612329-releases-and-trademarks) before using them in a commercial storefront.

### Desktop storefront

![ZEQUEE desktop home page at 1440 by 900](assets/readme/storefront-desktop.webp)

The scroll-driven campaign sequence uses 28 discrete browser captures sampled across scroll positions. It shows actual application states, not a continuous video recording.

![ZEQUEE hero animation showing its campaign scenes and copy transitions](assets/readme/hero-animation.gif)

### Shopping experience

![ZEQUEE desktop catalogue with loaded demonstration product photography](assets/readme/catalogue.webp)

| Product detail | Shopping bag |
|---|---|
| ![ZEQUEE desktop product detail](assets/readme/product-details.webp) | ![ZEQUEE desktop shopping bag](assets/readme/shopping-cart.webp) |

![ZEQUEE checkout demonstration using synthetic customer details](assets/readme/checkout.webp)

### Mobile experience

| Storefront | Catalogue |
|---|---|
| ![ZEQUEE mobile home page](assets/readme/storefront-mobile.webp) | ![ZEQUEE mobile catalogue with product photography](assets/readme/catalogue-mobile.webp) |

![ZEQUEE mobile product detail with non-overlapping perspective and color labels](assets/readme/product-details-mobile.webp)

Administrative screenshots are omitted because no authenticated administrator demonstration identity is available. Additional current browser captures remain in `assets/readme/` for reference.

## Contents

- [Product capabilities](#product-capabilities)
- [System architecture](#system-architecture)
- [Security and release boundaries](#security-and-release-boundaries)
- [Technology](#technology)
- [Local development](#local-development)
- [Verification evidence](#verification-evidence)
- [Repository guide](#repository-guide)
- [Project documentation](#project-documentation)
- [Ownership and media](#ownership-and-media)
- [Maintainer](#maintainer)

## Product capabilities

| Area | In the application | Acceptance status |
|---|---|---|
| Storefront | Responsive collections, product catalogue, search and filters, product details | Implemented; review current browser behavior before handover |
| Shopping | Wishlist, guest cart, inventory reservation, checkout and order APIs | Demonstration flow; live payments are disabled |
| Customer accounts | Registration, login, session management, email verification and password reset routes | Email transport is dry-run; verified customer journeys remain open |
| Administration | Staff roles, product/order/inventory APIs, audit events, TOTP MFA and WebAuthn flows | Code is present; no test administrator has completed secure onboarding |
| Background processing | Transactional outbox, order-expiry and worker modules | Modules and database routines exist; live worker acceptance remains open |
| Media | Image validation and sanitization; Supabase Storage metadata and verification tooling | No accepted application upload/ownership route; Storage API tests remain open |
| Virtual Studio | Separate documented feature boundary | Disabled; no customer-photo processing |

Feature details and activation constraints are in [`documents/FEATURE_INVENTORY.md`](documents/FEATURE_INVENTORY.md).

## System architecture

```mermaid
flowchart LR
    Shopper[Customer browser]
    Staff[Administrator browser]
    App[Next.js application<br/>Storefront · API · admin UI]
    DB[(Supabase PostgreSQL<br/>commerce schema)]
    Pooler[PostgreSQL pooler<br/>runtime identities]
    Migrate[Direct PostgreSQL connection<br/>migration/bootstrap only]
    Redis[(Redis-compatible service<br/>not active in this workstation)]
    Worker[Outbox and worker modules<br/>live acceptance pending]
    Storage[Supabase Storage<br/>authorization tests pending]
    Email[Email provider boundary<br/>dry-run only]
    Payments[Payment provider boundary<br/>disabled]
    Studio[Virtual Studio<br/>disabled]

    Shopper --> App
    Staff --> App
    App --> Pooler --> DB
    Migrate --> DB
    Worker --> Pooler
    App -. session, cache and rate-limit paths .-> Redis
    App -. media boundary .-> Storage
    Worker -. deferred delivery .-> Email
    App -. disabled .-> Payments
    App -. separate future integration .-> Studio
```

The database separates runtime, administrative, worker, and migration identities. The application must use least-privilege runtime credentials; the migration connection is for controlled schema work only. Redis and Storage are shown as integration boundaries, not accepted live services. See [`documents/ARCHITECTURE.md`](documents/ARCHITECTURE.md) and [`documents/DATABASE_SCHEMA.md`](documents/DATABASE_SCHEMA.md) for the canonical design and evidence.

## Security and release boundaries

The codebase includes password hashing, server-managed sessions, secure cookie settings, request-origin and CSRF checks, input validation, role-based authorization, MFA/WebAuthn routes, PostgreSQL row-level security, idempotency controls, and separate database roles. Local automated coverage is not a production certification or a substitute for live integration acceptance.

Latest recorded infrastructure evidence is dated **11 December 2026**. It reports verified PostgreSQL TLS hostname checking and CA use, migration identity/checksum agreement, and live runtime/admin/worker role checks. The same handover records Redis as unavailable, Storage API authorization as untested, email delivery as dry-run, and customer/admin journeys as incomplete. Refer to the dated records in [`documents/TASKS.md`](documents/TASKS.md), [`documents/SECURITY_REGISTER.md`](documents/SECURITY_REGISTER.md), and [`documents/OWNER_ACTION_REGISTER.md`](documents/OWNER_ACTION_REGISTER.md); these are historical evidence, not fresh checks from this README update.

Additional release constraints:

- Payment approval remains off (`ZEQUEE_PAYMENTS_APPROVED=false`); no real payment is taken.
- Virtual Studio and customer-photo processing remain disabled.
- Product-media and private studio Storage authorization require live synthetic-object tests.
- Transactional email, administrator onboarding, Redis-backed distributed sessions/rate limiting, and multi-instance journeys are not accepted yet.
- Production hosting, commercial shipping/tax rules, disaster recovery, external penetration testing, and the 10,000-concurrent-user objective require separate buyer-owned acceptance.
- Product imagery currently references third-party hosted media. Review asset rights and availability before commercial use.

## Technology

| Layer | Technology | Repository evidence |
|---|---|---|
| Web application | Next.js 16.4.6, React 18.3.x, TypeScript 5.6.x | `package.json` |
| UI and motion | Tailwind CSS 3.4.x, Framer Motion 11, Lenis | `package.json`, `src/` |
| Data | PostgreSQL, `pg`, Supabase | `src/lib/`, `supabase/migrations/` |
| Cache and distributed controls | `ioredis` 6.x, Redis-compatible commands and Lua paths | Implemented; live Redis service is not active |
| Validation and media | Zod 4.x, Sharp 0.35.x | `src/lib/` |
| Automated verification | Vitest 5.x, Playwright | `tests/`, `package.json` |
| Runtime | Node.js `>=24.7.0`, npm | `package.json` |

Version ranges above follow the repository manifest; they are not claims about every resolved package version.

## Local development

### Prerequisites

- Node.js 24.7.0 or later and npm.
- Access to a Zequee development PostgreSQL project for live database work.
- A valid local `.env.local`, created from `.env.example`. Never commit it or paste secret values into chat.
- Redis is needed for live distributed-session, revocation, cache, and rate-limit acceptance. No Redis service is currently accepted on the development workstation.

### Install and configure

```powershell
git clone https://github.com/Sankho1769/Clothing-Store.git
Set-Location Clothing-Store
npm ci
Copy-Item .env.example .env.local
```

Fill required development values directly in the ignored `.env.local` using the instructions in that file. Keep server-only credentials out of `NEXT_PUBLIC_*` variables. Confirm the target is the Zequee **development** project before running database verification or migrations.

```powershell
npm run db:verify:bootstrap
```

Only apply migrations after reviewing the target and obtaining the required owner approval:

```powershell
npm run db:migrate
npm run db:verify
npm run dev
```

`db:verify` includes Redis-dependent acceptance and will not pass while `REDIS_URL` is unavailable. The application may start without all optional integrations, but that does not mean those integrations are operational.

## Verification evidence

The handover record for 11 December 2026 reports the following historical results on the feature branch. They were **not rerun as part of this README change**.

| Check | Recorded evidence | Scope and limitation |
|---|---|---|
| Migration plan/bootstrap verification | 15 canonical migration identities matched the Supabase registry; no pending migration or checksum mismatch | Read-only verification; no migration was applied in that check |
| PostgreSQL connectivity and TLS | Direct, runtime, admin-auth and worker checks passed with certificate and hostname verification | `db:verify` later stopped at missing Redis configuration |
| Demonstration catalogue | 36 products, 320 variants, 108 image rows, 9 categories | Live development database snapshot; counts can change |
| Inventory flow | Guest cart reserve/release succeeded; tested stock was restored | Synthetic test; one empty guest cart and reservation-history row remained by design |
| Vitest | 103 tests passed across 16 files | Live PostgreSQL file was tracked separately; Redis test skipped |
| Playwright | 72 tests passed across Chromium, mobile Chrome, Firefox and WebKit | Isolated local PGlite/browser evidence, not authenticated live-customer acceptance |
| GitHub Actions | Latest previously observed `main` checks passed | Does not verify this feature branch or current README changes |

Current integration gates and exact owner actions are maintained in [`documents/OWNER_ACTION_REGISTER.md`](documents/OWNER_ACTION_REGISTER.md). Use these commands to produce fresh local results:

```powershell
npx tsc --noEmit
npm run lint
npm test
npm run test:e2e
npm run build
npm run db:verify
```

## Repository guide

```text
src/app/               Storefront, account, admin and API routes
src/components/        Shared storefront and application UI
src/lib/               Authentication, commerce, database, storage and worker modules
supabase/migrations/   Ordered SQL migrations
scripts/               Database, security and local maintenance utilities
tests/                 Unit, integration and browser tests
documents/             Product, architecture, security and buyer handover references
assets/                Application and historical review assets
```

## Project documentation

| Topic | Document |
|---|---|
| Product requirements | [`documents/PRD.md`](documents/PRD.md) |
| Design system | [`documents/DESIGN.md`](documents/DESIGN.md) |
| Architecture | [`documents/ARCHITECTURE.md`](documents/ARCHITECTURE.md) |
| Database schema and migration evidence | [`documents/DATABASE_SCHEMA.md`](documents/DATABASE_SCHEMA.md) |
| API contracts | [`documents/API_DOCUMENTATION.md`](documents/API_DOCUMENTATION.md) |
| User journeys | [`documents/USER_FLOWS.md`](documents/USER_FLOWS.md) |
| Security status | [`documents/SECURITY_REGISTER.md`](documents/SECURITY_REGISTER.md) |
| Current owner actions | [`documents/OWNER_ACTION_REGISTER.md`](documents/OWNER_ACTION_REGISTER.md) |
| Work tracker | [`documents/TASKS.md`](documents/TASKS.md) |
| Buyer setup | [`documents/BUYER_SETUP_GUIDE.md`](documents/BUYER_SETUP_GUIDE.md) |
| Feature inventory | [`documents/FEATURE_INVENTORY.md`](documents/FEATURE_INVENTORY.md) |
| Demo guide | [`documents/DEMO_GUIDE.md`](documents/DEMO_GUIDE.md) |
| Deployment guidance | [`documents/DEPLOYMENT_GUIDE.md`](documents/DEPLOYMENT_GUIDE.md) |
| Production requirements | [`documents/PRODUCTION_REQUIREMENTS.md`](documents/PRODUCTION_REQUIREMENTS.md) |
| Third-party media and package notes | [`documents/THIRD_PARTY_LICENSES.md`](documents/THIRD_PARTY_LICENSES.md) |
| Virtual Studio boundary | [`documents/VIRTUAL_STUDIO_BOUNDARY.md`](documents/VIRTUAL_STUDIO_BOUNDARY.md) |

## Ownership and media

ZEQUEE is proprietary software. No open-source license has been added. Review [`documents/THIRD_PARTY_LICENSES.md`](documents/THIRD_PARTY_LICENSES.md) for dependencies and third-party media considerations. A buyer should complete legal, media-rights, infrastructure, and security acceptance before commercial operation.

## Maintainer

**Sankho** · [GitHub](https://github.com/Sankho1769)
