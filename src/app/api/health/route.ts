import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { maybePersistScheduledSnapshot } from "@/lib/telemetry/telemetryService";

export async function GET() {
  const startTime = Date.now();
  let dbStatus = "connected";
  let dbLatencyMs = 0;

  try {
    const dbStart = Date.now();
    await prisma.$queryRawUnsafe("SELECT 1");
    dbLatencyMs = Date.now() - dbStart;
  } catch (error: unknown) {
    dbStatus = "disconnected";
    console.error("[HEALTH CHECK ERROR] Database probe failed:", error);
    return NextResponse.json(
      {
        status: "degraded",
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        environment: process.env.NODE_ENV || "development",
        database: {
          status: "disconnected",
          error: "Database connectivity check failed",
        },
        durationMs: Date.now() - startTime,
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        },
      }
    );
  }

  // Fire-and-forget throttled snapshot persistence so external uptime monitors keep telemetry history alive
  void maybePersistScheduledSnapshot();

  return NextResponse.json(
    {
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: process.env.NODE_ENV || "development",
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
      durationMs: Date.now() - startTime,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    }
  );
}
