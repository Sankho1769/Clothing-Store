export const ZEQUEE_OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "Zequee International Luxury Fashion Commerce API",
    version: "1.1.0",
    description:
      "Authoritative Next.js Server API backed by PostgreSQL (commerce schema) and optional Redis.",
  },
  servers: [{ url: "/" }],
  paths: {
    "/api/openapi.json": {
      get: {
        summary: "OpenAPI 3.1 API Specification",
        responses: { "200": { description: "OpenAPI document" } },
      },
    },
    "/api/health": {
      get: {
        summary: "Public Liveness Check",
        responses: { "200": { description: "Service alive" } },
      },
    },
    "/api/health/ready": {
      get: {
        summary: "Database Readiness Check",
        responses: {
          "200": { description: "Database connection ready" },
          "503": { description: "Database unavailable" },
        },
      },
    },
    "/api/products": {
      get: {
        summary: "List Published Products",
        parameters: [
          { name: "department", in: "query", schema: { type: "string", enum: ["women", "men", "kids"] } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["featured", "price-asc", "price-desc", "newest"] } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          { name: "summary", in: "query", schema: { type: "string", enum: ["true", "false"] } },
        ],
        responses: { "200": { description: "Paginated products" }, "304": { description: "ETag cache hit" } },
      },
    },
    "/api/products/{slug}": {
      get: {
        summary: "Get Single Product by Slug",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Product detail" }, "404": { description: "Not found" } },
      },
    },
    "/api/search": {
      get: {
        summary: "Compact Typo-Tolerant Product Search",
        parameters: [{ name: "q", in: "query", schema: { type: "string", maxLength: 80 } }],
        responses: { "200": { description: "Ranked compact product matches" } },
      },
    },
    "/api/auth/register": { post: { summary: "Register Customer (Argon2id)", responses: { "201": { description: "Created" } } } },
    "/api/auth/login": { post: { summary: "Customer Login & Session Rotation", responses: { "200": { description: "Authenticated" } } } },
    "/api/auth/logout": { post: { summary: "Revoke Current Session", responses: { "200": { description: "Logged out" } } } },
    "/api/auth/logout-all": { post: { summary: "Revoke All Customer Sessions", responses: { "200": { description: "All sessions revoked" } } } },
    "/api/auth/sessions": {
      get: { summary: "List Active Customer Sessions", responses: { "200": { description: "Session list" } } },
      delete: { summary: "Revoke Specific Device Session", responses: { "200": { description: "Revoked" } } },
    },
    "/api/auth/session": { get: { summary: "Inspect Active Session", responses: { "200": { description: "Session state" } } } },
    "/api/auth/verify-email": { post: { summary: "Verify Single-Use Email Token", responses: { "200": { description: "Verified" } } } },
    "/api/auth/password-reset": { post: { summary: "Request or Confirm Password Reset", responses: { "200": { description: "Processed" } } } },
    "/api/admin/auth/login": { post: { summary: "Admin Primary Login (AAL1)", responses: { "200": { description: "MFA required" } } } },
    "/api/admin/auth/mfa": { post: { summary: "Admin TOTP MFA Verification (AAL2)", responses: { "200": { description: "AAL2 granted" } } } },
    "/api/admin/auth/mfa/enroll": { post: { summary: "Admin TOTP MFA Enrollment & Recovery Code Generation", responses: { "200": { description: "Enrolled or secret issued" } } } },
    "/api/admin/auth/logout": { post: { summary: "Admin Session Revocation", responses: { "200": { description: "Logged out" } } } },
    "/api/account": {
      get: { summary: "Authenticated Customer Orders & Addresses", responses: { "200": { description: "Customer data" } } },
      post: { summary: "Save Customer Delivery Address", responses: { "201": { description: "Address saved" } } },
      patch: { summary: "Update Profile & Preferences", responses: { "200": { description: "Profile updated" } } },
      delete: { summary: "Anonymize & Delete Customer Account", responses: { "200": { description: "Deleted" } } },
    },
    "/api/account/addresses/{id}": {
      patch: { summary: "Update or Set Default Address", responses: { "200": { description: "Updated" } } },
      delete: { summary: "Delete Owned Address", responses: { "200": { description: "Deleted" } } },
    },
    "/api/orders/{id}": {
      get: { summary: "Get Customer Order Detail & Return Requests", responses: { "200": { description: "Order detail" } } },
    },
    "/api/orders/{id}/cancel": {
      post: { summary: "Cancel Pre-Shipment Order & Release Inventory", responses: { "200": { description: "Cancelled" }, "409": { description: "Not cancellable" } } },
    },
    "/api/orders/{id}/returns": {
      post: { summary: "Submit Bounded Return Request", responses: { "201": { description: "Return requested" }, "409": { description: "Ineligible or exceeds total" } } },
    },
    "/api/shipping/quotes": {
      get: { summary: "Provider-Independent Sandbox Shipping Quotes", responses: { "200": { description: "Quotes" } } },
    },
    "/api/admin/overview": { get: { summary: "Admin Overview Metrics (AAL2)", responses: { "200": { description: "Overview" } } } },
    "/api/admin/products": {
      get: { summary: "Paginated Admin Catalogue Listing (AAL2)", responses: { "200": { description: "Products" } } },
      post: { summary: "Create Product, Variants & Initial Stock (AAL2)", responses: { "201": { description: "Created" } } },
      patch: { summary: "Update Product Status/Size Chart/Price & Emit Outbox Event (AAL2)", responses: { "200": { description: "Updated" } } },
    },
    "/api/admin/taxonomy": {
      get: { summary: "List Departments, Categories & Collections (AAL2)", responses: { "200": { description: "Taxonomy" } } },
      post: { summary: "Create Category or Collection (AAL2)", responses: { "201": { description: "Created" } } },
    },
    "/api/admin/variants": {
      post: { summary: "Create SKU Variant & Stock Level (AAL2)", responses: { "201": { description: "Created" } } },
      patch: { summary: "Update Variant Price Override (AAL2)", responses: { "200": { description: "Updated" } } },
    },
    "/api/admin/customers": {
      get: { summary: "Paginated Customer Directory (AAL2)", responses: { "200": { description: "Customers" } } },
      patch: { summary: "Suspend/Reactivate Customer & Revoke Sessions (AAL2)", responses: { "200": { description: "Updated" } } },
    },
    "/api/admin/discounts": {
      get: { summary: "List Promotional Discount Codes (AAL2)", responses: { "200": { description: "Discounts" } } },
      post: { summary: "Create Promotional Discount Code (AAL2)", responses: { "201": { description: "Created" } } },
      patch: { summary: "Activate/Deactivate or Update Discount Cap (AAL2)", responses: { "200": { description: "Updated" } } },
    },
    "/api/admin/staff": {
      get: { summary: "List Administrative Staff & Roles (AAL2)", responses: { "200": { description: "Staff" } } },
      patch: { summary: "Update Staff Role & Revoke Admin Sessions (AAL2)", responses: { "200": { description: "Updated" } } },
    },
    "/api/admin/inventory": {
      get: { summary: "SKU Stock Levels & Recent Movements (AAL2)", responses: { "200": { description: "Inventory" } } },
      post: { summary: "Atomic SKU Inventory Adjustment & Ledger Entry (AAL2)", responses: { "200": { description: "Adjusted" }, "409": { description: "Below reserved" } } },
    },
    "/api/admin/orders": {
      get: { summary: "Paginated Admin Orders & Returns (AAL2)", responses: { "200": { description: "Orders" } } },
      patch: { summary: "Validated Order/Fulfillment/Return Transition (AAL2)", responses: { "200": { description: "Updated" }, "409": { description: "Invalid transition" } } },
    },
    "/api/admin/audit-logs": { get: { summary: "Immutable Audit Stream (AAL2)", responses: { "200": { description: "Audit logs" } } } },
    "/api/admin/metrics": { get: { summary: "Admin Pool, Admission & Redis Telemetry (AAL2)", responses: { "200": { description: "Metrics" } } } },
    "/api/admin/outbox": { get: { summary: "Admin Transactional Outbox Summary (AAL2)", responses: { "200": { description: "Outbox summary" } } } },
    "/api/admin/media/validate": { post: { summary: "Magic-Byte Media Upload Validator (AAL2)", responses: { "200": { description: "Valid" }, "400": { description: "Invalid image" } } } },
    "/api/cart": {
      get: { summary: "Get Active Persistent Cart", responses: { "200": { description: "Cart DTO" } } },
      patch: { summary: "Update Cart Region or Promo", responses: { "200": { description: "Updated cart" } } },
    },
    "/api/cart/items": {
      post: { summary: "Add Item with Server Stock Check", responses: { "200": { description: "Updated cart" } } },
      patch: { summary: "Update Line Quantity", responses: { "200": { description: "Updated cart" } } },
      delete: { summary: "Remove Cart Line Item", responses: { "200": { description: "Updated cart" } } },
    },
    "/api/wishlist": {
      get: { summary: "Get Customer Wishlist IDs", responses: { "200": { description: "Wishlist IDs" } } },
      post: { summary: "Save Product to Wishlist", responses: { "200": { description: "Updated wishlist" } } },
      delete: { summary: "Remove Product from Wishlist", responses: { "200": { description: "Updated wishlist" } } },
    },
    "/api/checkout/reserve": {
      post: { summary: "Acquire Atomic Inventory Reservation", responses: { "200": { description: "Reserved" }, "409": { description: "Insufficient stock" } } },
      delete: { summary: "Release Own Cart Reservation", responses: { "200": { description: "Released" } } },
    },
    "/api/checkout/orders": {
      post: { summary: "Idempotent Server-Authoritative Order Creation + Outbox", responses: { "201": { description: "Order created" }, "409": { description: "Stock or idempotency conflict" } } },
    },
    "/api/payments/intent": {
      post: { summary: "Create Server-Authoritative Payment Boundary Intent", responses: { "200": { description: "Boundary response" } } },
    },
    "/api/webhooks/payment": {
      post: { summary: "Signed HMAC Payment Webhook Reconciliation", responses: { "200": { description: "Accepted or duplicate ignored" } } },
    },
  },
} as const;
