import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withApiPipeline, parseBoundedJsonBody } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { resolveCustomerFromRequest } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/auth/sessions",
    privateResponse: true,
    rateLimit: { scope: "auth_sessions_list", maxPerWindow: 30, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const res = await dbQuery<{
      id: string;
      aal: string;
      user_agent: string | null;
      last_active_at: string;
      idle_expires_at: string;
      absolute_expires_at: string;
      created_at: string;
    }>(
      `SELECT id, aal, user_agent, last_active_at, idle_expires_at, absolute_expires_at, created_at
       FROM commerce.customer_session
       WHERE customer_id = $1
         AND revoked_at IS NULL
         AND idle_expires_at > NOW()
         AND absolute_expires_at > NOW()
       ORDER BY last_active_at DESC
       LIMIT 20;`,
      [customer.id]
    );

    return NextResponse.json(
      {
        currentSessionId: customer.sessionId,
        sessions: res.rows.map((s) => ({
          id: s.id,
          isCurrent: s.id === customer.sessionId,
          aal: s.aal,
          userAgent: s.user_agent,
          lastActiveAt: s.last_active_at,
          idleExpiresAt: s.idle_expires_at,
          absoluteExpiresAt: s.absolute_expires_at,
          createdAt: s.created_at,
        })),
      },
      { status: 200 }
    );
  }
);

const revokeOneSchema = z
  .object({
    sessionId: z.string().min(6).max(64),
  })
  .strict();

export const DELETE = withApiPipeline(
  {
    routeName: "DELETE /api/auth/sessions",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "auth_sessions_revoke", maxPerWindow: 20, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const { sessionId } = await parseBoundedJsonBody(req, revokeOneSchema);
    const updated = await dbQuery(
      `UPDATE commerce.customer_session
       SET revoked_at = NOW()
       WHERE id = $1 AND customer_id = $2 AND revoked_at IS NULL;`,
      [sessionId, customer.id],
      { retryTransient: false }
    );

    return NextResponse.json(
      { revoked: updated.rowCount > 0, sessionId },
      { status: 200 }
    );
  }
);
