import crypto from "crypto";
import { NextRequest } from "next/server";

/**
 * ============================================================================
 * ZEQUEE — PHISHING-RESISTANT ADMIN WEBAUTHN / FIDO2 ENGINE (SEC-011)
 * - Deterministic RFC 8949 CBOR + COSE (ES256 / RS256) public key parsing
 * - Strict RP ID hash (`SHA-256(rpId)`), exact Origin check, single-use
 *   5-minute challenge consumption, mandatory User Presence (UP) &
 *   User Verification (UV), and signCount rollback/clone rejection
 * - Coexists cleanly with existing TOTP MFA + recovery codes (zero downgrade)
 * ============================================================================
 */

export const WEBAUTHN_CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const SUPPORTED_COSE_ALGS = [-7, -257] as const; // ES256, RS256

export function toBase64Url(buf: Buffer): string {
  return buf.toString("base64url");
}

export function fromBase64Url(value: string): Buffer {
  return Buffer.from(value, "base64url");
}

export function resolveWebAuthnRpAndOrigin(req: NextRequest): {
  rpId: string;
  expectedOrigin: string;
} {
  const configuredOrigin = process.env.WEBAUTHN_ORIGIN?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const hostHeader = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").trim();
  const hostname = hostHeader.split(":")[0].toLowerCase();

  let expectedOrigin: string;
  if (configuredOrigin) {
    try {
      const parsed = new URL(configuredOrigin);
      expectedOrigin = parsed.origin;
    } catch {
      expectedOrigin = "https://zequee.fashion";
    }
  } else if (hostname) {
    const protoHeader = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
    const proto = protoHeader || (isLocal ? "http" : "https");
    expectedOrigin = `${proto}://${hostHeader}`;
  } else {
    expectedOrigin = process.env.NODE_ENV === "production" ? "https://zequee.fashion" : "http://localhost:3000";
  }

  const originHostname = new URL(expectedOrigin).hostname.toLowerCase();
  const rpId = (process.env.WEBAUTHN_RP_ID?.trim() || originHostname).toLowerCase();

  return { rpId, expectedOrigin };
}

type CborValue = number | string | Buffer | boolean | null | CborValue[] | Map<number | string, CborValue>;

function readCborArg(buf: Buffer, offset: number, additionalInfo: number): { arg: number; next: number } {
  if (additionalInfo < 24) return { arg: additionalInfo, next: offset };
  if (additionalInfo === 24) {
    if (offset + 1 > buf.length) throw new Error("Truncated CBOR uint8");
    return { arg: buf.readUInt8(offset), next: offset + 1 };
  }
  if (additionalInfo === 25) {
    if (offset + 2 > buf.length) throw new Error("Truncated CBOR uint16");
    return { arg: buf.readUInt16BE(offset), next: offset + 2 };
  }
  if (additionalInfo === 26) {
    if (offset + 4 > buf.length) throw new Error("Truncated CBOR uint32");
    return { arg: buf.readUInt32BE(offset), next: offset + 4 };
  }
  throw new Error(`Unsupported CBOR length encoding: ${additionalInfo}`);
}

