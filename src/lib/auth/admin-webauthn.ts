import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { NextRequest } from "next/server";
import { verifyAllowedHost } from "@/lib/security/http";

/**
 * ============================================================================
 * ZEQUEE — PHISHING-RESISTANT ADMIN WEBAUTHN / FIDO2 ENGINE (SEC-011 V10.4)
 * - Backed by maintained, independently reviewed `@simplewebauthn/server`
 * - Enforces Host allowlist (`verifyAllowedHost`) before deriving RP ID / Origin
 * - Requires mandatory User Verification (`UV`) & User Presence (`UP`)
 * - Enforces explicit monotonic `signCount` anti-clone verification in addition
 *   to `@simplewebauthn/server` cryptographic verification
 * - Preserves TOTP MFA + hashed recovery codes intact (zero downgrade)
 * ============================================================================
 */

export const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const SUPPORTED_COSE_ALGS = [-7, -257] as const; // ES256, RS256

export type WebAuthnTransport = AuthenticatorTransport;

export function toBase64Url(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf).toString("base64url");
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const b = Buffer.from(value, "base64url");
  const ab = new ArrayBuffer(b.byteLength);
  const view = new Uint8Array(ab);
  view.set(b);
  return view;
}

export function resolveWebAuthnRpAndOrigin(req: NextRequest): {
  rpId: string;
  expectedOrigin: string;
} {
  const configuredOrigin =
    process.env.WEBAUTHN_ORIGIN?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();

  let expectedOrigin: string;
  if (configuredOrigin) {
    try {
      expectedOrigin = new URL(configuredOrigin).origin;
    } catch {
      expectedOrigin = "https://zequee.fashion";
    }
  } else if (verifyAllowedHost(req)) {
    const hostHeader = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim();
    const hostname = hostHeader.split(":")[0].toLowerCase();
    const protoHeader = (req.headers.get("x-forwarded-proto") || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
    const proto = protoHeader || (isLocal ? "http" : "https");
    expectedOrigin = hostHeader
      ? `${proto}://${hostHeader}`
      : process.env.NODE_ENV === "production"
        ? "https://zequee.fashion"
        : "http://localhost:3000";
  } else {
    throw new Error("UNTRUSTED_WEBAUTHN_HOST");
  }

  const originHostname = new URL(expectedOrigin).hostname.toLowerCase();
  const rpId = (process.env.WEBAUTHN_RP_ID?.trim() || originHostname).toLowerCase();

  return { rpId, expectedOrigin };
}

export async function createAdminRegistrationOptions(params: {
  adminId: string;
  email: string;
  rpId: string;
  excludeCredentials: { id: string; transports?: string[] }[];
}) {
  return generateRegistrationOptions({
    rpName: "Zequee Maison Admin",
    rpID: params.rpId,
    userID: new Uint8Array(Buffer.from(params.adminId, "utf8")),
    userName: params.email,
    userDisplayName: params.email,
    timeout: 120000,
    attestationType: "none",
    supportedAlgorithmIDs: [...SUPPORTED_COSE_ALGS],
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "required",
    },
    excludeCredentials: params.excludeCredentials.map((c) => ({
      id: c.id,
      transports: (c.transports ?? []) as AuthenticatorTransport[],
    })),
  });
}

export async function createAdminAuthenticationOptions(params: {
  rpId: string;
  allowCredentials: { id: string; transports?: string[] }[];
}) {
  return generateAuthenticationOptions({
    rpID: params.rpId,
    timeout: 120000,
    userVerification: "required",
    allowCredentials: params.allowCredentials.map((c) => ({
      id: c.id,
      transports: (c.transports ?? []) as AuthenticatorTransport[],
    })),
  });
}

export async function verifyAdminWebAuthnRegistration(params: {
  response: RegistrationResponseJSON;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
}): Promise<
  | {
      ok: true;
      credentialIdB64Url: string;
      publicKeyCoseB64: string;
      coseAlg: -7 | -257;
      signCount: number;
      aaguid: string;
      deviceType: string;
      backedUp: boolean;
    }
  | { ok: false; code: string; reason: string }
