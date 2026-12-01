import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import {
  clearSessionCookie,
  extractRawSessionToken,
  resolveCustomerFromRequest,
  revokeCustomerSession,
} from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/http";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/auth/logout",
    requireCsrf: true,
    privateResponse: true,
  },
  async (req: NextRequest) => {
    const rawToken = extractRawSessionToken(req);
    if (rawToken) {
      const customer = await resolveCustomerFromRequest(req, { authoritative: true }).catch(() => null);
      await revokeCustomerSession(rawToken).catch(() => {});
      if (customer) {
        await writeAuditLog({
          actorId: customer.id,
          actorRole: "customer",
          action: "LOGOUT",
          resourceType: "customer_session",
          resourceId: customer.sessionId,
          req,
        }).catch(() => {});
      }
    }

    const response = NextResponse.json({ message: "Logged out successfully" }, { status: 200 });
    clearSessionCookie(response, req);
    return response;
  }
);