export function decodeCborItem(buf: Buffer, startOffset = 0, depth = 0): { value: CborValue; next: number } {
  if (depth > 8) throw new Error("CBOR nesting limit exceeded");
  if (startOffset >= buf.length) throw new Error("Unexpected end of CBOR input");

  const initial = buf[startOffset];
  const majorType = initial >> 5;
  const additional = initial & 0x1f;
  const { arg, next } = readCborArg(buf, startOffset + 1, additional);

  switch (majorType) {
    case 0: // unsigned int
      return { value: arg, next };
    case 1: // negative int
      return { value: -1 - arg, next };
    case 2: { // byte string
      if (next + arg > buf.length) throw new Error("Truncated CBOR bytes");
      return { value: buf.subarray(next, next + arg), next: next + arg };
    }
    case 3: { // text string
      if (next + arg > buf.length) throw new Error("Truncated CBOR text");
      return { value: buf.subarray(next, next + arg).toString("utf8"), next: next + arg };
    }
    case 4: { // array
      const arr: CborValue[] = [];
      let cur = next;
      for (let i = 0; i < arg; i++) {
        const item = decodeCborItem(buf, cur, depth + 1);
        arr.push(item.value);
        cur = item.next;
      }
      return { value: arr, next: cur };
    }
    case 5: { // map
      const map = new Map<number | string, CborValue>();
      let cur = next;
      for (let i = 0; i < arg; i++) {
        const k = decodeCborItem(buf, cur, depth + 1);
        const v = decodeCborItem(buf, k.next, depth + 1);
        if (typeof k.value !== "number" && typeof k.value !== "string") {
          throw new Error("Unsupported CBOR map key type");
        }
        map.set(k.value, v.value);
        cur = v.next;
      }
      return { value: map, next: cur };
    }
    case 7: { // simple / bool / null
      if (additional === 20) return { value: false, next };
      if (additional === 21) return { value: true, next };
      if (additional === 22) return { value: null, next };
      throw new Error(`Unsupported CBOR simple value: ${additional}`);
    }
    default:
      throw new Error(`Unsupported CBOR major type: ${majorType}`);
  }
}

function coseMapToSpkiDer(coseMap: Map<number | string, CborValue>): {
  spkiDerB64: string;
  coseAlg: -7 | -257;
} {
  const kty = coseMap.get(1);
  const alg = coseMap.get(3);

  if (kty === 2 && alg === -7) {
    // EC2 ES256 (P-256)
    const crv = coseMap.get(-1);
    const x = coseMap.get(-2);
    const y = coseMap.get(-3);
    if (crv !== 1 || !Buffer.isBuffer(x) || !Buffer.isBuffer(y) || x.length !== 32 || y.length !== 32) {
      throw new Error("Invalid COSE ES256 P-256 key parameters");
    }
    const pubKey = crypto.createPublicKey({
      key: {
        kty: "EC",
        crv: "P-256",
        x: x.toString("base64url"),
        y: y.toString("base64url"),
      },
      format: "jwk",
    });
    const spki = pubKey.export({ type: "spki", format: "der" });
    return { spkiDerB64: spki.toString("base64"), coseAlg: -7 };
  }

  if (kty === 3 && alg === -257) {
    // RSA RS256
    const n = coseMap.get(-1);
    const e = coseMap.get(-2);
    if (!Buffer.isBuffer(n) || !Buffer.isBuffer(e) || n.length < 256) {
      throw new Error("Invalid COSE RS256 key parameters (minimum 2048-bit modulus required)");
    }
    const pubKey = crypto.createPublicKey({
      key: {
        kty: "RSA",
        n: n.toString("base64url"),
        e: e.toString("base64url"),
      },
      format: "jwk",
    });
    const spki = pubKey.export({ type: "spki", format: "der" });
    return { spkiDerB64: spki.toString("base64"), coseAlg: -257 };
  }

  throw new Error(`Unsupported COSE key algorithm (${String(alg)}) or key type (${String(kty)})`);
}

