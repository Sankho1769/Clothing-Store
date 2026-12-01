import { NextResponse } from "next/server";
import { dbHealthCheck } from "@/lib/db/pool";
import { getRedisClient } from "@/lib/cache/redis";

export const dynamic = "force-dynamic";

export async function GET() {
  const dbStatus = await dbHealthCheck();
  let redisStatus: "connected" | "not_configured" | "error" = "not_configured";

  const redis = getRedisClient();
  if (redis) {
    try {
      const pong = await redis.ping();
      redisStatus = pong === "PONG" ? "connected" : "error";
    } catch {
      redisStatus = "error";
    }
  }

  return NextResponse.json(
    {
      status: dbStatus.ok ? "ok" : "degraded",
      system: "Zequee",
      database: {
        connected: dbStatus.ok,
        backend: dbStatus.mode,
        productCount: dbStatus.productCount ?? 0,
      },
      redis: redisStatus,
      timestamp: new Date().toISOString(),
    },
    { status: dbStatus.ok ? 200 : 503 }
  );
}
