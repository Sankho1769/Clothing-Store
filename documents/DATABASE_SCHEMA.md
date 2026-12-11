# DATABASE DESIGN, DATA DICTIONARY & SECURITY SPECIFICATION
## ZEQUEE — INTERNATIONAL LUXURY FASHION PLATFORM
### Document ID: `DB-ZKQ-2026-V10.5`
### Status: 14 MIGRATIONS AND CHECKSUMS VERIFIED ON LIVE ZEQUEE • ROLE TLS VERIFIED • DIRECT MIGRATION LOGIN / FULL LIVE ACCEPTANCE OPEN
### Last Updated: 2026-12-11

---

## 1. ENTITY-RELATIONSHIP DIAGRAM (MERMAID)

## Live development acceptance evidence (2026-12-11)

- Target: Zequee project `rqnenxraiprrxusgjmmc`, PostgreSQL 17.12. Supabase's migration registry and `commerce.schema_migrations` each contain the same 14 local migrations; all local SHA-256 checksums match deployed records. No migration was reapplied during this verification.
- The deployed schema has 36 `commerce` tables with RLS enabled. The application schema remains inaccessible to `anon` and `authenticated`. Existing migration DDL and deployed functions execute on PostgreSQL 17.12; complete application/query compatibility and restore testing remain pending.
- Three independent TLS hostname-verified transaction-pooler connections were made using the runtime, admin and worker login roles. A separate session-pooler connection as `zequee_app` on port 5432 reported `read committed` isolation and acquired an advisory transaction lock. `zequee_app` and `zequee_worker` were denied prohibited operations with SQLSTATE `42501`; safe permitted operations succeeded. All seven `zequee_*` roles have `NOSUPERUSER NOBYPASSRLS`; app/admin/worker require LOGIN, while catalog-manager, finance, inventory-admin and migrator remain NOLOGIN.
- Direct/session connection tests, full application integration and 36-product seed are pending the owner entering the project database password directly into ignored `.env.local` as `POSTGRES_DIRECT_URL`. Redis remains unconfigured, so `db:verify` does not pass its final stage.

```mermaid
erDiagram
    CUSTOMER ||--o{ CUSTOMER_ADDRESS : has
    CUSTOMER ||--o{ WISHLIST : owns
    CUSTOMER ||--o{ ORDER : places
    CUSTOMER ||--o{ PRODUCT_REVIEW : writes
    
    PRODUCT ||--|{ PRODUCT_VARIANT : has
    PRODUCT ||--o{ PRODUCT_REVIEW : receives
    PRODUCT_VARIANT ||--|| INVENTORY_LEVEL : tracks
    PRODUCT_VARIANT ||--o{ INVENTORY_RESERVATION : reserves
    
    CART ||--o{ CART_ITEM : contains
    PRODUCT_VARIANT ||--o{ CART_ITEM : references
    
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--|| PAYMENT_RECORD : paid_by
    PRODUCT_VARIANT ||--o{ ORDER_ITEM : references
    
    WISHLIST ||--o{ WISHLIST_ITEM : contains
    PRODUCT ||--o{ WISHLIST_ITEM : saves
    
    AUDIT_LOG {
        uuid id PK
        text actor_id
        text actor_role
        text action
        text resource_type
        text resource_id
        timestamptz created_at
    }
    
    IDEMPOTENCY_RECORD {
        uuid id PK
        text idempotency_key UK
        text scope
        int response_status
        timestamptz expires_at
    }
    
    INVENTORY_LEVEL {
        text variant_id PK
        int stocked_quantity
        int reserved_quantity
        int available_quantity
    }
```

---

## 2. ENTITY DATA DICTIONARY (COMMERCE SCHEMA)

All entities reside in the isolated PostgreSQL schema: **`commerce`**.

### 2.1 Table: `commerce.audit_log`
- **Purpose**: Immutable, tamper-evident audit trail for administrative and sensitive customer actions (OWASP ASVS 7.1).
- **Ownership**: `postgres` | **Runtime Role Access**: `zequee_app` (SELECT, INSERT), `zequee_worker` (SELECT, INSERT).
- **Trigger Guard**: Trigger `trg_prevent_audit_log_modification` strictly blocks any `UPDATE` or `DELETE`.

