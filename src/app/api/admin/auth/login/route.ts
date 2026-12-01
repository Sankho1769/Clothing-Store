import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withApiPipeline, parseBoundedJsonBody } from "@/lib/api/pipeline";
import { AppApiError } from "@/lib/api/problem";
import { verifyPassword } from "@/lib/auth/password";
import { generateOpaqueToken, hashToken, isSecureTransport } from "@/lib/auth/session";
import { dbQuery } from "@/lib/db/pool";
import { getClientIp, hashIdentifier, writeAuditLog } from "@/lib/security/http";

const adminLoginSchema = z
  .object({
    email: z.string().email().max(120),
    password: z.string().min(1).max(128),
  })
  .strict();

const DUMMY_ARGON2ID_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export const POST = withApiPipeline(
  {
    routeName: "POST /api/admin/auth/login",
    requireCsrf: true,
    privateResponse: true,
    rateLimit: { scope: "admin_login", maxPerWindow: 5, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    const { email, password } = await parseBoundedJsonBody(req, adminLoginSchema);
    const normalizedEmail = email.toLowerCase().trim();

    const adminRes = await dbQuery<{
      id: string;
      email: string;
      password_hash: string;
      role: string;
      mfa_enabled: boolean;
      is_active: boolean;
    }>(
      `SELECT id, email, password_hash, role, mfa_enabled, is_active
       FROM commerce.admin_user
       WHERE email = $1
       LIMIT 1;`,
      [normalizedEmail]
    );

    if (adminRes.rows.length === 0) {
      await verifyPassword(password, DUMMY_ARGON2ID_HASH);
      throw new AppApiError(401, "INVALID_CREDENTIALS", "Invalid credentials");
    }

    const admin = adminRes.rows[0];
    const valid = admin.is_active && (await verifyPassword(password, admin.password_hash));
    if (!valid) {
      await writeAuditLog({
        actorId: admin.id,
        actorRole: "admin",
        action: "ADMIN_LOGIN_FAILED",
        resourceType: "admin_user",
        resourceId: admin.id,
        req,
      }).catch(() => {});
      throw new AppApiError(401, "INVALID_CREDENTIALS", "Invalid credentials");
    }

    const rawToken = generateOpaqueToken("adms");
    const tokenHash = hashToken(rawToken);
    const sessionId = `asid_${crypto.randomBytes(12).toString("hex")}`;
    const idleExpires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const absExpires = new Date(Date.now() + 8 * 3600 * 1000).toISOString();

    await dbQuery(
      `INSERT INTO commerce.admin_session (
         id, admin_id, token_hash, aal, ip_hash, user_agent, idle_expires_at, absolute_expires_at
       ) VALUES ($1, $2, $3, 'aal1', $4, $5, $6, $7);`,
      [
        sessionId,
        admin.id,
        tokenHash,
        hashIdentifier(getClientIp(req)),
        req.headers.get("user-agent")?.slice(0, 255) ?? null,
        idleExpires,
        absExpires,
      ],
      { retryTransient: false }
    );

    await writeAuditLog({
      actorId: admin.id,
      actorRole: "admin",
      action: "ADMIN_PRIMARY_AUTH_PASSED_AWAITING_MFA",
      resourceType: "admin_user",
      resourceId: admin.id,
      req,
    }).catch(() => {});

    const cookieName = isSecureTransport(req) ? "__Host-zequee_admin_session" : "zequee_admin_session";
    const res = NextResponse.json(
      {
        mfaRequired: true,
        aal: "aal1",
        admin: { id: admin.id, email: admin.email, role: admin.role },
      },
      { status: 200 }
    );

    res.cookies.set({
      name: cookieName,
      value: rawToken,
      httpOnly: true,
      secure: isSecureTransport(req),
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 3600,
    });

    return res;
  }
);
