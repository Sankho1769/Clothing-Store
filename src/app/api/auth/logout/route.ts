import { NextRequest, NextResponse } from "next/server";
import {
  CUSTOMER_SESSION_COOKIE,
  clearSessionCookie,
  resolveCustomerFromRequest,
  revokeCustomerSession,
} from "@/lib/auth/session";
import {
  csrfForbiddenResponse,
  verifyAllowedOrigin,
  writeAuditLog,
} from "@/lib/security/http";

export async function POST(req: NextRequest) {
  if (!verifyAllowedOrigin(req)) return csrfForbiddenResponse();

  const rawToken = req.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (rawToken) {
    const customer = await resolveCustomerFromRequest(req).catch(() => null);
    await revokeCustomerSession(rawToken).catch(() => {});
    if (customer) {
      await writeAuditLog({
        actorId: customer.id,
        actorRole: "customer",
        action: "LOGOUT",
        resourceType: "customer_session",
        resourceId: customer.id,
        req,
      }).catch(() => {});
    }
  }

  const response = NextResponse.json({ message: "Logged out successfully" }, { status: 200 });
  clearSessionCookie(response, req);
  return response;
}
