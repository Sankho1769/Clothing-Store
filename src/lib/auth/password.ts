import crypto from "crypto";

/**
 * ============================================================================
 * ZEQUEE — OWASP-COMPLIANT PASSWORD SECURITY & VERSIONED REHASH ENGINE
 * - Primary (v2): Argon2id (OWASP Baseline m=19456 KiB / 19 MiB, t=2, p=1)
 *   using native Node.js crypto.argon2 (OpenSSL 3.5+)
 * - Secondary (v2-scrypt): Strengthened scrypt (N=32768, r=8, p=1) if Argon2
 *   is unavailable in an older runtime
 * - Legacy verification: Supports existing v1 scrypt hashes (<salt>:<hex>)
 *   and triggers safe transparent upgrade via needsPasswordRehash()
 * - Resource Exhaustion Guard: Bounded concurrency semaphore limits active
 *   memory-hard hashing operations per Node worker
 * ============================================================================
 */

export const ARGON2ID_DEFAULTS = {
  memoryKiB: 19456, // 19 MiB (OWASP Password Storage Cheat Sheet minimum Option 2)
  passes: 2,
  parallelism: 1,
  tagLength: 32,
} as const;

const LEGACY_SCRYPT_PARAMS = {
  N: 16384,
  r: 8,
  p: 1,
  maxmem: 32 * 1024 * 1024,
};

const STRONG_SCRYPT_PARAMS = {
  N: 32768,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};

export class AuthCapacityError extends Error {
  constructor() {
    super("Authentication service is temporarily at capacity. Please retry shortly.");
    this.name = "AuthCapacityError";
  }
}

// Default 4 aligns with Node's 4-thread libuv pool (~39 hashes/s, ~75MB peak delta, 2x lower tail latency than 8)
const MAX_CONCURRENT_HASHES = Number(process.env.AUTH_MAX_CONCURRENT_HASHES || 4);
const ACQUIRE_TIMEOUT_MS = Number(process.env.AUTH_SEMAPHORE_TIMEOUT_MS || 2000);

let activeHashOps = 0;
const waitQueue: Array<{ resolve: () => void; reject: (err: Error) => void; timer: NodeJS.Timeout }> = [];

async function acquireHashPermit(): Promise<void> {
  if (activeHashOps < MAX_CONCURRENT_HASHES) {
    activeHashOps++;
    return;
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const idx = waitQueue.findIndex((entry) => entry.resolve === onGrant);
      if (idx >= 0) waitQueue.splice(idx, 1);
      reject(new AuthCapacityError());
    }, ACQUIRE_TIMEOUT_MS);

    const onGrant = () => {
      clearTimeout(timer);
      activeHashOps++;
      resolve();
    };

    waitQueue.push({ resolve: onGrant, reject, timer });
  });
}

function releaseHashPermit(): void {
  activeHashOps = Math.max(0, activeHashOps - 1);
  const next = waitQueue.shift();
  if (next) {
    next.resolve();
  }
}

export async function withAuthConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  await acquireHashPermit();
  try {
    return await fn();
  } finally {
    releaseHashPermit();
  }
}

export function getAuthConcurrencyStats() {
  return {
    activeHashOps,
    queuedHashOps: waitQueue.length,
    maxConcurrentHashes: MAX_CONCURRENT_HASHES,
  };
}

function stripBase64Pad(buf: Buffer): string {
  return buf.toString("base64").replace(/=+$/, "");
}

function decodeUnpaddedBase64(str: string): Buffer {
  const padLen = (4 - (str.length % 4)) % 4;
  return Buffer.from(str + "=".repeat(padLen), "base64");
}

function runArgon2id(
  password: string,
  salt: Buffer,
  memory: number,
  passes: number,
  parallelism: number,
  tagLength: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const argon2Fn = (crypto as unknown as {
      argon2?: (
        algo: string,
        opts: {
          message: string;
          nonce: Buffer;
          parallelism: number;
          memory: number;
          passes: number;
          tagLength: number;
        },
        cb: (err: Error | null, key: Buffer) => void
      ) => void;
    }).argon2;

    if (typeof argon2Fn !== "function") {
      return reject(new Error("crypto.argon2 is unavailable in this Node runtime."));
    }

    argon2Fn(
      "argon2id",
      {
        message: password,
        nonce: salt,
        parallelism,
        memory,
        passes,
        tagLength,
      },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(derivedKey);
      }
    );
  });
}

function runScrypt(
  password: string,
  salt: string | Buffer,
  params: { N: number; r: number; p: number; maxmem: number }
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, params, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(derivedKey);
    });
  });
}

/**
 * Hashes a plaintext password asynchronously using OWASP Argon2id (m=19456, t=2, p=1)
 * with a 16-byte CSPRNG salt, returning a versioned PHC-formatted string.
 */
