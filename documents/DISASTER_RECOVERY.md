# ZEQUEE — BACKUPS, DISASTER RECOVERY & ZERO-DOWNTIME OPERATIONS RUNBOOK

> Proposed Operational Targets: **RPO ≤ 15 minutes**, **RTO ≤ 60 minutes**  
> **Verification Status**: Runbook procedures documented; live Supabase PITR and backup restoration drill **remain unverified** until authorized live infrastructure is provisioned.

---

## 1. Zero-Downtime Deployment Protocol

1. **Pre-Deploy Schema Gate (Expand-Contract)**:
   - Execute `npm run db:verify:bootstrap` (`POSTGRES_DIRECT_URL` port `5432`, `verify-full`).
   - Run `npm run db:migrate` (acquires `pg_advisory_lock(90210, 10001)` before reading `commerce.schema_migrations` so concurrent CI/CD deploys cannot race).
   - Never drop columns or mutate existing migration files in-place during rolling updates; deploy backward-compatible additive schemas first.
2. **Readiness & Graceful Connection Draining**:
   - Load balancers probe `GET /api/health` (liveness) and `GET /api/health/ready` (`SELECT 1` DB readiness).
   - Send `SIGTERM` cleanly so active HTTP requests complete, [`shutdownDatabasePools()`](file:///c:/Users/SHUBHAM/Desktop/Clothing%20Store/src/lib/db/pool.ts) ends `pg` pools, and [`startOutboxWorker().stop()`](file:///c:/Users/SHUBHAM/Desktop/Clothing%20Store/src/lib/workers/outbox-processor.ts) drains the active batch before terminating.

---

## 2. Backup & Point-In-Time Recovery (PITR) Verification

1. **PostgreSQL (`commerce` schema)**:
   - Managed Supabase continuous WAL archiving + daily snapshot backups must be verified on staging before launch.
   - Restore validation procedure (staging only — never run against production):
     1. Restore snapshot/PITR to an isolated staging database branch.
     2. Confirm `SELECT COUNT(*) FROM commerce.schema_migrations;` and checksum integrity via `npm run db:verify:bootstrap`.
     3. Verify `SELECT COUNT(*) FROM commerce.product;`, latest rows in `commerce."order"`, `commerce.audit_log`, and `commerce.inventory_level` invariant (`stocked_quantity - reserved_quantity >= 0`).
2. **Redis Ephemeral Failure & Restart Recovery**:
   - Redis is non-authoritative for orders, payments, inventory, or admin RBAC.
   - Customer session acceleration uses `60s` caches protected by monotonic `session_epoch` and revocation tombstones; after Redis restart, customer sessions fall through seamlessly to PostgreSQL (`commerce.customer_session`).
   - AOF persistence (`--appendonly yes`) preserves rate-limit windows and revocation tombstones across planned restarts.

---

## 3. Secret & Credential Rotation Procedure

1. Rotate `POSTGRES_POOLER_URL`, `POSTGRES_ADMIN_URL`, `POSTGRES_WORKER_URL` passwords per identity independently without downtime using rolling environment updates.
2. Rotate `JWT_SECRET` / `COOKIE_SECRET` / `ADMIN_MFA_ENCRYPTION_KEY`:
   - For customer session emergencies, increment `commerce.customer.session_epoch` or set Redis `zequee:custrev:<customerId>` tombstones cleanly via `revokeAllCustomerSessions`.
   - Re-encrypt `commerce.admin_user.totp_secret_encrypted` during scheduled maintenance if rotating `ADMIN_MFA_ENCRYPTION_KEY`.
