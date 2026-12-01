import Redis from "ioredis";

/**
 * ============================================================================
 * ZEQUEE — OPTIONAL REDIS CACHING & DISTRIBUTED STORE
 * Connects lazily via ioredis when REDIS_URL is configured; degrades safely
 * to PostgreSQL/in-memory behavior in local single-node dev without Redis.
 * ============================================================================
 */

interface GlobalRedisRegistry {
  client?: Redis | null;
}

const g = globalThis as unknown as { __zequeeRedis?: GlobalRedisRegistry };
if (!g.__zequeeRedis) g.__zequeeRedis = {};

export function getRedisClient(): Redis | null {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  if (g.__zequeeRedis!.client !== undefined) {
    return g.__zequeeRedis!.client;
  }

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
    g.__zequeeRedis!.client = client;
    return client;
  } catch {
    g.__zequeeRedis!.client = null;
    return null;
  }
}

export async function cacheGetJson<T>(key: string): Promise<T | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSetJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
  } catch {
    // Non-fatal cache write error
  }
}

export async function cacheDeletePrefix(pattern: string): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch {
    // Non-fatal cache invalidation
  }
}