| Column Name | Data Type | Nullable | Default | Constraints & Keys | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PRIMARY KEY** | Unique audit record identifier |
| `actor_id` | `TEXT` | No | None | None | Identifier of user or service invoking action |
| `actor_role` | `TEXT` | No | None | None | Role of actor (`customer`, `admin`, `system`) |
| `action` | `TEXT` | No | None | None | Action verb (`LOGIN`, `ORDER_CREATED`, `PRICE_UPDATE`) |
| `resource_type`| `TEXT` | No | None | None | Target entity (`order`, `customer`, `product`) |
| `resource_id` | `TEXT` | No | None | None | Identifier of affected resource |
| `payload_hash` | `TEXT` | Yes | None | None | SHA-256 hash of mutation payload |
| `ip_address` | `INET` | Yes | None | None | Client IP address for security auditing |
| `user_agent` | `TEXT` | Yes | None | None | Client browser user agent |
| `created_at` | `TIMESTAMPTZ`| No | `NOW()` | None | Timestamp of event creation (immutable) |

### 2.2 Table: `commerce.idempotency_record`
- **Purpose**: Enforces single-execution semantics on payment captures, checkout submissions, and order dispatch.
- **Ownership**: `postgres` | **Runtime Role Access**: `zequee_app` (SELECT, INSERT, UPDATE).

| Column Name | Data Type | Nullable | Default | Constraints & Keys | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PRIMARY KEY** | Unique idempotency row ID |
| `idempotency_key`| `TEXT` | No | None | **UNIQUE** (`key`, `scope`)| Client-supplied unique token (UUID/ULID) |
| `scope` | `TEXT` | No | None | None | Operation boundary (`checkout_submit`, `payment_intent`)|
| `request_hash` | `TEXT` | No | None | None | SHA-256 hash of incoming request payload |
| `response_status`| `INT` | Yes | None | None | Cached HTTP status code for replayed requests |
| `response_body`| `JSONB` | Yes | None | None | Cached JSON response returned on idempotent replay |
| `created_at` | `TIMESTAMPTZ`| No | `NOW()` | None | Creation timestamp |
| `expires_at` | `TIMESTAMPTZ`| No | None | None | Expiration TTL timestamp (default: `NOW() + 24 hours`) |

### 2.3 Table: `commerce.inventory_level`
- **Purpose**: Authoritative stock tracking across garment variants, preventing overselling under flash concurrency.
- **Ownership**: `postgres` | **Runtime Role Access**: `zequee_app` (SELECT, UPDATE via function), `zequee_worker` (SELECT, UPDATE).

| Column Name | Data Type | Nullable | Default | Constraints & Keys | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `variant_id` | `TEXT` | No | None | **PRIMARY KEY** | SKU or variant identifier |
| `stocked_quantity`| `INT` | No | `0` | None | Total physical units in warehouse inventory |
| `reserved_quantity`|`INT` | No | `0` | None | Units actively held in uncompleted checkouts |
| `available_quantity`|`INT` | No | Generated | **CHECK** (`available_quantity >= 0`) | `stocked_quantity - reserved_quantity` (calculated) |
| `updated_at` | `TIMESTAMPTZ`| No | `NOW()` | None | Timestamp of last stock balance change |

### 2.4 Table: `commerce.inventory_reservation`
- **Purpose**: Temporary 15-minute stock holds associated with active checkout carts.
- **Ownership**: `postgres` | **Runtime Role Access**: `zequee_app` (SELECT, INSERT), `zequee_worker` (SELECT, DELETE on expiration).

| Column Name | Data Type | Nullable | Default | Constraints & Keys | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PRIMARY KEY** | Unique reservation record ID |
| `variant_id` | `TEXT` | No | None | **FOREIGN KEY** (`inventory_level`) | Referenced garment variant |
| `reservation_id`| `TEXT` | No | None | **INDEXED** | Customer cart ID or checkout session ID |
| `quantity` | `INT` | No | None | **CHECK** (`quantity > 0`) | Number of units held |
| `created_at` | `TIMESTAMPTZ`| No | `NOW()` | None | Hold initiation timestamp |
| `expires_at` | `TIMESTAMPTZ`| No | None | **INDEXED** | Hold expiration threshold (`created_at + TTL`) |

### 2.5 Table: `commerce.product_review`
- **Purpose**: Moderated customer feedback ensuring fabricated reviews or fake ratings never reach public pages.
- **Ownership**: `postgres` | **Runtime Role Access**: Public read for `approved` status only; `zequee_app` full access.

