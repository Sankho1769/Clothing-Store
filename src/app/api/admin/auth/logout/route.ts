import { NextRequest, NextResponse } from "next/server";
import { withApiPipeline } from "@/lib/api/pipeline";
import { hashToken, isSecureTransport } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/logout",
    requireCsrf: true,
    privateResponse: true,
  },
  async (req: NextRequest) => {
    const rawToken =
      req.cookies.get("__Host-zequee_admin_session")?.value ||
      req.cookies.get("zequee_admin_session")?.value;
    if (rawToken) {
      await dbQuery(
        `UPDATE commerce.admin_session SET revoked_at = NOW() WHERE token_hash = $1;`,
        [hashToken(rawToken)],
        { retryTransient: false, role: "admin" }
      ).catch(() => {});
    }

    const res = NextResponse.json({ message: "Admin logged out" }, { status: 200 });
    for (const name of ["zequee_admin_session", "__Host-zequee_admin_session"]) {
      res.cookies.set({
        name,
        value: "",
        httpOnly: true,
        secure: name.startsWith("__Host-") ? true : isSecureTransport(req),
        sameSite: "strict",
        path: "/",
        maxAge: 0,
      });
    }
    return res;
  }
);
