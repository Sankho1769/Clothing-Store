import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

/**
 * Readiness probe checking lightweight database execution (`SELECT 1`).
 * Never exposes row counts, hostnames, or detailed topology publicly.
 */
export async function GET() {
  try {
    await dbQuery(`SELECT 1 AS ready;`, [], { retryTransient: false });
    return NextResponse.json(
      { status: "ready", timestamp: new Date().toISOString() },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      { status: "unavailable", timestamp: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
