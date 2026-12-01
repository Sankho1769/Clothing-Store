import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import {
  clearSessionCookie,
  resolveCustomerFromRequest,
  revokeAllCustomerSessions,
} from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/http";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/auth/logout-all",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "auth_logout_all", maxPerWindow: 10, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const customer = await resolveCustomerFromRequest(req, { authoritative: true });
    if (!customer) {
      throw new AppApiError(401, "UNAUTHORIZED", "Authentication required");
    }

    const revokedCount = await revokeAllCustomerSessions(customer.id);
    await writeAuditLog({
      actorId: customer.id,
      actorRole: "customer",
      action: "LOGOUT_ALL_DEVICES",
      resourceType: "customer_session",
      resourceId: customer.id,
      payload: { revokedCount },
      req,
    }).catch(() => {});

    const res = NextResponse.json(
      { message: "All active sessions revoked", revokedCount },
      { status: 200 }
    );
    clearSessionCookie(res, req);
    return res;
  }
);
