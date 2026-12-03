import { NextRequest, NextResponse } from "next/server";
import { getAdmissionStats, withApiPipeline } from "@/lib/api/pipeline";
import { requireAdminPermission } from "@/lib/auth/admin-rbac";
import { getPgPoolStats } from "@/lib/db/pool";
import { getRedisClient } from "@/lib/cache/redis";
import { Metrics } from "@/lib/observability/logger";

export const dynamic = "force-dynamic";

export const GET = withApiPipeline(
  {
    routeName: "GET /api/admin/metrics",
    lane: "admin",
    requireCsrf: false,
    privateResponse: true,
    rateLimit: { scope: "admin_metrics_read", maxPerWindow: 60, windowSeconds: 60 },
  },
  async (req: NextRequest) => {
    await requireAdminPermission(req, "metrics:read");
    const redis = getRedisClient();
    let redisReachable = false;
    if (redis) {
      try {
        redisReachable = (await redis.ping()) === "PONG";
      } catch {
        redisReachable = false;
      }
    }

    return NextResponse.json(
      {
        timestamp: new Date().toISOString(),
        telemetry: Metrics.snapshot(),
        dbPool: getPgPoolStats(),
        admission: getAdmissionStats(),
        redis: { configured: Boolean(redis), reachable: redisReachable },
        process: {
          uptimeSeconds: Math.round(process.uptime()),
          rssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        },
      },
      { status: 200 }
    );
  }
);
