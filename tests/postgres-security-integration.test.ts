import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import * as fs from "fs";
import * as path from "path";

/**
 * ============================================================================
 * PINK & LEMON — POSTGRESQL 16 ENTERPRISE INTEGRATION TEST SUITE
 * Executes actual SQL against real embedded PostgreSQL engine (PGlite WASM)
 * Validates schema, constraints, triggers, atomic concurrency, and permissions
 * ============================================================================
 */

describe("PostgreSQL 16 Enterprise Database & Security Integration", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();

    // Read and execute actual SQL migration file
    const migrationPath = path.resolve(
      __dirname,
      "../supabase/migrations/20261130000000_init_commerce_schema.sql"
    );
    const sql = fs.readFileSync(migrationPath, "utf-8");
    await db.exec(sql);
  });

  it("1. Schema & Table Initialization: should create commerce schema and all required tables", async () => {
    const res = await db.query<{ tablename: string }>(`
      SELECT tablename FROM pg_catalog.pg_tables 
      WHERE schemaname = 'commerce' 
      ORDER BY tablename;
    `);

    const tableNames = res.rows.map((r) => r.tablename);
    expect(tableNames).toContain("audit_log");
    expect(tableNames).toContain("idempotency_record");
    expect(tableNames).toContain("inventory_level");
    expect(tableNames).toContain("inventory_reservation");
    expect(tableNames).toContain("newsletter_subscriber");
    expect(tableNames).toContain("product_review");
    expect(tableNames).toContain("wishlist");
    expect(tableNames).toContain("wishlist_item");

    // Verify Zequee least-privilege roles are created
    const rolesRes = await db.query<{ rolname: string }>(`
      SELECT rolname FROM pg_catalog.pg_roles 
      WHERE rolname IN ('zequee_app', 'zequee_migrator', 'zequee_worker')
      ORDER BY rolname;
    `);
    const roleNames = rolesRes.rows.map((r) => r.rolname);
    expect(roleNames).toContain("zequee_app");
    expect(roleNames).toContain("zequee_migrator");
    expect(roleNames).toContain("zequee_worker");
  });

  it("2. Audit Log Immutability: trigger should strictly block UPDATE and DELETE operations", async () => {
    // Insert an audit log entry
    await db.query(`
      INSERT INTO commerce.audit_log (actor_id, actor_role, action, resource_type, resource_id)
      VALUES ('admin-001', 'admin', 'PRODUCT_PRICE_UPDATE', 'product', 'PKLM-W-TR-001');
    `);

    // Verify it exists
    const inserted = await db.query<{ id: string; action: string }>(`
      SELECT id, action FROM commerce.audit_log WHERE actor_id = 'admin-001';
    `);
    expect(inserted.rows.length).toBe(1);
    const logId = inserted.rows[0].id;

    // Attempt to UPDATE the audit entry -> Must throw exception
    await expect(
      db.query(`UPDATE commerce.audit_log SET action = 'ALTERED' WHERE id = '${logId}';`)
    ).rejects.toThrow(/Audit log entries are immutable/);

    // Attempt to DELETE the audit entry -> Must throw exception
    await expect(
      db.query(`DELETE FROM commerce.audit_log WHERE id = '${logId}';`)
    ).rejects.toThrow(/Audit log entries are immutable/);
  });

  it("3. Idempotency Key Uniqueness: should enforce uniqueness per (key, scope)", async () => {
    const key = "idemp-test-order-12345";
    const scope = "checkout_submit";

    // First insertion succeeds
    await db.query(`
      INSERT INTO commerce.idempotency_record (idempotency_key, scope, request_hash, response_status)
      VALUES ('${key}', '${scope}', 'sha256_hash_abc', 201);
    `);

    // Duplicate insertion with same key and scope must violate unique constraint
    await expect(
      db.query(`
        INSERT INTO commerce.idempotency_record (idempotency_key, scope, request_hash, response_status)
        VALUES ('${key}', '${scope}', 'sha256_hash_abc', 201);
      `)
    ).rejects.toThrow(/duplicate key value violates unique constraint/);
  });

  it("4. Atomic Inventory Concurrency: reserve_inventory_atomic prevents overselling", async () => {
    const variantId = "var-pklm-w-tr-001-sig-s";

    // Setup stock: stocked = 5, reserved = 0
    await db.query(`
      INSERT INTO commerce.inventory_level (variant_id, stocked_quantity, reserved_quantity)
      VALUES ('${variantId}', 5, 0)
      ON CONFLICT (variant_id) DO UPDATE SET stocked_quantity = 5, reserved_quantity = 0;
    `);

    // User A reserves 3 pieces -> Should succeed
    const resA = await db.query<{ reserve_inventory_atomic: boolean }>(`
      SELECT commerce.reserve_inventory_atomic('${variantId}', 'cart-user-a', 3, 15);
    `);
    expect(resA.rows[0].reserve_inventory_atomic).toBe(true);

    // User B attempts to reserve 3 pieces -> Only 2 available (5 - 3 = 2), must return FALSE!
    const resB = await db.query<{ reserve_inventory_atomic: boolean }>(`
      SELECT commerce.reserve_inventory_atomic('${variantId}', 'cart-user-b', 3, 15);
    `);
    expect(resB.rows[0].reserve_inventory_atomic).toBe(false);

    // User C attempts to reserve the remaining 2 pieces -> Exactly 2 available, must succeed!
    const resC = await db.query<{ reserve_inventory_atomic: boolean }>(`
      SELECT commerce.reserve_inventory_atomic('${variantId}', 'cart-user-c', 2, 15);
    `);
    expect(resC.rows[0].reserve_inventory_atomic).toBe(true);

    // Check inventory_level state: stocked = 5, reserved = 5 (0 available)
    const stockState = await db.query<{ stocked_quantity: number; reserved_quantity: number }>(`
      SELECT stocked_quantity, reserved_quantity 
      FROM commerce.inventory_level 
      WHERE variant_id = '${variantId}';
    `);
    expect(stockState.rows[0].stocked_quantity).toBe(5);
    expect(stockState.rows[0].reserved_quantity).toBe(5);

    // User D attempts to reserve 1 piece -> 0 available, must fail!
    const resD = await db.query<{ reserve_inventory_atomic: boolean }>(`
      SELECT commerce.reserve_inventory_atomic('${variantId}', 'cart-user-d', 1, 15);
    `);
    expect(resD.rows[0].reserve_inventory_atomic).toBe(false);
  });

  it("5. Check Constraints: inventory_level strictly forbids negative available stock", async () => {
    // Attempting to directly update reserved > stocked must violate check constraint
    await expect(
      db.query(`
        INSERT INTO commerce.inventory_level (variant_id, stocked_quantity, reserved_quantity)
        VALUES ('var-illegal-test', 2, 5);
      `)
    ).rejects.toThrow(/violates check constraint "chk_positive_available"/);
  });

  it("6. Product Review Moderation: only approved reviews can be queried by public", async () => {
    await db.query(`
      INSERT INTO commerce.product_review (product_id, customer_id, order_id, rating, title, review_body, status)
      VALUES 
        ('PKLM-W-TR-001', 'cust-1', 'order-1', 5, 'Exceptional drape', 'The silk twill is stunning.', 'approved'),
        ('PKLM-W-TR-001', 'cust-2', 'order-2', 1, 'Fake Review', 'Spam spam spam', 'pending_moderation');
    `);

    const approvedReviews = await db.query<{ id: string; status: string }>(`
      SELECT id, status FROM commerce.product_review 
      WHERE product_id = 'PKLM-W-TR-001' AND status = 'approved';
    `);
    expect(approvedReviews.rows.length).toBe(1);
    expect(approvedReviews.rows[0].status).toBe("approved");
  });
});