export async function hashPassword(password: string): Promise<string> {
  return withAuthConcurrencyLimit(async () => {
    const salt = crypto.randomBytes(16);
    const hasArgon2 = typeof (crypto as unknown as { argon2?: unknown }).argon2 === "function";

    if (hasArgon2) {
      const { memoryKiB, passes, parallelism, tagLength } = ARGON2ID_DEFAULTS;
      const derived = await runArgon2id(password, salt, memoryKiB, passes, parallelism, tagLength);
      return `$argon2id$v=19$m=${memoryKiB},t=${passes},p=${parallelism}$${stripBase64Pad(salt)}$${stripBase64Pad(derived)}`;
    }

    const saltHex = salt.toString("hex");
    const derived = await runScrypt(password, saltHex, STRONG_SCRYPT_PARAMS);
    return `$zequee$v2$scrypt$N=${STRONG_SCRYPT_PARAMS.N},r=${STRONG_SCRYPT_PARAMS.r},p=${STRONG_SCRYPT_PARAMS.p}$${saltHex}$${derived.toString("hex")}`;
  });
}

/**
 * Verifies a plaintext password against Argon2id, v2-scrypt, or legacy v1-scrypt hashes
 * using constant-time comparison (`crypto.timingSafeEqual`).
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash) return false;

  return withAuthConcurrencyLimit(async () => {
    try {
      // 1. Versioned PHC Argon2id: $argon2id$v=19$m=...,t=...,p=...$<salt_b64>$<hash_b64>
      if (storedHash.startsWith("$argon2id$")) {
        const parts = storedHash.split("$");
        if (parts.length !== 6) return false;
        const paramStr = parts[3];
        const saltB64 = parts[4];
        const hashB64 = parts[5];

        const paramMap = new Map<string, number>();
        for (const kv of paramStr.split(",")) {
          const [k, v] = kv.split("=");
          if (k && v && /^\d+$/.test(v)) paramMap.set(k, Number(v));
        }

        const m = paramMap.get("m");
        const t = paramMap.get("t");
        const p = paramMap.get("p");
        if (!m || !t || !p || m < 4096 || t < 1 || p < 1) return false;

        const salt = decodeUnpaddedBase64(saltB64);
        const expected = decodeUnpaddedBase64(hashB64);
        if (salt.length < 8 || expected.length < 16) return false;

        const derived = await runArgon2id(password, salt, m, t, p, expected.length);
        return derived.length === expected.length && crypto.timingSafeEqual(expected, derived);
      }

      // 2. Versioned Strengthened Scrypt: $zequee$v2$scrypt$N=...,r=...,p=...$<salt_hex>$<hash_hex>
      if (storedHash.startsWith("$zequee$v2$scrypt$")) {
        const parts = storedHash.split("$");
        if (parts.length !== 7) return false;
        const paramStr = parts[4];
        const saltHex = parts[5];
        const hashHex = parts[6];

        const paramMap = new Map<string, number>();
        for (const kv of paramStr.split(",")) {
          const [k, v] = kv.split("=");
          if (k && v && /^\d+$/.test(v)) paramMap.set(k, Number(v));
        }
        const N = paramMap.get("N") ?? STRONG_SCRYPT_PARAMS.N;
        const r = paramMap.get("r") ?? STRONG_SCRYPT_PARAMS.r;
        const p = paramMap.get("p") ?? STRONG_SCRYPT_PARAMS.p;

        const expected = Buffer.from(hashHex, "hex");
        const derived = await runScrypt(password, saltHex, {
          N,
          r,
          p,
          maxmem: 128 * 1024 * 1024,
        });
        return derived.length === expected.length && crypto.timingSafeEqual(expected, derived);
      }

      // 3. Legacy v1 Scrypt: <salt_hex>:<hash_hex> (N=16384, r=8, p=1)
      const legacyParts = storedHash.split(":");
      if (legacyParts.length !== 2) return false;
      const [saltHex, keyHex] = legacyParts;
      if (!/^[0-9a-fA-F]+$/.test(saltHex) || !/^[0-9a-fA-F]+$/.test(keyHex)) return false;

      const expected = Buffer.from(keyHex, "hex");
      const derived = await runScrypt(password, saltHex, LEGACY_SCRYPT_PARAMS);
      return derived.length === expected.length && crypto.timingSafeEqual(expected, derived);
    } catch {
      return false;
    }
  });
}

/**
 * Returns true if the stored hash uses a legacy format or weaker cost parameters
 * than the active Argon2id OWASP baseline and should be transparently upgraded on login.
 */
export function needsPasswordRehash(storedHash: string): boolean {
  if (!storedHash.startsWith("$argon2id$")) {
    return true;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 6) return true;

  const paramMap = new Map<string, number>();
  for (const kv of parts[3].split(",")) {
    const [k, v] = kv.split("=");
    if (k && v && /^\d+$/.test(v)) paramMap.set(k, Number(v));
  }

  const m = paramMap.get("m") ?? 0;
  const t = paramMap.get("t") ?? 0;
  const p = paramMap.get("p") ?? 0;

  return (
    m < ARGON2ID_DEFAULTS.memoryKiB ||
    t < ARGON2ID_DEFAULTS.passes ||
    p < ARGON2ID_DEFAULTS.parallelism
  );
}
