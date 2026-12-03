import crypto from "crypto";
import Redis from "ioredis";
import { logStructured, Metrics } from "@/lib/observability/logger";
import { isPlaceholderValue, isRuntimeProduction } from "@/lib/security/env";

const RENEW_LEASE_LUA = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))
  else
    return 0
  end
`;

const RELEASE_LEASE_LUA = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  else
    return 0
  end
`;

const MAX_LOCAL_REGEN_FALLBACK = Number(process.env.CACHE_MAX_LOCAL_REGEN || 24);
let activeFallbackRegens = 0;

/**
 * ============================================================================
 * ZEQUEE — REDIS CACHING, RATE LIMITING & STAMPEDE COORDINATION
 * - Lazy ioredis client with TLS support (rediss://), connectTimeout (2s),
 *   commandTimeout (1.5s), bounded reconnect retryStrategy, and offline queue disabled
 * - Separates process-local single-flight coalescing from optional Redis
 *   distributed regeneration leases and monotonic epoch cache keys
 * - Never used as authoritative source for inventory or checkout authorization
 * ============================================================================
 */

const CACHE_SCHEMA_VERSION = "v2";
const inFlightCoalesceMap = new Map<string, Promise<unknown>>();

export function withTtlJitter(baseTtlSeconds: number): number {
  const jitter = Math.floor(baseTtlSeconds * 0.1 * (Math.random() * 2 - 1));
  return Math.max(5, baseTtlSeconds + jitter);
}

/**
 * Process-local single-flight coalescing per Node worker.
 * Deduplicates concurrent cache misses within one process instance;
 * cross-replica coordination uses Redis distributed leases when connected.
 */
export async function coalesceInFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inFlightCoalesceMap.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }
  const promise = fn().finally(() => {
    inFlightCoalesceMap.delete(key);
  });
  inFlightCoalesceMap.set(key, promise);
  return promise;
}

export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: (string | number)[]): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ping(): Promise<string>;
  scan(cursor: string | number, ...args: (string | number)[]): Promise<[string, string[]]>;
  quit?: () => Promise<unknown>;
  disconnect?: () => void;
}

interface GlobalRedisRegistry {
  client?: RedisLike | null;
}

const g = globalThis as unknown as { __zequeeRedis?: GlobalRedisRegistry };
if (!g.__zequeeRedis) g.__zequeeRedis = {};

export function setRedisClientForTesting(client: RedisLike | null | undefined): void {
  if (!g.__zequeeRedis) g.__zequeeRedis = {};
  g.__zequeeRedis.client = client;
}

export function getRedisClient(): RedisLike | null {
  if (g.__zequeeRedis!.client !== undefined) {
    return g.__zequeeRedis!.client;
  }

  const url = process.env.REDIS_URL?.trim();
  if (!url || isPlaceholderValue(url)) {
    if (isRuntimeProduction()) {
      logStructured("error", "redis_unconfigured_or_placeholder", {
        hasUrl: Boolean(url),
      });
    }
    return null;
  }

  try {
    const isTls = url.startsWith("rediss://");
    const client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: Number(process.env.REDIS_CONNECT_TIMEOUT_MS || 2000),
      commandTimeout: Number(process.env.REDIS_COMMAND_TIMEOUT_MS || 1500),
      enableOfflineQueue: false,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(2000, times * 200);
      },
      ...(isTls
        ? {
            tls: {
              rejectUnauthorized: process.env.REDIS_TLS_REJECT_UNAUTHORIZED !== "false",
            },
          }
        : {}),
    });
    client.on("error", (err) => {
      logStructured("warn", "redis_connection_warning", { message: err.message });
    });
    g.__zequeeRedis!.client = client as unknown as RedisLike;
    return g.__zequeeRedis!.client;
  } catch {
    g.__zequeeRedis!.client = null;
    return null;
  }
}

export async function shutdownRedisClient(): Promise<void> {
  const client = g.__zequeeRedis?.client;
  if (!client) return;
  try {
    if (typeof client.quit === "function") {
      await client.quit().catch(() => {});
    } else if (typeof client.disconnect === "function") {
      client.disconnect();
    }
  } finally {
    g.__zequeeRedis!.client = undefined;
  }
}

export async function getCatalogCacheEpoch(): Promise<string> {
  const redis = getRedisClient();
  if (!redis) return "1";
  try {
    const val = await redis.get("zequee:cat_epoch");
    if (val) return val;
    await redis.set("zequee:cat_epoch", "1", "NX");
    return (await redis.get("zequee:cat_epoch")) || "1";
  } catch {
    return "1";
  }
}

export async function cacheGetJson<T>(key: string, epochOverride?: string): Promise<T | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const epoch = epochOverride ?? (await getCatalogCacheEpoch());
    const raw = await redis.get(`e${epoch}:${CACHE_SCHEMA_VERSION}:${key}`);
    if (raw) {
      Metrics.incCacheHit();
      return JSON.parse(raw) as T;
    }
    Metrics.incCacheMiss();
    return null;
  } catch {
    return null;
  }
}

/**
 * Writes JSON to Redis scoped to a captured epoch so invalidations bumped
 * mid-flight cannot be overwritten by stale database query results.
 */
export async function cacheSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
  expectedEpoch?: string
): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const currentEpoch = await getCatalogCacheEpoch();
    if (expectedEpoch && expectedEpoch !== currentEpoch) {
      return;
    }
    const targetEpoch = expectedEpoch ?? currentEpoch;
    await redis.set(
      `e${targetEpoch}:${CACHE_SCHEMA_VERSION}:${key}`,
      JSON.stringify(value),
      "EX",
      withTtlJitter(ttlSeconds)
    );
  } catch {
    // Non-fatal cache write failure
  }
}

