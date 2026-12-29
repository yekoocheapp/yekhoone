import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { recordAuditLog, requireAdminPermission } from "@/lib/admin";
import {
  collectLiveTelemetryAndPersist,
  createSimulatedTestAlert,
  getOrCreateScaleMonitorConfig,
  getTelemetryHistory,
  updateScaleMonitorConfig,
} from "@/lib/telemetry/telemetryService";

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("admin:overview");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range");
    const range: "1h" | "24h" | "7d" | "30d" =
      rawRange === "1h" || rawRange === "7d" || rawRange === "30d"
        ? rawRange
        : "24h";
    const forceRefresh = searchParams.get("refresh") === "1";
    const format = searchParams.get("format");

    const [live, history, alerts, config] = await Promise.all([
      collectLiveTelemetryAndPersist({ forceSnapshot: forceRefresh }),
      getTelemetryHistory(range),
      prisma.scaleAlertEvent
        .findMany({
          orderBy: [{ createdAt: "desc" }],
          take: 100,
        })
        .catch(() => []),
      getOrCreateScaleMonitorConfig(),
    ]);

    const serializedAlerts = alerts.map((a) => ({
      ...a,
      acknowledgedAt: a.acknowledgedAt ? a.acknowledgedAt.toISOString() : null,
      resolvedAt: a.resolvedAt ? a.resolvedAt.toISOString() : null,
      createdAt: a.createdAt.toISOString(),
    }));

    if (format === "csv") {
      const headers = [
        "createdAt",
        "overallStatus",
        "onlineUsers",
        "liveNeshasstRooms",
        "chatMessages15m",
        "rpmTotal",
        "p95LatencyMs",
        "errorRatePct",
        "dbLatencyMs",
        "pgPoolActive",
        "pgPoolWaiting",
        "pgPoolMax",
        "rssMb",
        "heapUsedMb",
        "eventLoopLagMs",
        "rateLimitKeys",
        "typingStoreKeys",
        "aiAvgLatencyMs",
        "aiScansLastHour",
      ];
      const rows = history.map((h) =>
        headers.map((k) => escapeCsvCell((h as Record<string, unknown>)[k])).join(",")
      );
      const csvContent = `\uFEFF${headers.join(",")}\n${rows.join("\n")}`;
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="yekhoone-scale-metrics-${range}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        range,
        live,
        history,
        alerts: serializedAlerts,
        config,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/admin/telemetry error:", error);
    return NextResponse.json(
      { error: "خطا در واکشی اطلاعات رادار مقیاس و سلامت سیستم" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission("modules:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      thresholds?: Record<string, number>;
      snapshotIntervalMinutes?: number;
      retentionDays?: number;
      alertCooldownMinutes?: number;
      notifySuperAdminsInApp?: boolean;
    };

    const updated = await updateScaleMonitorConfig(body, {
      id: auth.user.id,
      fullName: auth.user.fullName,
      role: auth.user.role,
    });

    return NextResponse.json({
      success: true,
      config: updated,
      message: "آستانه‌های هشدار و تنظیمات مانیتورینگ با موفقیت ذخیره شد.",
    });
  } catch (error) {
    console.error("PUT /api/admin/telemetry error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیره تنظیمات مانیتورینگ" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission("modules:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      alertId?: string;
    };

    if (body.action === "simulate_test_alert") {
      const alert = await createSimulatedTestAlert({
        id: auth.user.id,
        fullName: auth.user.fullName,
        role: auth.user.role,
      });
      return NextResponse.json({
        success: true,
        alert: {
          ...alert,
          createdAt: alert.createdAt.toISOString(),
        },
        message: "اخطار آزمایشی ثبت و به زنگوله اعلان شما ارسال شد.",
      });
    }

    if (body.action === "capture_snapshot") {
      const live = await collectLiveTelemetryAndPersist({ forceSnapshot: true });
      return NextResponse.json({
        success: true,
        live,
        message: "اسنپ‌شات لحظه‌ای سرور با موفقیت در دیتابیس ذخیره شد.",
      });
    }

    if (body.action === "acknowledge_alert" && body.alertId) {
      const updated = await prisma.scaleAlertEvent.update({
        where: { id: body.alertId },
        data: {
          status: "acknowledged",
          acknowledgedById: auth.user.id,
          acknowledgedByName: auth.user.fullName,
          acknowledgedAt: new Date(),
        },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: auth.user.role,
        action: "SCALE_ALERT_ACKNOWLEDGE",
        targetType: "ScaleAlertEvent",
        targetId: updated.id,
      });
      return NextResponse.json({
        success: true,
        message: "اخطار به‌عنوان بررسی‌شده علامت‌گذاری شد.",
      });
    }

    if (body.action === "resolve_alert" && body.alertId) {
      const updated = await prisma.scaleAlertEvent.update({
        where: { id: body.alertId },
        data: {
          status: "resolved",
          resolvedAt: new Date(),
        },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: auth.user.role,
        action: "SCALE_ALERT_RESOLVE",
        targetType: "ScaleAlertEvent",
        targetId: updated.id,
      });
      return NextResponse.json({
        success: true,
        message: "اخطار با موفقیت بسته و حل‌شده ثبت شد.",
      });
    }

    if (body.action === "clear_test_alerts") {
      const deleted = await prisma.scaleAlertEvent.deleteMany({
        where: { isTest: true },
      });
      return NextResponse.json({
        success: true,
        deletedCount: deleted.count,
        message: `${deleted.count} اخطار آزمایشی پاک‌سازی شد.`,
      });
    }

    return NextResponse.json({ error: "عملیات درخواستی نامعتبر است." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/telemetry error:", error);
    return NextResponse.json(
      { error: "خطا در اجرای عملیات رادار مقیاس" },
      { status: 500 }
    );
  }
}
