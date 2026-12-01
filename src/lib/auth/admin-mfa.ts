import crypto from "crypto";

/**
 * ============================================================================
 * ZEQUEE — ADMINISTRATIVE RFC 6238 TOTP MFA ENGINE
 * Standard HMAC-SHA1 6-digit TOTP with ±1 step (30s) clock-skew window.
 * ============================================================================
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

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

export function verifyTotpCode(
  secretBase32: string,
  submittedCode: string,
  unixTimeSeconds?: number
): boolean {
  const clean = submittedCode.trim();
  if (!/^\d{6}$/.test(clean)) return false;

  const nowSec = unixTimeSeconds ?? Math.floor(Date.now() / 1000);
  for (const driftSteps of [-1, 0, 1]) {
    const expected = generateTotpCode(secretBase32, nowSec + driftSteps * 30);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(clean))) {
      return true;
    }
  }
  return false;
}