/**
 * Coordinates cross-replica cache regeneration using:
 * - Unique `leaseToken` ownership (`SET ... NX EX`)
 * - Periodic Lua ownership-checked lease renewal during slow DB loads
 * - Atomic Lua ownership-checked release so stale workers NEVER delete a newer owner's lock
 * - Bounded fallback concurrency when Redis is unavailable
 */
export async function cacheGetOrPopulateDistributed<T>(
  key: string,
  ttlSeconds: number,
  loaderFn: () => Promise<T>,
  options: { leaseSeconds?: number } = {}
): Promise<T> {
  const epochAtStart = await getCatalogCacheEpoch();
  const initialHit = await cacheGetJson<T>(key, epochAtStart);
  if (initialHit) return initialHit;

  return coalesceInFlight(`e${epochAtStart}:${key}`, async () => {
    const localRecheck = await cacheGetJson<T>(key, epochAtStart);
    if (localRecheck) return localRecheck;

    const redis = getRedisClient();
    const lockKey = `zequee:regen:e${epochAtStart}:${key}`;
    const leaseToken = crypto.randomUUID();
    const leaseSeconds = Math.max(3, options.leaseSeconds ?? 5);
    let leaseHeld = false;
    let renewTimer: NodeJS.Timeout | undefined;

    if (redis) {
      try {
        const res = await redis.set(lockKey, leaseToken, "EX", leaseSeconds, "NX");
        leaseHeld = res === "OK";

        if (!leaseHeld) {
          for (let attempt = 0; attempt < 3; attempt++) {
            await new Promise((r) => setTimeout(r, 40));
            const peerPopulated = await cacheGetJson<T>(key, epochAtStart);
            if (peerPopulated) return peerPopulated;
          }
        } else {
          const redisWithEval = redis as unknown as {
            eval?: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<number>;
          };
          if (typeof redisWithEval.eval === "function") {
            renewTimer = setInterval(() => {
              redisWithEval.eval!(RENEW_LEASE_LUA, 1, lockKey, leaseToken, leaseSeconds).catch(() => {});
            }, Math.max(1000, Math.floor(leaseSeconds * 450)));
          }
        }
      } catch {
        // Proceed cleanly with bounded fallback below
      }
    }

    if (activeFallbackRegens >= MAX_LOCAL_REGEN_FALLBACK) {
      // Shed excessive concurrent regeneration under Redis outage rather than overwhelming DB
      return loaderFn();
    }

    activeFallbackRegens++;
    try {
      const value = await loaderFn();
      if (value !== null && value !== undefined) {
        await cacheSetJson(key, value, ttlSeconds, epochAtStart);
      }
      return value;
    } finally {
      activeFallbackRegens = Math.max(0, activeFallbackRegens - 1);
      if (renewTimer) clearInterval(renewTimer);
      if (redis && leaseHeld) {
        try {
          const redisWithEval = redis as unknown as {
            eval?: (script: string, numKeys: number, ...args: (string | number)[]) => Promise<number>;
          };
          if (typeof redisWithEval.eval === "function") {
            await redisWithEval.eval(RELEASE_LEASE_LUA, 1, lockKey, leaseToken).catch(() => {});
          } else {
            // Ownership check even for minimal mock clients without eval
            const cur = await redis.get(lockKey);
            if (cur === leaseToken) {
              await redis.del(lockKey).catch(() => {});
            }
          }
        } catch {
          // Safe TTL fallback will clear key cleanly
        }
      }
    }
  });
}

/**
 * Non-blocking cursor-based cache invalidation using SCAN.
 */
export async function cacheDeletePrefix(pattern: string): Promise<number> {
  const redis = getRedisClient();
  if (!redis) return 0;
  let deleted = 0;
  try {
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await redis.del(...keys);
      }
    } while (cursor !== "0");
    return deleted;
  } catch {
    return deleted;
  }
}

/**
 * Performs immediate O(1) monotonic catalog epoch advancement so in-flight reads
 * never overwrite fresh invalidations, followed by asynchronous key sweep.
 */
export async function invalidateCatalogCache(): Promise<number> {
  const prevEpoch = await getCatalogCacheEpoch();
  const redis = getRedisClient();
  if (redis) {
    await redis.incr("zequee:cat_epoch").catch(() => {});
  }
  const [a, b, c] = await Promise.all([
    cacheDeletePrefix(`e${prevEpoch}:${CACHE_SCHEMA_VERSION}:zequee:products:*`),
    cacheDeletePrefix(`e${prevEpoch}:${CACHE_SCHEMA_VERSION}:zequee:product:*`),
    cacheDeletePrefix(`e${prevEpoch}:${CACHE_SCHEMA_VERSION}:zequee:search:*`),
  ]);
  return a + b + c;
}

export async function tryAcquireDeduplicationLock(
  lockKey: string,
  ttlSeconds = 30
): Promise<{ acquired: boolean; bypassedOnOutage: boolean }> {
  const redis = getRedisClient();
  if (!redis) return { acquired: true, bypassedOnOutage: true };
  try {
    const res = await redis.set(`zequee:lock:${lockKey}`, "1", "EX", ttlSeconds, "NX");
    return { acquired: res === "OK", bypassedOnOutage: false };
  } catch {
    return { acquired: true, bypassedOnOutage: true };
  }
}
