import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline, getAdmissionStats } from "@/lib/api/pipeline";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { dbQuery, getPgPoolStats } from "@/lib/db/pool";
import { Metrics } from "@/lib/observability/logger";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/overview",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_overview", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const admin = await requireAdminPermission(req, "overview:read");

    const [ordersSummary, lowStockRes, returnsSummary, outboxSummary] = await Promise.all([
      dbQuery<{
        total_orders: string;
        paid_revenue_cents: string;
        pending_orders: string;
        cancelled_orders: string;
      }>(
        `SELECT COUNT(*)::text AS total_orders,
                COALESCE(SUM(CASE WHEN status IN ('paid', 'fulfilled') THEN total_usd_cents ELSE 0 END), 0)::text AS paid_revenue_cents,
                COUNT(*) FILTER (WHERE status IN ('pending_payment', 'authorized'))::text AS pending_orders,
                COUNT(*) FILTER (WHERE status = 'cancelled')::text AS cancelled_orders
         FROM commerce."order";`,
        [],
        { role: "admin" }
      ),
      dbQuery<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM commerce.inventory_level
         WHERE (stocked_quantity - reserved_quantity) <= 3;`,
        [],
        { role: "admin" }
      ),
      dbQuery<{ pending_returns: string }>(
        `SELECT COUNT(*) FILTER (WHERE status = 'requested')::text AS pending_returns
         FROM commerce.return_request;`,
        [],
        { role: "admin" }
      ),
      dbQuery<{ pending: string; dead_letter: string }>(
        `SELECT COUNT(*) FILTER (WHERE status IN ('pending', 'processing'))::text AS pending,
                COUNT(*) FILTER (WHERE status = 'dead_letter')::text AS dead_letter
         FROM commerce.outbox_event;`,
        [],
        { role: "admin" }
      ),
    ]);

    const ord = ordersSummary.rows[0];
    return NextResponse.json(
      {
        admin: { id: admin.adminId, email: admin.email, role: admin.role, aal: admin.aal },
        overview: {
          totalOrders: Number(ord?.total_orders ?? "0"),
          paidRevenueUsdCents: Number(ord?.paid_revenue_cents ?? "0"),
          pendingOrders: Number(ord?.pending_orders ?? "0"),
          cancelledOrders: Number(ord?.cancelled_orders ?? "0"),
          lowStockVariantsCount: Number(lowStockRes.rows[0]?.count ?? "0"),
          pendingReturnRequests: Number(returnsSummary.rows[0]?.pending_returns ?? "0"),
          outboxPending: Number(outboxSummary.rows[0]?.pending ?? "0"),
          outboxDeadLetter: Number(outboxSummary.rows[0]?.dead_letter ?? "0"),
        },
        system: {
          dbPool: getPgPoolStats(),
          admission: getAdmissionStats(),
          telemetry: Metrics.snapshot(),
        },
      },
      { status: 200 }
    );
  }
);
