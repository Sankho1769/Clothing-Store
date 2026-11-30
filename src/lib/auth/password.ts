import crypto from "crypto";

/**
 * ============================================================================
 * PINK & LEMON — PASSWORD SECURITY & HASHING ENGINE
 * Algorithm: Node.js crypto.scrypt (Matching Medusa Auth v2 specification)
 * Cost Parameters: N=16384, r=8, p=1, keylen=64, salt=16 bytes
 * ============================================================================
 */

const SCRYPT_PARAMS = {
  N: 16384, // CPU/memory cost
  r: 8,     // Block size
  p: 1,     // Parallelization parameter
  maxmem: 32 * 1024 * 1024,
};

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, SCRYPT_PARAMS, (err, derivedKey) => {
      if (err) reject(err);
      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

export async function verifyPassword(password: string, combinedHash: string): Promise<boolean> {
  const parts = combinedHash.split(":");
  if (parts.length !== 2) return false;

  const [salt, key] = parts;
  const keyBuffer = Buffer.from(key, "hex");

  return new Promise((resolve) => {
    crypto.scrypt(password, salt, 64, SCRYPT_PARAMS, (err, derivedKey) => {
      if (err) return resolve(false);
      // Constant-time comparison to prevent timing attacks
      resolve(crypto.timingSafeEqual(keyBuffer, derivedKey));
    });
  });
}