> {
  try {
    const verification = await verifyRegistrationResponse({
      response: params.response,
      expectedChallenge: params.expectedChallenge,
      expectedOrigin: params.expectedOrigin,
      expectedRPID: params.expectedRpId,
      requireUserPresence: true,
      requireUserVerification: true,
      supportedAlgorithmIDs: [...SUPPORTED_COSE_ALGS],
    });

    if (!verification.verified || !verification.registrationInfo) {
      return {
        ok: false,
        code: "WEBAUTHN_VERIFICATION_FAILED",
        reason: "WebAuthn registration verification failed",
      };
    }

    const info = verification.registrationInfo;
    if (!info.userVerified) {
      return {
        ok: false,
        code: "WEBAUTHN_UV_REQUIRED",
        reason: "Hardware authenticator user verification (UV) is required for admin MFA",
      };
    }

    const publicKeyCoseB64 = toBase64Url(info.credential.publicKey);
    const algParam = params.response.response.publicKeyAlgorithm;
    const coseAlg: -7 | -257 = algParam === -257 ? -257 : -7;

    return {
      ok: true,
      credentialIdB64Url: info.credential.id,
      publicKeyCoseB64,
      coseAlg,
      signCount: info.credential.counter,
      aaguid: info.aaguid,
      deviceType: info.credentialDeviceType,
      backedUp: info.credentialBackedUp,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid WebAuthn registration response";
    const code = message.toLowerCase().includes("origin")
      ? "WEBAUTHN_ORIGIN_MISMATCH"
      : message.toLowerCase().includes("rpid") || message.toLowerCase().includes("rp id")
        ? "WEBAUTHN_RPID_MISMATCH"
        : message.toLowerCase().includes("challenge")
          ? "WEBAUTHN_CHALLENGE_MISMATCH"
          : message.toLowerCase().includes("user verification")
            ? "WEBAUTHN_UV_REQUIRED"
            : "WEBAUTHN_INVALID_ATTESTATION";
    return { ok: false, code, reason: message };
  }
}

export async function verifyAdminWebAuthnAssertion(params: {
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
  credentialIdB64Url: string;
  storedPublicKeyCoseB64: string;
  storedSignCount: number;
  transports?: string[];
}): Promise<{ ok: true; nextSignCount: number } | { ok: false; code: string; reason: string }> {
  try {
    const verification = await verifyAuthenticationResponse({
      response: params.response,
      expectedChallenge: params.expectedChallenge,
      expectedOrigin: params.expectedOrigin,
      expectedRPID: params.expectedRpId,
      requireUserVerification: true,
      credential: {
        id: params.credentialIdB64Url,
        publicKey: fromBase64Url(params.storedPublicKeyCoseB64),
        counter: params.storedSignCount,
        transports: (params.transports ?? []) as AuthenticatorTransport[],
      },
    });

    if (!verification.verified) {
      return {
        ok: false,
        code: "WEBAUTHN_INVALID_SIGNATURE",
        reason: "WebAuthn cryptographic assertion failed",
      };
    }

    const { newCounter, userVerified } = verification.authenticationInfo;
    if (!userVerified) {
      return {
        ok: false,
        code: "WEBAUTHN_UV_REQUIRED",
        reason: "User verification (UV) required for admin MFA",
      };
    }

    if ((params.storedSignCount > 0 || newCounter > 0) && newCounter <= params.storedSignCount) {
      return {
        ok: false,
        code: "WEBAUTHN_CLONED_AUTHENTICATOR",
        reason: "Authenticator signature counter did not advance (possible cloned key)",
      };
    }

    return { ok: true, nextSignCount: newCounter };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid WebAuthn assertion";
    const lower = message.toLowerCase();
    const code = lower.includes("counter")
      ? "WEBAUTHN_CLONED_AUTHENTICATOR"
      : lower.includes("origin")
        ? "WEBAUTHN_ORIGIN_MISMATCH"
        : lower.includes("rpid") || lower.includes("rp id")
          ? "WEBAUTHN_RPID_MISMATCH"
          : lower.includes("challenge")
            ? "WEBAUTHN_CHALLENGE_MISMATCH"
            : lower.includes("user verification")
              ? "WEBAUTHN_UV_REQUIRED"
              : "WEBAUTHN_INVALID_SIGNATURE";
    return { ok: false, code, reason: message };
  }
}