function verifyClientDataAndRp(params: {
  clientDataJSONB64Url: string;
  expectedType: "webauthn.create" | "webauthn.get";
  expectedChallenge: string;
  expectedOrigin: string;
  authenticatorData: Buffer;
  expectedRpId: string;
  requireUserVerification: boolean;
  requireAttestedData?: boolean;
}):
  | { ok: true; clientDataRaw: Buffer; signCount: number; flags: number }
  | { ok: false; code: string; reason: string } {
  let clientDataRaw: Buffer;
  let clientData: { type?: unknown; challenge?: unknown; origin?: unknown; crossOrigin?: unknown };
  try {
    clientDataRaw = fromBase64Url(params.clientDataJSONB64Url);
    clientData = JSON.parse(clientDataRaw.toString("utf8"));
  } catch {
    return { ok: false, code: "WEBAUTHN_INVALID_CLIENT_DATA", reason: "Malformed clientDataJSON" };
  }

  if (clientData.type !== params.expectedType) {
    return { ok: false, code: "WEBAUTHN_TYPE_MISMATCH", reason: "Invalid clientData type" };
  }

  if (typeof clientData.challenge !== "string") {
    return { ok: false, code: "WEBAUTHN_CHALLENGE_MISMATCH", reason: "Missing WebAuthn challenge" };
  }
  const presentedBuf = Buffer.from(clientData.challenge, "utf8");
  const expectedBuf = Buffer.from(params.expectedChallenge, "utf8");
  if (
    presentedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(presentedBuf, expectedBuf)
  ) {
    return { ok: false, code: "WEBAUTHN_CHALLENGE_MISMATCH", reason: "WebAuthn challenge mismatch" };
  }

  if (clientData.origin !== params.expectedOrigin) {
    return {
      ok: false,
      code: "WEBAUTHN_ORIGIN_MISMATCH",
      reason: `Origin "${String(clientData.origin)}" does not match expected origin`,
    };
  }
  if (clientData.crossOrigin === true) {
    return { ok: false, code: "WEBAUTHN_ORIGIN_MISMATCH", reason: "Cross-origin WebAuthn rejected" };
  }

  if (params.authenticatorData.length < 37) {
    return { ok: false, code: "WEBAUTHN_INVALID_AUTHDATA", reason: "Truncated authenticatorData" };
  }

  const presentedRpIdHash = params.authenticatorData.subarray(0, 32);
  const expectedRpIdHash = crypto.createHash("sha256").update(params.expectedRpId).digest();
  if (!crypto.timingSafeEqual(presentedRpIdHash, expectedRpIdHash)) {
    return { ok: false, code: "WEBAUTHN_RPID_MISMATCH", reason: "RP ID hash mismatch" };
  }

  const flags = params.authenticatorData[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  const attestedDataIncluded = (flags & 0x40) !== 0;

  if (!userPresent) {
    return { ok: false, code: "WEBAUTHN_UP_REQUIRED", reason: "User presence flag not set" };
  }
  if (params.requireUserVerification && !userVerified) {
    return {
      ok: false,
      code: "WEBAUTHN_UV_REQUIRED",
      reason: "Hardware authenticator user verification (UV) is required for admin MFA",
    };
  }
  if (params.requireAttestedData && !attestedDataIncluded) {
    return {
      ok: false,
      code: "WEBAUTHN_NO_ATTESTED_DATA",
      reason: "Attested credential data missing during registration",
    };
  }

  const signCount = params.authenticatorData.readUInt32BE(33);
  return { ok: true, clientDataRaw, signCount, flags };
}

export function verifyWebAuthnRegistration(params: {
  clientDataJSONB64Url: string;
  attestationObjectB64Url: string;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
}):
  | {
      ok: true;
      credentialIdB64Url: string;
      spkiDerB64: string;
      coseAlg: -7 | -257;
      signCount: number;
      aaguidHex: string;
    }
  | { ok: false; code: string; reason: string } {
  let decodedAtt: CborValue;
  try {
    const attBytes = fromBase64Url(params.attestationObjectB64Url);
    decodedAtt = decodeCborItem(attBytes, 0).value;
  } catch {
    return { ok: false, code: "WEBAUTHN_INVALID_ATTESTATION", reason: "Malformed CBOR attestationObject" };
  }

  if (!(decodedAtt instanceof Map)) {
    return { ok: false, code: "WEBAUTHN_INVALID_ATTESTATION", reason: "attestationObject must be a CBOR map" };
  }
  const authData = decodedAtt.get("authData");
  if (!Buffer.isBuffer(authData)) {
    return { ok: false, code: "WEBAUTHN_INVALID_AUTHDATA", reason: "Missing authData bytes" };
  }

  const baseCheck = verifyClientDataAndRp({
    clientDataJSONB64Url: params.clientDataJSONB64Url,
    expectedType: "webauthn.create",
    expectedChallenge: params.expectedChallenge,
    expectedOrigin: params.expectedOrigin,
    authenticatorData: authData,
    expectedRpId: params.expectedRpId,
    requireUserVerification: true,
    requireAttestedData: true,
  });
  if (!baseCheck.ok) return baseCheck;

  if (authData.length < 55) {
    return { ok: false, code: "WEBAUTHN_INVALID_AUTHDATA", reason: "Truncated attested credential data" };
  }

  const aaguidHex = authData.subarray(37, 53).toString("hex");
  const credIdLen = authData.readUInt16BE(53);
  if (credIdLen <= 0 || credIdLen > 1023 || authData.length < 55 + credIdLen) {
    return { ok: false, code: "WEBAUTHN_INVALID_CREDENTIAL_ID", reason: "Invalid credentialId length" };
  }
  const credIdBuf = authData.subarray(55, 55 + credIdLen);
  const coseKeyBuf = authData.subarray(55 + credIdLen);

  let coseKeyMap: CborValue;
  try {
    coseKeyMap = decodeCborItem(coseKeyBuf, 0).value;
  } catch {
    return { ok: false, code: "WEBAUTHN_INVALID_COSE_KEY", reason: "Malformed COSE public key CBOR" };
  }
  if (!(coseKeyMap instanceof Map)) {
    return { ok: false, code: "WEBAUTHN_INVALID_COSE_KEY", reason: "COSE public key must be a CBOR map" };
  }

  try {
    const { spkiDerB64, coseAlg } = coseMapToSpkiDer(coseKeyMap);
    return {
      ok: true,
      credentialIdB64Url: toBase64Url(credIdBuf),
      spkiDerB64,
      coseAlg,
      signCount: baseCheck.signCount,
      aaguidHex,
    };
  } catch (err) {
    return {
      ok: false,
      code: "WEBAUTHN_UNSUPPORTED_ALG",
      reason: err instanceof Error ? err.message : "Unsupported COSE key",
    };
  }
}

export function verifyWebAuthnAssertion(params: {
  clientDataJSONB64Url: string;
  authenticatorDataB64Url: string;
  signatureB64Url: string;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
  storedSpkiDerB64: string;
  storedSignCount: number;
}): { ok: true; nextSignCount: number } | { ok: false; code: string; reason: string } {
  const authData = fromBase64Url(params.authenticatorDataB64Url);
  const signature = fromBase64Url(params.signatureB64Url);

  const baseCheck = verifyClientDataAndRp({
    clientDataJSONB64Url: params.clientDataJSONB64Url,
    expectedType: "webauthn.get",
    expectedChallenge: params.expectedChallenge,
    expectedOrigin: params.expectedOrigin,
    authenticatorData: authData,
    expectedRpId: params.expectedRpId,
    requireUserVerification: true,
  });
  if (!baseCheck.ok) return baseCheck;

  // SignCount monotonicity guard against cloned hardware keys (WebAuthn Section 7.2 Step 21)
  if ((params.storedSignCount > 0 || baseCheck.signCount > 0) && baseCheck.signCount <= params.storedSignCount) {
    return {
      ok: false,
      code: "WEBAUTHN_CLONED_AUTHENTICATOR",
      reason: "Authenticator signature counter did not advance (possible cloned key)",
    };
  }

  try {
    const clientDataHash = crypto.createHash("sha256").update(baseCheck.clientDataRaw).digest();
    const signedPayload = Buffer.concat([authData, clientDataHash]);
    const publicKey = crypto.createPublicKey({
      key: Buffer.from(params.storedSpkiDerB64, "base64"),
      format: "der",
      type: "spki",
    });

    const verified = crypto.verify("sha256", signedPayload, publicKey, signature);
    if (!verified) {
      return { ok: false, code: "WEBAUTHN_INVALID_SIGNATURE", reason: "Cryptographic assertion verification failed" };
    }
    return { ok: true, nextSignCount: baseCheck.signCount };
  } catch {
    return { ok: false, code: "WEBAUTHN_INVALID_SIGNATURE", reason: "Invalid WebAuthn signature encoding" };
  }
}
