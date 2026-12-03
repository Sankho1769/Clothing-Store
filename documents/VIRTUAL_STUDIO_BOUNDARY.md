# ZEQUEE VIRTUAL STUDIO — ARCHITECTURAL INTEGRATION BOUNDARY

> Status: **Integration Boundary Reserved (Feature Implementation Deferred)**  
> Last Updated: 2026-12-03  
> Prerequisite Baseline: Phase 10.0 Infrastructure Bootstrap Gate (`commerce` schema isolated, server-managed customer sessions, separated database roles).

---

## 1. Non-Negotiable Isolation Principles

Zequee Virtual Studio is developed independently and **must never** degrade or compete with synchronous flagship commerce traffic (catalog browsing, cart reservations, checkout commits, authentication, MFA, or webhook ingestion).

1. **Zero Synchronous AI Inference in Commerce Paths**: `/api/v1/products`, `/api/v1/cart`, `/api/v1/checkout`, `/api/v1/auth/*`, and webhooks must never await model inference, media transcoding, or external GPU calls.
2. **Independent Capacity & Queues**: Virtual Studio jobs use dedicated queues (e.g., Redis key namespace `studio:queue:*` or dedicated broker/worker nodes) and independent worker processes, completely isolated from HTTP lane limits (`LANE_LIMIT_*`), `PG_POOL_MAX`, and `commerce.outbox_event`.
3. **Separate Database Identity**: Virtual Studio workers connect with a dedicated least-privilege PostgreSQL role (e.g., `zequee_studio_worker`) scoped to a `studio` schema (`USAGE` + DML on `studio.*` tables only), with zero write privileges on `commerce.*`.

---

## 2. Reserved Boundaries

| Domain | Reserved Boundary | Constraints |
| :--- | :--- | :--- |
| **Customer Authentication** | Reuse `requireCustomerSession` (`commerce.customer_session` via `__Host-zequee_session` opaque SHA-256 cookie) | Validate customer identity & `session_epoch`; never issue alternate static tokens or weaken revocation/idle/absolute limits. |
| **Private Image Storage** | Private object-storage bucket/prefix (`studio-private/<customer_id>/<asset_id>`) | Strict private ACLs, server-validated MIME/magic-bytes & size bounds, short-lived signed upload/view URLs only, zero PostgreSQL `bytea` blobs. |
| **Durable AI Job Metadata** | Dedicated `studio.generation_job` & `studio.customer_asset` tables (future migration) | Track `id`, `customer_id`, `source_asset_id`, `status`, `idempotency_key`, `attempt_count`, `lease_token`, `created_at`, `expires_at`; strict RLS per role. |
| **Isolated AI Workers** | Dedicated off-thread/containerized workers pulling from `studio` queues | Enforce lease fencing + per-customer concurrency/rate quotas independent of `zequee_worker` (`outbox-processor.ts`). |
| **Consent & Image Deletion** | Explicit timestamped customer consent flag before asset processing + hard delete API/TTL sweep | Deleting a customer photo or revoking consent must purge both `studio` DB metadata and underlying object-storage objects cleanly. |

---

## 3. Coordination & Safety Gate

- Virtual Studio schema additions require coordinated versioned SQL migrations (`supabase/migrations/`) following `commerce.schema_migrations` advisory-lock checks (`pg_advisory_lock`).
- Live AI image generation remains **disabled in production** until consent, private storage lifecycle, quota isolation, and abuse controls are independently verified and approved.
