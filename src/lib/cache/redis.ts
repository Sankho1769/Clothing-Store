import Redis from "ioredis";
import { Metrics } from "@/lib/observability/logger";

/**
 * ============================================================================
 * ZEQUEE — REDIS CACHING, RATE LIMITING, STAMPEDE GUARD & DEDUPLICATION
 * - Connects lazily via ioredis when REDIS_URL is configured
 * - Uses non-blocking SCAN for pattern invalidation (10k-user safe)
 * - Adds TTL jitter and in-flight single-flight coalescing to prevent stampedes
 * - Degrades cleanly to PostgreSQL/in-memory safeguards on connection loss
 * ============================================================================
 */

const CACHE_SCHEMA_VERSION = "v2";
const inFlightCoalesceMap = new Map<string, Promise<unknown>>();

export function withTtlJitter(baseTtlSeconds: number): number {
  const jitter = Math.floor(baseTtlSeconds * 0.1 * (Math.random() * 2 - 1));
  return Math.max(5, baseTtlSeconds + jitter);
}

/**
 * Single-flight request coalescing per worker instance to prevent cache stampedes.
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
  if (!url) return null;

  try {
    const client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      enableOfflineQueue: false,
    });
    client.on("error", (err) => {
      console.warn("[zequee-redis] Connection warning:", err.message);
    });
    g.__zequeeRedis!.client = client as unknown as RedisLike;
    return g.__zequeeRedis!.client;
  } catch {
    g.__zequeeRedis!.client = null;
    return null;
  }
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const raw = await redis.get(`${CACHE_SCHEMA_VERSION}:${key}`);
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

export async function cacheSetJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.set(`${CACHE_SCHEMA_VERSION}:${key}`, JSON.stringify(value), "EX", withTtlJitter(ttlSeconds));
  } catch {
    // Non-fatal cache write failure
  }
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

export async function invalidateCatalogCache(): Promise<number> {
  const [a, b, c] = await Promise.all([
    cacheDeletePrefix(`${CACHE_SCHEMA_VERSION}:zequee:products:*`),
    cacheDeletePrefix(`${CACHE_SCHEMA_VERSION}:zequee:product:*`),
    cacheDeletePrefix(`${CACHE_SCHEMA_VERSION}:zequee:search:*`),
  ]);
  return a + b + c;
}

/**
 * Redis-backed fast deduplication lock (`SET ... NX EX`).
 * Returns true if lock was acquired; returns true on Redis outage ONLY when
 * caller relies on PostgreSQL idempotency_record as the authoritative guard.
 */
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
