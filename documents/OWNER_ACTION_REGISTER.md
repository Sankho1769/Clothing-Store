# ZEQUEE — CONSOLIDATED OWNER ACTION REGISTER, COMMERCIAL DECISIONS & RELEASE READINESS MATRIX
## Document ID: `OAR-ZKQ-2026-V10.5`
## Milestone State: `LOCAL DEVELOPMENT COMPLETE` • Commercial Release Classification: **`BLOCKED ON EXTERNAL REQUIREMENTS`**
## Repository Checkpoint: `94318c938de20474506b94cec002c278e4c1230f` → V10.5 Hardening

---

## 1. COMMERCIAL & LEGAL DECISION REGISTER (OWNER APPROVAL REQUIRED)

Antigravity has kept all commercial adapters cleanly isolated (`ZEQUEE_PAYMENTS_APPROVED=false`) and has **not** fabricated business policies, tax nexus rules, or provider contracts. Owner/Counsel decisions are required on the following before commercial cutover (`V12.0`–`V14.0`):

| Decision Area | Evaluated Options / Candidates | Proposed Technical Default | Owner / Legal Decision Needed | Cost / Regulatory Note |
| :--- | :--- | :--- | :--- | :--- |
| **Legal Entity & Registration** | Entity name, registration number, country of incorporation | None assumed | Provide legal merchant name, registered address, VAT/GST/EIN ID | Required for PSP underwriting, invoices & Privacy Policy |
| **Selling Jurisdictions & Currencies** | US (`USD`), UK (`GBP`), EU (`EUR`), IN (`INR`), JP (`JPY`), CA (`CAD`), AU (`AUD`), AE (`AED`) | Storefront displays localized display prices; authoritative ledger in minor USD cents (`total_usd_cents`) | Confirm exact launch countries, settlement currencies, and FX conversion policy | Determines PSP multi-currency rules & consumer laws |
| **Payment Gateway (PSP)** | Stripe, Razorpay, PayPal (candidates only) | Provider-agnostic boundary ([provider.ts](file:///c:/Users/SHUBHAM/Desktop/Clothing%20Store/src/lib/payments/provider.ts)) + signed webhooks | Select merchant-approved PSP, complete KYB underwriting, supply **sandbox** credentials first | Transaction fees apply; `ZEQUEE_PAYMENTS_APPROVED=false` until authorized |
| **Shipping & Fulfillment Carriers** | DHL Express, FedEx, regional couriers | Fixed dev fixture (`$0` >= `$250`, `$25` under) in `shipping/provider.ts` | Select contracted carrier(s), supply sandbox API keys & warehouse origin address | Carrier weight/zone billing applies |
| **Transactional Email Provider** | Resend, Postmark, AWS SES | Outbox dry-run sandbox (`email.ts`) | Select email vendor, configure domain SPF/DKIM/DMARC & sender identity, approve sandbox recipients | Required for password reset, order, return, and security alerts |
| **Tax & Customs Duties** | DDP vs DAP; Avalara/Stripe Tax vs fixed nexus rates | Dev fixture (`8%` US fixture) flagged non-production | Counsel/Tax advisor to specify nexus jurisdictions, GST/VAT/sales tax & HS-code duty logic | Statutory compliance in operating jurisdictions |
| **Return & Refund Policy** | 14-day / 30-day windows, restocking rules, high-value dual-approval threshold | Server enforces state machine & paid-amount cap; no refund-approval amount threshold enforced yet | Approve return window, condition rules, and dual-admin approval threshold for large refunds | Consumer-rights compliance (UK/EU/IN/US) |
| **Payment & Unresolved TTLs** | Quick abandon (`30m`) & unresolved gateway SLA (`120m`) | `expire_unpaid_pending_orders(30)` + `expire_stale_unresolved_orders(120)` | Confirm unresolved-intent TTL against approved PSP's async 3DS/UPI/SEPA settlement window | Prevents premature stock release on slow payment methods |
| **Data Retention & Privacy** | Account deletion anonymization, audit log & tax invoice retention windows | `DELETE /api/account` anonymizes PII immediately; retains anonymized order rows for ledger integrity | Counsel to sign off Privacy Policy, Cookie Policy, GDPR Art. 15/17 export format, DPDP / CCPA rules | Required before public user data collection |

---

## 2. CONSOLIDATED OWNER TECHNICAL & INFRASTRUCTURE ACTIONS

> **Security Rule**: **Never** paste raw secrets, private keys, service-role tokens, or production credentials into chat. Configure values directly inside ignored `.env.local` (dev) or your cloud Secrets Manager (GitHub Environments / Vercel / AWS / Vault).

| Action ID | Task Unlocked | Exact Service / Dashboard | Exact Configuration Required | Incurs Cost? | Sensitive Creds? | Safe Verification Procedure |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **`OWN-01`** | `SEC-009`, DB Migrations & Live RLS | **Supabase Dashboard** (Project Settings → Database & API) | Existing development target identified: `Zequee` (`ap-southeast-1`, PostgreSQL 17.12; differs from the PostgreSQL 16 baseline). All 14 existing migrations are applied. Remaining: download TLS root cert to `.certs/prod-ca-2021.crt`; provision separate logins for `zequee_app`, `zequee_admin_auth`, and `zequee_worker`; set direct/session/transaction URLs, `POSTGRES_SSL_CA_PATH`, and `NEXT_PUBLIC_SUPABASE_URL` directly in ignored `.env.local`; verify SSL enforcement and unwanted PostgREST Data API exposure are disabled (`commerce` remains locked). | Existing project; no new infrastructure purchased | Yes (DB URIs) | Run locally after owner enters credentials:<br>`npm run db:verify:bootstrap`<br>`npm run db:verify`<br>`npx vitest run tests/live-postgres-supabase.test.ts` |
| **`OWN-02`** | `SEC-010`, Distributed Sessions & Rate Limits | **Upstash / Redis Cloud / AWS ElastiCache** | 1. Provision isolated private/TLS Redis (`rediss://`) with ACL user + `noeviction` policy for security revocations & rate limits.<br>2. Optionally provision separate volatile-LRU cache instance.<br>3. Set `REDIS_URL` in staging/prod secrets manager (or enable Docker Desktop locally for `docker compose --env-file .env.local up -d redis`). | Paid beyond free tier | Yes (`REDIS_URL`) | Confirm `REDIS_URL` uses `rediss://`, run `tests/live-postgres-supabase.test.ts` and multi-replica session revocation test across >=2 app instances. |
| **`OWN-03`** | Private/Public Media Storage (`SEC-012`) | **Supabase Storage / S3-compatible Bucket** | Create isolated buckets/policies: `product-media/` (public CDN read, admin write) and `studio-private/` (strictly private, signed short-lived URLs only); configure S3/Storage credentials in secrets manager. | Storage egress cost | Yes | Upload sanitized `sharp` output and verify `studio-private/*` returns `403` without signed owner token. |
| **`OWN-04`** | Physical WebAuthn Hardware Sign-off (`SEC-011`) | **Staging HTTPS Admin Console + YubiKey/TouchID** | Open staging `/admin` over trusted HTTPS (`WEBAUTHN_ORIGIN`, `WEBAUTHN_RP_ID`), enroll hardware key via `/api/admin/auth/webauthn/register/*`, test AAL2 upgrade + phishing domain rejection. | Hardware keys only | Admin MFA | Verify `ADMIN_WEBAUTHN_REGISTERED` and `ADMIN_MFA_VERIFIED_WEBAUTHN_AAL2` appear in `commerce.audit_log`. |
| **`OWN-05`** | Commercial PSP, Carrier & Email Sandboxes | **Selected PSP, DHL/Carrier & Email Dashboards** | Issue sandbox API keys & HMAC webhook secrets; register domain DNS (`SPF`/`DKIM`/`DMARC`) for email; keep `ZEQUEE_PAYMENTS_APPROVED=false`. | Sandbox free / live fees later | Yes (Sandbox keys) | Execute end-to-end payment auth, capture, void, partial refund, late webhook, DHL label & email delivery in sandbox. |
| **`OWN-06`** | Staging 10K Concurrency Benchmark (`SEC-022`) | **Authorized Staging App Cluster + k6 Load Runner** | Approve staging scaling budget (>=2 app replicas behind load balancer, provisioned Supabase + Redis pools) & execute staged k6 runs (`100 → 1k → 2.5k → 5k → 10k` users + 60m soak). | Cloud compute cost | Staging env | Inspect p50/p95/p99 (`<=300ms` catalog, `<=500ms` cart, `<=1s` internal checkout, `<0.1%` 5xx) via [`k6-10k-user-workload.js`](file:///c:/Users/SHUBHAM/Desktop/Clothing%20Store/tests/load/k6-10k-user-workload.js). |
| **`OWN-07`** | DR Restoration & Security-State Test (`SEC-016`) | **Supabase PITR / Snapshots + Staging Redis** | Authorize isolated restoration target; execute PostgreSQL snapshot/PITR restore & Redis revocation reconciliation drill per [`DISASTER_RECOVERY.md`](file:///c:/Users/SHUBHAM/Desktop/Clothing%20Store/documents/DISASTER_RECOVERY.md). | Backup storage cost | Infra access | Measure actual RPO (`<=15m`) & RTO (`<=60m`) and verify restored revoked sessions/consumed reset tokens cannot authenticate. |
| **`OWN-08`** | Edge WAF, DDoS & Production Hosting | **Cloudflare / Vercel / Container Cluster** | Configure HTTPS edge, WAF managed rules, origin IP lock/HMAC, `TRUSTED_PROXY_COUNT`, and L7 rate-limit rules restricting `/api/admin/*`. | Hosting/WAF plan | Deploy creds | Verify direct-origin bypass blocked and `/api/health/ready` returns healthy 200 behind TLS proxy. |
| **`OWN-09`** | Independent Penetration Test & Go-Live Auth (`SEC-017`) | **Qualified Third-Party Security Assessor** | Engage independent external pentesters using staging scope (`SECURITY_REGISTER.md` + test accounts), remediate any findings, verify retest report, and issue signed owner launch approval. | Assessor fee | Test creds only | External signed pentest report + explicit owner sign-off to set `ZEQUEE_PAYMENTS_APPROVED=true`. |

### OWN-01 Live Progress (2026-12-11)

The official Supabase connector identified the active `Zequee` project (`rqnenxraiprrxusgjmmc`, `ap-southeast-1`, PostgreSQL 17.12). All 14 repository migrations were applied in timestamp order and recorded in both Supabase migration history and `commerce.schema_migrations` with local SHA-256 checksums. Live checks confirmed 36 `commerce` tables with RLS enabled, no `commerce` schema access for `anon`/`authenticated`, four database roles without superuser or `BYPASSRLS`, and 10 locked-search-path `SECURITY DEFINER` functions; the Supabase security advisor returned no lints.

OWN-01 remains open: the application roles are `NOLOGIN`; direct/session/transaction pooler credentials and project CA certificate are not configured locally; the dashboard SSL-enforcement and Data API settings remain unverified; no demo products are present yet; and the repository's TLS-verifying live test has not run. The project's PostgreSQL 17 version differs from the PostgreSQL 16 version specified in the original owner action.

---

## 3. FINAL REQUIREMENT STATUS MATRIX (SECTION 77)

| Subsystem | Implementation Status | Local Verification | CI Verification (`48787481267`) | Live Integration Verification | Production Acceptance | Primary Evidence | Remaining Blocker |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Storefront** | Implemented | Verified (`17` + responsive 19-width E2E across 4 browsers) | Verified (`verify` Chromium + Mobile Chrome) | N/A (static/API coupled) | Pending edge CDN/launch | `tests/e2e/storefront.spec.ts`, `responsive-wcag-matrix.spec.ts` | Edge CDN/WAF setup (`OWN-08`) |
| **PWA** | Implemented | Verified (`/offline`, SW scope, manifest) | Verified | Pending physical mobile install/HTTPS test | Blocked Externally | `public/sw.js`, `manifest.webmanifest` | Staging HTTPS device verification |
| **Customer Accounts** | Implemented | Verified (`phase11-12` + `SEC-002` + delete/anonymize) | Verified | Blocked Externally | Blocked Externally | `src/app/api/account/*` | `OWN-01`, legal retention policy |
| **Authentication** | Implemented | Verified (Argon2id + `SEC-006` + `SEC-020`) | Verified | Blocked Externally | Blocked Externally | `src/app/api/auth/*`, `password.ts` | `OWN-01`, transactional email `OWN-05` |
| **Sessions** | Implemented | Verified (Opaque + `__Host-` + epoch tombstones) | Verified (`live CI Redis 7`) | Multi-replica failover pending | Blocked Externally | `src/lib/auth/session.ts` | `OWN-01`, `OWN-02` |
| **Cookies** | Implemented | Verified (HttpOnly, SameSite, `__Host-` logic) | Verified | Pending real HTTPS reverse proxy test | Blocked Externally | `src/lib/auth/session.ts`, `admin-mfa.ts` | `OWN-08` HTTPS reverse proxy |
| **Catalogue** | Implemented | Verified (`EXPLAIN ANALYZE` + `phase10`/`11`) | Verified | Blocked Externally | Blocked Externally | `src/lib/commerce/product-repository.ts` | `OWN-01` |
| **Search** | Implemented | Verified (`phase11` + E2E Command Menu) | Verified | Blocked Externally | Blocked Externally | `src/app/api/search/route.ts` | `OWN-01` |
| **Wishlist** | Implemented | Verified (E2E + DB FK isolation) | Verified | Blocked Externally | Blocked Externally | `src/app/api/wishlist/route.ts` | `OWN-01` |
| **Cart (Guest + Auth)** | Implemented | Verified (`phase11` + E2E bag drawer) | Verified | Blocked Externally | Blocked Externally | `src/app/api/cart/*`, `useCartStore.ts` | `OWN-01`, `OWN-02` |
| **Checkout** | Implemented | Verified (`SEC-003` + E2E + idempotency) | Verified | Blocked Externally | Blocked Externally | `src/app/api/checkout/*` | `OWN-01`, `OWN-05` |
| **Inventory** | Implemented | Verified (`chk_positive_available` + concurrent reserve + restore + SLA sweep) | Verified | Blocked Externally | Blocked Externally | `supabase/migrations/*`, `outbox-processor.ts` | `OWN-01`, policy sign-off (`120m` TTL) |
| **Discounts** | Implemented | Verified (`consume_discount_atomic` + `SEC-003`) | Verified | Blocked Externally | Blocked Externally | `supabase/migrations/20261210000000*` | `OWN-01` |
| **Orders** | Implemented | Verified (`SEC-018`/`019` cancel + status machine) | Verified | Blocked Externally | Blocked Externally | `src/app/api/orders/*`, `admin/orders/route.ts` | `OWN-01` |
| **Payments** | Boundary Implemented (`LIVE=false`) | Verified (`SEC-004`/`019`/`021` `void_pending` + webhooks) | Verified | Blocked Externally | Blocked Externally | `src/lib/payments/provider.ts`, `webhooks/payment` | `OWN-05` + `OWN-09` (`ZEQUEE_PAYMENTS_APPROVED`) |
| **Refunds** | Implemented (Boundary) | Verified (`phase11-12` + `V10.3-FIN` captured caps + webhook) | Verified | Blocked Externally | Blocked Externally | `admin/orders/route.ts`, `webhooks/payment` | `OWN-05`, refund policy decision |
| **Returns** | Implemented | Verified (`returns:review` + idempotent restock ledger) | Verified | Blocked Externally | Blocked Externally | `orders/[id]/returns/route.ts`, `admin/orders` | Return window policy sign-off |
| **Shipping** | Sandbox Boundary | Verified (`getSandboxShippingQuotes` + order tracking fields) | Verified | Blocked Externally | Blocked Externally | `src/lib/shipping/provider.ts` | `OWN-05` carrier credentials |
| **Email** | Outbox Boundary | Verified (`dispatchOutboxDomainEvent` idempotent consumer) | Verified | Blocked Externally | Blocked Externally | `src/lib/notifications/email.ts` | `OWN-05` Resend/SMTP + DNS SPF/DKIM |
| **Administration** | Implemented | Verified (All 8 roles, 18 permissions, AAL2 TOTP + WebAuthn) | Verified | Staging HTTPS + physical key pending | Blocked Externally | `src/lib/auth/admin-rbac.ts`, `admin/*` | `OWN-01`, `OWN-04` |
| **PostgreSQL** | 14 Migrations Ready | Verified (`PGlite` 14 migrations + `11` functions + `SET LOCAL ROLE`) | Verified (`Vitest`) | Blocked Externally | Blocked Externally | `supabase/migrations/*`, `tests/phase10*` | `OWN-01` |
| **Redis** | Implemented + TLS Guard | Mock Redis local verified (Windows daemon offline) | Verified (**Live CI Redis 7** in `verify`) | Managed TLS/ACL failover pending | Blocked Externally | `src/lib/cache/redis.ts` | `OWN-02` |
| **Storage & Media** | Validator Implemented | Verified (`sharp@0.35.6` decode/EXIF strip/queue/timeout permit retention) | Verified | Private S3 bucket pending | Blocked Externally | `src/lib/storage/media.ts`, `media/validate` | `OWN-03` |
| **Workers** | Implemented | Verified (`SKIP LOCKED` + lease fencing + recovery idempotency + sweeps) | Verified | Multi-node worker kill test pending | Blocked Externally | `src/lib/workers/outbox-processor.ts` | `OWN-01`, `OWN-06` |
| **Security Controls** | Implemented (`V10.5`) | Verified (`100/100` Vitest + `audit` 0 + secrets 0) | Verified (`Semgrep=0`, `Gitleaks=0`, `Trivy=0`, `ZAP PASS`) | Live cloud & external pentest pending | Blocked Externally | `documents/SECURITY_REGISTER.md` | `SEC-009`, `010`, `011`, `015`, `016`, `017`, `022` |
| **CI/CD** | Implemented | Local checks green | Verified (`4/4` jobs green in Run `48787481267`) | Staging CD target pending | Pending branch protections review | `.github/workflows/ci.yml` | Deployment target (`OWN-08`) |
| **Deployment** | Containerized (`Dockerfile`) | Static & app verified (Windows Docker offline) | Verified (Docker build + Argon2id + UID 1001 + Trivy 0) | Staging cluster pending | Blocked Externally | `Dockerfile`, `docker-compose.yml` | `OWN-08` |
| **Monitoring / Logs** | Structured Logs & `/health` | Verified (correlation IDs + slow query logs + metrics route) | Verified | Production SIEM / APM alerting pending | Blocked Externally | `src/lib/observability/logger.ts`, `health/*` | Staging metrics/alert routing (`OWN-08`) |
| **Disaster Recovery** | Runbook Documented | Documentation verified | N/A | Live PITR + Redis restore drill pending | Blocked Externally | `documents/DISASTER_RECOVERY.md` | `OWN-07` |
| **10K Scalability** | Architecture + k6 Script | Separated local Scenarios A–D tested earlier; script preserved | N/A | Staging 10K test pending | Blocked Externally | `tests/load/k6-10k-user-workload.js` | `OWN-06` |
| **Virtual Studio** | Boundary Preserved (Disabled) | Verified (`isCustomerPhotoProcessingEnabled() === false`) | Verified | Independent branch & consent review pending | **Intentionally Disabled** | `documents/VIRTUAL_STUDIO_BOUNDARY.md` | Independent branch & `SEC-015` acceptance |
| **Privacy & Compliance** | Tech Controls Implemented | Verified (`DELETE /api/account` anonymization + revocation) | Verified | Counsel privacy/DPDP/GDPR sign-off pending | Blocked Externally | `documents/SECURITY_REGISTER.md` §7.1 | Legal Counsel Review |
| **Commercial Readiness** | Pre-commercial Boundary | Safe sandbox/dry-run defaults (`ZEQUEE_PAYMENTS_APPROVED=false`) | Verified | Blocked on policies, PSP, carrier, WAF, pentest | **BLOCKED ON EXTERNAL REQUIREMENTS** | This Register (`OAR-ZKQ-2026-V10.5`) | `OWN-01` through `OWN-09` |

---

## 4. FINAL PRODUCTION READINESS VERDICT (SECTION 80)

- **Classification**: **`BLOCKED ON EXTERNAL REQUIREMENTS`** *(Local & CI application security engineering: **COMPLETE**; Commercial Go-Live: **BLOCKED** pending Owner Actions `OWN-01`–`OWN-09` above, live Supabase/Redis/DR verification, 10K staging load proof, commercial provider/legal approvals, and independent third-party penetration testing.)*
