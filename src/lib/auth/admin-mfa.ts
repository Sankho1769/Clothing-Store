import crypto from "crypto";
import { NextRequest } from "next/server";
import { dbQuery } from "@/lib/db/pool";
import { AppApiError } from "@/lib/api/problem";
import { assertValidRuntimeSecret, isRuntimeProduction } from "@/lib/security/env";
import { hashToken } from "./session";

/**
 * ============================================================================
 * ZEQUEE — ADMINISTRATIVE RFC 6238 TOTP MFA, AES-256-GCM & AAL2 GUARD
 * - Standard HMAC-SHA1 6-digit TOTP with +-1 step (30s) clock-skew tolerance
 * - Returns exact matched TOTP step so callers block same-step replay atomically
 * - AES-256-GCM envelope encryption (`enc:v1:<iv>:<tag>:<ciphertext>`) for secrets
 * - Single-use recovery codes (HMAC-SHA256 hashed)
 * - Note: TOTP mitigates credential-only attacks but is NOT phishing-resistant
 *   (WebAuthn / FIDO2 passkeys remain recommended for future Phase 12 elevation).
 * ============================================================================
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function deriveMfaAesKey(): Buffer {
  const configured =
    process.env.ADMIN_MFA_ENCRYPTION_KEY ||
    process.env.COOKIE_SECRET ||
    process.env.JWT_SECRET;
  const raw = isRuntimeProduction()
    ? assertValidRuntimeSecret(configured, "ADMIN_MFA_ENCRYPTION_KEY", 16)
    : configured || "zequee-local-dev-mfa-key-material-32bytes";
  if (!raw || raw.length < 16) {
    throw new Error("ADMIN_MFA_ENCRYPTION_KEY (or COOKIE_SECRET) must be at least 16 characters.");
  }
  return crypto.createHash("sha256").update(`zequee-admin-mfa-v1:${raw}`).digest();
}

export function generateTotpBase32Secret(byteLength = 20): string {
  const buf = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < buf.length; i++) {
    const byte = buf[i];
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function encryptTotpSecret(plainBase32: string): string {
  const key = deriveMfaAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  const encrypted = Buffer.concat([cipher.update(plainBase32.trim(), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptTotpSecret(stored: string): string {
  if (!stored.startsWith("enc:v1:")) {
    // Allow legacy plaintext test fixtures only in non-production
    if (process.env.NODE_ENV === "production") {
      throw new Error("Unencrypted TOTP secrets are forbidden in production.");
    }
    return stored;
  }
  const parts = stored.split(":");
  if (parts.length !== 5) {
    throw new Error("Malformed encrypted TOTP secret payload.");
  }
  const key = deriveMfaAesKey();
  const iv = Buffer.from(parts[2], "hex");
  const tag = Buffer.from(parts[3], "hex");
  if (tag.length !== 16) {
    throw new Error("Invalid AES-256-GCM authentication tag length.");
  }
  const ciphertext = Buffer.from(parts[4], "hex");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secretBase32: string, unixTimeSeconds?: number): string {
  const secretBuf = base32Decode(secretBase32);
  const step = Math.floor((unixTimeSeconds ?? Math.floor(Date.now() / 1000)) / 30);
  const msg = Buffer.alloc(8);
  msg.writeUInt32BE(Math.floor(step / 0x100000000), 0);
  msg.writeUInt32BE(step >>> 0, 4);

  const hmac = crypto.createHmac("sha1", secretBuf).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binCode % 1_000_000).padStart(6, "0");
}

/**
 * Verifies a 6-digit TOTP code against +-1 step tolerance and returns the exact
 * matched 30-second time step so callers can enforce atomic replay prevention.
 */
export function verifyTotpStep(
  secretBase32: string,
  submittedCode: string,
  unixTimeSeconds?: number
): number | null {
  const clean = submittedCode.trim();
  if (!/^\d{6}$/.test(clean)) return null;

  const nowSec = unixTimeSeconds ?? Math.floor(Date.now() / 1000);
  const currentStep = Math.floor(nowSec / 30);
  for (const driftSteps of [-1, 0, 1]) {
    const candidateStep = currentStep + driftSteps;
    const expected = generateTotpCode(secretBase32, candidateStep * 30);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(clean))) {
      return candidateStep;
    }
  }
  return null;
}

export function verifyTotpCode(
  secretBase32: string,
  submittedCode: string,
  unixTimeSeconds?: number
): boolean {
  return verifyTotpStep(secretBase32, submittedCode, unixTimeSeconds) !== null;
}

export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const partA = crypto.randomBytes(3).toString("hex").toUpperCase();
    const partB = crypto.randomBytes(3).toString("hex").toUpperCase();
    codes.push(`ZKQ-${partA}-${partB}`);
  }
  return codes;
}

export function hashRecoveryCode(code: string): string {
  const configured =
    process.env.ADMIN_MFA_ENCRYPTION_KEY ||
    process.env.JWT_SECRET;
  const pepper = isRuntimeProduction()
    ? assertValidRuntimeSecret(configured, "ADMIN_MFA_ENCRYPTION_KEY", 16)
    : configured || "zequee-recovery-pepper";
  const normalized = code.trim().toUpperCase();
  return crypto.createHmac("sha256", pepper).update(normalized).digest("hex");
}

export interface AuthenticatedAdmin {
  adminId: string;
  sessionId: string;
  email: string;
  role: string;
  aal: "aal1" | "aal2";
}

/**
 * Authoritatively resolves an administrative session directly from PostgreSQL
 * (never trusts Redis cache for admin RBAC or AAL state) and enforces minAal.
 */
export async function requireAdminSession(
  req: NextRequest,
  options: { minAal: "aal1" | "aal2" }
): Promise<AuthenticatedAdmin> {
  const rawToken =
    req.cookies.get("__Host-zequee_admin_session")?.value ||
    req.cookies.get("zequee_admin_session")?.value;

  if (!rawToken || !rawToken.startsWith("adms_")) {
    throw new AppApiError(401, "UNAUTHORIZED", "Administrative authentication required");
  }

  const tokenHash = hashToken(rawToken);
  const res = await dbQuery<{
    session_id: string;
    admin_id: string;
    email: string;
    role: string;
    aal: "aal1" | "aal2";
    is_active: boolean;
  }>(
    `SELECT s.id AS session_id, a.id AS admin_id, a.email, a.role, s.aal, a.is_active
     FROM commerce.admin_session s
     JOIN commerce.admin_user a ON a.id = s.admin_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.idle_expires_at > NOW()
       AND s.absolute_expires_at > NOW()
     LIMIT 1;`,
    [tokenHash],
    { role: "admin" }
  );

  if (res.rows.length === 0 || !res.rows[0].is_active) {
    throw new AppApiError(401, "SESSION_EXPIRED", "Administrative session invalid or revoked");
  }

  const row = res.rows[0];
  if (options.minAal === "aal2" && row.aal !== "aal2") {
    throw new AppApiError(
      403,
      "MFA_REQUIRED",
      "AAL2 multi-factor verification required for this administrative operation"
    );
  }

  return {
    adminId: row.admin_id,
    sessionId: row.session_id,
    email: row.email,
    role: row.role,
    aal: row.aal,
  };
}