| Column Name | Data Type | Nullable | Default | Constraints & Keys | Description |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `UUID` | No | `gen_random_uuid()` | **PRIMARY KEY** | Unique review ID |
| `product_id` | `TEXT` | No | None | **INDEXED** | Reviewed garment product ID |
| `customer_id` | `TEXT` | No | None | None | Author customer identifier |
| `order_id` | `TEXT` | Yes | None | None | Associated order ID (for verified purchase badges)|
| `rating` | `SMALLINT` | No | None | **CHECK** (`rating BETWEEN 1 AND 5`) | 1 to 5 star rating |
| `title` | `TEXT` | No | None | None | Review headline |
| `review_body` | `TEXT` | No | None | None | Full review commentary |
| `status` | `TEXT` | No | `'pending_moderation'`| **CHECK** in `('pending_moderation', 'approved', 'rejected')` | Moderation lifecycle state |
| `created_at` | `TIMESTAMPTZ`| No | `NOW()` | None | Submission timestamp |

---

## 3. TRANSACTIONAL FUNCTIONS & CONCURRENCY CONTROLS

### 3.1 Function: `commerce.reserve_inventory_atomic`
Performs atomic row-locked inventory reservation preventing race conditions under high concurrent demand:
```sql
CREATE OR REPLACE FUNCTION commerce.reserve_inventory_atomic(
    p_variant_id TEXT,
    p_reservation_id TEXT,
    p_quantity INT,
    p_ttl_minutes INT DEFAULT 15
)
RETURNS BOOLEAN AS $$
DECLARE
    v_available INT;
BEGIN
    -- Acquire exclusive row lock on targeted variant
    SELECT (stocked_quantity - reserved_quantity) INTO v_available
    FROM commerce.inventory_level
    WHERE variant_id = p_variant_id
    FOR UPDATE;

    IF NOT FOUND OR v_available < p_quantity THEN
        RETURN FALSE; -- Insufficient inventory, reject reservation atomically
    END IF;

    -- Increment reserved balance
    UPDATE commerce.inventory_level
    SET reserved_quantity = reserved_quantity + p_quantity,
        updated_at = NOW()
    WHERE variant_id = p_variant_id;

    -- Create reservation record with expiration TTL
    INSERT INTO commerce.inventory_reservation (
        variant_id, reservation_id, quantity, expires_at
    ) VALUES (
        p_variant_id, p_reservation_id, p_quantity, NOW() + (p_ttl_minutes || ' minutes')::INTERVAL
    );

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 4. DATABASE ROLES & SECURITY PERMISSIONS MATRIX

| PostgreSQL Role | Primary Responsibility | Schema Grants | Table Permissions | Function Execution |
| :--- | :--- | :--- | :--- | :--- |
| **`postgres` / `service_role`** | Superuser / Cloud Administration | ALL | ALL | ALL |
| **`zequee_migrator`** | Schema migrations (DDL) | ALL | ALL | ALL |
| **`zequee_app`** | Customer-facing runtime | USAGE | `SELECT` on catalogue & inventory; DML on customer/cart/order; `INSERT` on `audit_log` | `EXECUTE` (`SECURITY DEFINER`) |
| **`zequee_catalog_manager`** | Catalogue administration | USAGE | DML on `department`, `category`, `collection`, `product*` | None |
| **`zequee_inventory_admin`** | Stock level administration | USAGE | `SELECT`/`INSERT`/`UPDATE` on `inventory_level` | None |
| **`zequee_admin_auth`** | Admin auth & audit review | USAGE | `admin_user`, `audit_log` | None |
| **`zequee_finance`** | Financial reconciliation | USAGE | `payment_record`, `payment_webhook_event`, `idempotency_record`, `"order"` | None |
| **`zequee_worker`** | Background expiration worker | USAGE | `audit_log`, `inventory_reservation`, `inventory_level` | `release_expired_reservations` |
| **`anon` / `authenticated`** | Public PostgREST clients | **REVOKED (DENY ALL)** | **DENY ALL** | **DENY ALL** |

---

## 5. MIGRATION HISTORY & ORDERING

### Live Supabase Verification (2026-12-11)

The 14 migrations in this document were applied in timestamp order to the active `Zequee` project (`rqnenxraiprrxusgjmmc`, PostgreSQL 17.12). The Supabase migration registry contains all 14 entries, and `commerce.schema_migrations` contains all 14 local SHA-256 checksums. Live inspection found 36 commerce tables with RLS enabled, no `USAGE`/`CREATE` on `commerce` for `anon` or `authenticated`, and 10 `SECURITY DEFINER` functions with `search_path=commerce, pg_catalog` and no execute for those public roles. The four `zequee_*` roles are present as `NOLOGIN`, non-superuser and `NOBYPASSRLS`. No demo product rows exist yet. Direct application TLS, hostname/CA verification, role login isolation, and the repository live integration suite remain pending owner configuration of credentials and CA.

1. **`20261130000000_init_commerce_schema.sql`** ([file link](../supabase/migrations/20261130000000_init_commerce_schema.sql)):
   - Initializes `commerce` schema and least-privilege roles (`zequee_app`, `zequee_migrator`, `zequee_worker`).
   - Provisions `audit_log`, `idempotency_record`, `inventory_level`, `inventory_reservation`, `wishlist`, `wishlist_item`, `product_review`, `newsletter_subscriber`.
   - Attaches `audit_log_tamper_guard` trigger and `commerce.reserve_inventory_atomic` / `release_expired_reservations` functions.
2. **`20261201000000_zequee_core_commerce.sql`** ([file link](../supabase/migrations/20261201000000_zequee_core_commerce.sql)):
   - Provisions `schema_migrations` tracking table.
   - Provisions relational catalogue (`department`, `category`, `collection`, `product` with `is_demo_catalogue`, `product_color`, `product_image`, `product_variant` with `is_sample_inventory`).
   - Provisions customer identity (`customer`, hashed `customer_session`, single-use `auth_token`, `customer_address`, `admin_user`), persistent carts (`cart`, `cart_item`), authoritative orders (`"order"`, `order_item`), payment boundaries (`payment_record`, `payment_webhook_event`), and DB `rate_limit_bucket`.
   - Provisions transactional functions `commerce.commit_inventory_reservation`, `commerce.release_cart_reservation`, and `commerce.check_rate_limit`, plus RLS grants for `zequee_app` and `zequee_worker` while keeping `anon`/`authenticated` blocked.
3. **`20261201010000_product_sort_order.sql`** ([file link](../supabase/migrations/20261201010000_product_sort_order.sql)):
   - Adds deterministic editorial `sort_order` column and partial index on `commerce.product`.
4. **`20261201020000_security_hardening_roles_search_path.sql`** ([file link](../supabase/migrations/20261201020000_security_hardening_roles_search_path.sql)):
   - Locks `SET search_path = commerce, pg_catalog` and `SECURITY DEFINER` on all operational functions.
   - Separates database grants across `zequee_app`, `zequee_catalog_manager`, `zequee_inventory_admin`, `zequee_admin_auth`, `zequee_finance`, and `zequee_worker`, revoking catalogue/stock mutations from `zequee_app`.
   - Enforces `ALTER DEFAULT PRIVILEGES` lockdown for future objects.
5. **`20261201030000_sessions_outbox_idempotency.sql`** ([file link](../supabase/migrations/20261201030000_sessions_outbox_idempotency.sql)):
   - Enhances `commerce.customer_session` with `idle_expires_at`, `absolute_expires_at`, `last_active_at`, `session_version`, `aal`, `auth_time`, and `device_label`.
   - Creates `commerce.admin_session`, upgrades `commerce.idempotency_record` with `actor_id` + `state` + `uq_idempotency_actor_key_scope`, and provisions `commerce.outbox_event`.
6. **`20261201040000_mfa_replay_recovery_session_epoch.sql`** ([file link](../supabase/migrations/20261201040000_mfa_replay_recovery_session_epoch.sql)):
   - Adds monotonic `session_epoch`, TOTP replay guard (`last_used_totp_step`), MFA lockout columns, `commerce.admin_recovery_code`, and `commerce.outbox_event` `lease_token`/`locked_by`.
7. **`20261203000000_finalize_role_permissions_and_rls_hygiene.sql`** ([file link](../supabase/migrations/20261203000000_finalize_role_permissions_and_rls_hygiene.sql)):
   - Enforces `NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS` on all `zequee_*` roles, completes `commerce.admin_recovery_code` RLS policies, removes stale broad policies on read-only catalogue tables, and re-locks `PUBLIC` function `EXECUTE` + `SECURITY DEFINER SET search_path = commerce, pg_catalog`.
8. **`20261203010000_orders_returns_discounts_inventory_ledger.sql`** ([file link](../supabase/migrations/20261203010000_orders_returns_discounts_inventory_ledger.sql)):
   - Adds `fulfillment_status`, `carrier`, `tracking_number`, `cancelled_at`, `delivered_at` on `commerce."order"`, `preferences` + deletion tracking on `commerce.customer`, expanded 8-role RBAC check on `commerce.admin_user`, `commerce.discount_code`, `commerce.return_request`, and `commerce.inventory_movement` with isolated RLS grants.
9. **`20261203020000_admin_taxonomy_variants_sizecharts_customers.sql`** ([file link](../supabase/migrations/20261203020000_admin_taxonomy_variants_sizecharts_customers.sql)):
   - Adds `size_chart` JSONB column on `commerce.product` and expands `zequee_admin_auth` scoped grants & RLS policies across `category`, `collection`, `product_color`, `product_image`, `product_variant`, `inventory_level`, `customer`, and `customer_session`.
10. **`20261203030000_refund_lifecycle_stages_and_restock_guard.sql`** ([file link](../supabase/migrations/20261203030000_refund_lifecycle_stages_and_restock_guard.sql)):
   - Separates refund lifecycle states (`requested`, `approved`, `received`, `refund_submitted`, `refunded`, `refund_failed`, `rejected`), adds idempotent `restocked_at` guard & `provider_refund_id` on `commerce.return_request`, adds `refund_pending_cents` allocation tracking on `commerce.payment_record`, and ensures orders are marked `refunded` only after signed provider webhook confirmation.
11. **`20261210000000_security_audit_privileges_and_definer_functions.sql`** ([file link](../supabase/migrations/20261210000000_security_audit_privileges_and_definer_functions.sql)):
   - Adds administrative login lockout columns (`failed_login_attempts`, `locked_until` on `commerce.admin_user`), idempotent `restocked_on_cancel_at` guard on `commerce."order"`, grants `INSERT` on `commerce.outbox_event` to `zequee_admin_auth`, and adds `SECURITY DEFINER SET search_path = commerce, pg_catalog` functions `commerce.consume_discount_atomic` and `commerce.restore_order_inventory_atomic` (locked from `PUBLIC`/`anon`/`authenticated`).
12. **`20261210010000_expire_unpaid_pending_orders_sweep.sql`** ([file link](../supabase/migrations/20261210010000_expire_unpaid_pending_orders_sweep.sql)):
   - Extends `payment_record_status_check` and adds `commerce.expire_unpaid_pending_orders(INT)` (`SECURITY DEFINER SET search_path = commerce, pg_catalog`, `EXECUTE` granted strictly to `zequee_worker`), skipping active/unresolved payment intents at the 30-minute window.
13. **`20261210020000_admin_webauthn_fido2.sql`** ([file link](../supabase/migrations/20261210020000_admin_webauthn_fido2.sql)):
   - Provisions `commerce.admin_webauthn_credential` and `commerce.admin_webauthn_challenge` with `FORCE ROW LEVEL SECURITY` scoped exclusively to `zequee_admin_auth`.
14. **`20261210030000_v104_void_pending_reconcile_and_webauthn_cose.sql`** ([file link](../supabase/migrations/20261210030000_v104_void_pending_reconcile_and_webauthn_cose.sql)):
   - Adds `'void_pending'` and `'reconciliation_required'` to `payment_record_status_check`, adds native COSE storage (`public_key_cose_b64`, `device_type`, `backed_up`) for `@simplewebauthn/server`, and provisions `commerce.expire_stale_unresolved_orders(INT)` (`120m` hard SLA) and `commerce.record_payment_recovery_dispatch(...)` (`EXECUTE` granted strictly to `zequee_worker`).
   - All **14 migrations** and **11 `commerce` functions** verified locally on `@electric-sql/pglite` (`tests/phase10-preconnection-safety.test.ts` + `tests/security-penetration-audit.test.ts` including real `SET LOCAL ROLE` checks); live remote Supabase execution remains blocked pending authorized `.env.local` credentials and `.certs/prod-ca-2021.crt` (`OWN-01`).

## Current Live Zequee Status (2026-12-11)

PostgreSQL 17.12 has 15 unique migration prefixes and 29 registry rows; 14 timestamp keys have matching full-filename aliases from the first runner attempt. The fixed runner, verifier and application migrator canonicalize versions and reject checksum conflicts. The Storage migration created two buckets. Live catalogue: 36 products, 320 variants, 108 images, 9 categories. Customer, order, payment and outbox counts are zero. Bootstrap TLS and migration/runtime/admin/worker identity checks pass. No migration history was deleted.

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

### Live verifier recheck — 2026-12-11

The official Supabase connector supplied the current public publishable key to ignored `.env.local`. A fresh bootstrap check validated the existing project's direct/session-pooler TLS hostname and custom CA, 15/15 migration history identities and checksums (0 pending), and 36 persisted demonstration products. A fresh full verifier validated TLS plus the direct migration, runtime, admin-auth and worker identities; the three application identities are non-superuser and `NOBYPASSRLS`. It then stopped because Redis is not configured. No schema, migration, catalogue, or Storage object was changed during these checks. The server-only Supabase secret is still absent; Storage API synthetic authorization tests remain blocked.
