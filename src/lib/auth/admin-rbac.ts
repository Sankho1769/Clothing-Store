import { NextRequest } from "next/server";
import { AppApiError } from "@/lib/api/problem";
import { requireAdminSession, type AuthenticatedAdmin } from "./admin-mfa";

export type AdminRole =
  | "super_admin"
  | "merchandiser"
  | "inventory_manager"
  | "order_manager"
  | "support_agent"
  | "fulfillment_operator"
  | "finance_operator"
  | "read_only_auditor";

export type AdminPermission =
  | "overview:read"
  | "catalog:read"
  | "catalog:write"
  | "inventory:read"
  | "inventory:write"
  | "orders:read"
  | "orders:fulfill"
  | "orders:refund"
  | "returns:review"
  | "customers:read"
  | "customers:write"
  | "discounts:read"
  | "discounts:write"
  | "staff:read"
  | "staff:write"
  | "audit:read"
  | "metrics:read"
  | "media:validate";

const ROLE_PERMISSIONS: Record<AdminRole, Set<AdminPermission>> = {
  super_admin: new Set<AdminPermission>([
    "overview:read",
    "catalog:read",
    "catalog:write",
    "inventory:read",
    "inventory:write",
    "orders:read",
    "orders:fulfill",
    "orders:refund",
    "returns:review",
    "customers:read",
    "customers:write",
    "discounts:read",
    "discounts:write",
    "staff:read",
    "staff:write",
    "audit:read",
    "metrics:read",
    "media:validate",
  ]),
  merchandiser: new Set<AdminPermission>([
    "overview:read",
    "catalog:read",
    "catalog:write",
    "inventory:read",
    "discounts:read",
    "discounts:write",
    "media:validate",
  ]),
  inventory_manager: new Set<AdminPermission>([
    "overview:read",
    "catalog:read",
    "inventory:read",
    "inventory:write",
  ]),
  order_manager: new Set<AdminPermission>([
    "overview:read",
    "orders:read",
    "orders:fulfill",
    "returns:review",
    "customers:read",
  ]),
  fulfillment_operator: new Set<AdminPermission>([
    "overview:read",
    "orders:read",
    "orders:fulfill",
    "inventory:read",
  ]),
  support_agent: new Set<AdminPermission>([
    "overview:read",
    "orders:read",
    "returns:review",
    "customers:read",
    "customers:write",
  ]),
  finance_operator: new Set<AdminPermission>([
    "overview:read",
    "orders:read",
    "orders:refund",
    "returns:review",
    "discounts:read",
    "audit:read",
  ]),
  read_only_auditor: new Set<AdminPermission>([
    "overview:read",
    "catalog:read",
    "inventory:read",
    "orders:read",
    "customers:read",
    "discounts:read",
    "staff:read",
    "audit:read",
    "metrics:read",
  ]),
};

export function hasAdminPermission(role: string, permission: AdminPermission): boolean {
  const perms = ROLE_PERMISSIONS[role as AdminRole];
  return Boolean(perms && perms.has(permission));
}

export async function requireAdminPermission(
  req: NextRequest,
  permission: AdminPermission
): Promise<AuthenticatedAdmin> {
  const admin = await requireAdminSession(req, { minAal: "aal2" });
  if (!hasAdminPermission(admin.role, permission)) {
    throw new AppApiError(
      403,
      "FORBIDDEN_ADMIN_PERMISSION",
      `Role "${admin.role}" lacks required permission "${permission}"`
    );
  }
  return admin;
}
