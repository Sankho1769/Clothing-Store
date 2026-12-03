import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { requireAdminSession } from "@/lib/auth/admin-mfa";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

/**
 * Privileged administrative outbox inspection endpoint.
 * Strictly requires AAL2 (primary auth + verified TOTP MFA); AAL1 sessions receive 403.
 */
export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/outbox",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_outbox_read", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminSession(req, { minAal: "aal2" });

    const stats = await dbQuery<{ status: string; count: string }>(
      `SELECT status, COUNT(*)::text AS count
       FROM commerce.outbox_event
       GROUP BY status;`,
      [],
      { role: "admin" }
    );

    return NextResponse.json(
      {
        adminId: admin.adminId,
        aal: admin.aal,
        summary: Object.fromEntries(stats.rows.map((r) => [r.status, Number(r.count)])),
      },
      { status: 200 }
    );
  }
);
