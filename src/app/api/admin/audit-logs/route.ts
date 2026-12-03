import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/audit-logs",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_audit_read", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "audit:read");
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || "40") || 40));

    const res = await dbQuery<{
      id: string;
      actor_id: string;
      actor_role: string;
      action: string;
      resource_type: string;
      resource_id: string;
      created_at: string;
    }>(
      `SELECT id, actor_id, actor_role, action, resource_type, resource_id, created_at
       FROM commerce.audit_log
       ORDER BY created_at DESC
       LIMIT $1;`,
      [limit],
      { role: "admin" }
    );

    return NextResponse.json({ auditLogs: res.rows }, { status: 200 });
  }
);
