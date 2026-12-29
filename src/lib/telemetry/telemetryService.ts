import prisma, { getPgPoolStats } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/admin";
import { getRateLimitStoreStats } from "@/lib/rate-limit";
import { getChatTypingStoreStats } from "@/lib/chatTypingStore";
import {
  getRollingTelemetrySummary,
  measureEventLoopLagMs,
} from "./telemetryStore";
import {
  DEFAULT_SCALE_THRESHOLDS,
  type LiveTelemetryMetricsInput,
  type ScaleReadinessEvaluation,
  type ScaleThresholds,
  evaluateMicroserviceReadiness,
  sanitizeScaleThresholds,
} from "./scaleAdvisor";

export const SCALE_CONFIG_ID = "global";

export interface EffectiveScaleConfig {
  thresholds: ScaleThresholds;
  snapshotIntervalMinutes: number;
  retentionDays: number;
  alertCooldownMinutes: number;
  notifySuperAdminsInApp: boolean;
  updatedByName: string | null;
  updatedAt: string | null;
}

export interface LiveTelemetryPayload {
  timestamp: string;
  uptimeSeconds: number;
  nodeVersion: string;
  metrics: LiveTelemetryMetricsInput & {
    rateLimitMaxKeys: number;
    typingStoreMaxKeys: number;
    apiWindowMinutes: number;
    apiSampleCount: number;
    byDomain: ReturnType<typeof getRollingTelemetrySummary>["byDomain"];
    aiErrorCountLastHour: number;
  };
  evaluation: ScaleReadinessEvaluation;
  snapshotSaved: boolean;
  newAlertsCreated: number;
}

const globalForTelemetrySvc = globalThis as unknown as {
  __yekhooneLastSnapshotMs?: number;
  __yekhooneLastPruneMs?: number;
};

async function queryDbSizeBytes(): Promise<number> {
  try {
    const rows = await prisma.$queryRaw<Array<{ size: bigint | number | string }>>`
      SELECT pg_database_size(current_database()) AS size
    `;
    const raw = rows[0]?.size;
    const num = typeof raw === "bigint" ? Number(raw) : Number(raw || 0);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

export async function getOrCreateScaleMonitorConfig(): Promise<EffectiveScaleConfig> {
  try {
    let row = await prisma.scaleMonitorConfig.findUnique({
      where: { id: SCALE_CONFIG_ID },
    });
    if (!row) {
      row = await prisma.scaleMonitorConfig.upsert({
        where: { id: SCALE_CONFIG_ID },
        update: {},
        create: {
          id: SCALE_CONFIG_ID,
          thresholdsJson: JSON.stringify(DEFAULT_SCALE_THRESHOLDS),
          snapshotIntervalMinutes: 5,
          retentionDays: 30,
          alertCooldownMinutes: 30,
          notifySuperAdminsInApp: true,
        },
      });
    }
    let parsedThresholds: Partial<ScaleThresholds> = {};
    try {
      parsedThresholds = JSON.parse(row.thresholdsJson || "{}");
    } catch {
      parsedThresholds = {};
    }
    return {
      thresholds: sanitizeScaleThresholds(parsedThresholds, DEFAULT_SCALE_THRESHOLDS),
      snapshotIntervalMinutes: Math.max(1, Math.min(60, row.snapshotIntervalMinutes || 5)),
      retentionDays: Math.max(1, Math.min(180, row.retentionDays || 30)),
      alertCooldownMinutes: Math.max(5, Math.min(720, row.alertCooldownMinutes || 30)),
      notifySuperAdminsInApp: Boolean(row.notifySuperAdminsInApp),
      updatedByName: row.updatedByName ?? null,
      updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
    };
  } catch (error) {
    console.warn("getOrCreateScaleMonitorConfig fallback:", error);
    return {
      thresholds: DEFAULT_SCALE_THRESHOLDS,
      snapshotIntervalMinutes: 5,
      retentionDays: 30,
      alertCooldownMinutes: 30,
      notifySuperAdminsInApp: true,
      updatedByName: null,
      updatedAt: null,
    };
  }
}

export async function updateScaleMonitorConfig(
  patch: {
    thresholds?: Partial<ScaleThresholds>;
    snapshotIntervalMinutes?: number;
    retentionDays?: number;
    alertCooldownMinutes?: number;
    notifySuperAdminsInApp?: boolean;
  },
  actor: { id: string; fullName: string; role: string }
): Promise<EffectiveScaleConfig> {
  const current = await getOrCreateScaleMonitorConfig();
  const nextThresholds = patch.thresholds
    ? sanitizeScaleThresholds(patch.thresholds, current.thresholds)
    : current.thresholds;
  const nextInterval =
    patch.snapshotIntervalMinutes !== undefined &&
    Number.isFinite(patch.snapshotIntervalMinutes)
      ? Math.max(1, Math.min(60, Math.round(patch.snapshotIntervalMinutes)))
      : current.snapshotIntervalMinutes;
  const nextRetention =
    patch.retentionDays !== undefined && Number.isFinite(patch.retentionDays)
      ? Math.max(1, Math.min(180, Math.round(patch.retentionDays)))
      : current.retentionDays;
  const nextCooldown =
    patch.alertCooldownMinutes !== undefined &&
    Number.isFinite(patch.alertCooldownMinutes)
      ? Math.max(5, Math.min(720, Math.round(patch.alertCooldownMinutes)))
      : current.alertCooldownMinutes;
  const nextNotify =
    typeof patch.notifySuperAdminsInApp === "boolean"
      ? patch.notifySuperAdminsInApp
      : current.notifySuperAdminsInApp;

  const updated = await prisma.scaleMonitorConfig.upsert({
    where: { id: SCALE_CONFIG_ID },
    create: {
      id: SCALE_CONFIG_ID,
      thresholdsJson: JSON.stringify(nextThresholds),
      snapshotIntervalMinutes: nextInterval,
      retentionDays: nextRetention,
      alertCooldownMinutes: nextCooldown,
      notifySuperAdminsInApp: nextNotify,
      updatedById: actor.id,
      updatedByName: actor.fullName,
    },
    update: {
      thresholdsJson: JSON.stringify(nextThresholds),
      snapshotIntervalMinutes: nextInterval,
      retentionDays: nextRetention,
      alertCooldownMinutes: nextCooldown,
      notifySuperAdminsInApp: nextNotify,
      updatedById: actor.id,
      updatedByName: actor.fullName,
    },
  });

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action: "SCALE_MONITOR_CONFIG_UPDATE",
    targetType: "ScaleMonitorConfig",
    targetId: SCALE_CONFIG_ID,
    details: {
      snapshotIntervalMinutes: nextInterval,
      retentionDays: nextRetention,
      alertCooldownMinutes: nextCooldown,
      notifySuperAdminsInApp: nextNotify,
      thresholds: nextThresholds,
    },
  });

  return {
    thresholds: nextThresholds,
    snapshotIntervalMinutes: updated.snapshotIntervalMinutes,
    retentionDays: updated.retentionDays,
    alertCooldownMinutes: updated.alertCooldownMinutes,
    notifySuperAdminsInApp: updated.notifySuperAdminsInApp,
    updatedByName: updated.updatedByName ?? null,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

async function notifySuperAdmins(title: string, message: string): Promise<void> {
  try {
    const admins = await prisma.user.findMany({
      where: {
        role: "admin",
        OR: [{ adminRole: "super_admin" }, { adminRole: null }],
      },
      select: { id: true },
      take: 20,
    });
    if (admins.length === 0) return;
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        userId: a.id,
        type: "system",
        title,
        message,
      })),
    });
  } catch (err) {
    console.warn("notifySuperAdmins scale alert warning:", err);
  }
}

export async function collectLiveTelemetryAndPersist(options?: {
  forceSnapshot?: boolean;
}): Promise<LiveTelemetryPayload> {
  const now = new Date();
  const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
  const fifteenMinAgo = new Date(now.getTime() - 15 * 60 * 1000);

  const dbPingStart = performance.now();
  const [
    config,
    onlineUsers,
    liveNeshasstRooms,
    chatMessages15m,
    dbSizeBytes,
    eventLoopLagMs,
  ] = await Promise.all([
    getOrCreateScaleMonitorConfig(),
    prisma.user.count({ where: { lastSeenAt: { gte: fiveMinAgo } } }).catch(() => 0),
    prisma.neshasstSession.count({ where: { status: "live" } }).catch(() => 0),
    prisma.chatMessage.count({ where: { createdAt: { gte: fifteenMinAgo } } }).catch(() => 0),
    queryDbSizeBytes(),
    measureEventLoopLagMs(),
  ]);
  const dbLatencyMs = Math.max(0, Math.round(performance.now() - dbPingStart));

  const mem = process.memoryUsage();
  const heapUsedMb = Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10;
  const rssMb = Math.round((mem.rss / (1024 * 1024)) * 10) / 10;
  const poolStats = getPgPoolStats();
  const rlStats = getRateLimitStoreStats();
  const typingStats = getChatTypingStoreStats();
  const rolling = getRollingTelemetrySummary();

  const metrics: LiveTelemetryMetricsInput = {
    onlineUsers,
    liveNeshasstRooms,
    chatMessages15m,
    rpmTotal: rolling.rpmTotal,
    p95LatencyMs: rolling.p95LatencyMs,
    errorRatePct: rolling.errorRatePct,
    dbLatencyMs,
    dbSizeBytes,
    pgPoolActive: poolStats.activeCount,
    pgPoolIdle: poolStats.idleCount,
    pgPoolWaiting: poolStats.waitingCount,
    pgPoolMax: poolStats.max,
    heapUsedMb,
    rssMb,
    eventLoopLagMs,
    rateLimitKeys: rlStats.keys,
    typingStoreKeys: typingStats.keys,
    aiAvgLatencyMs: rolling.aiAvgLatencyMs,
    aiP95LatencyMs: rolling.aiP95LatencyMs,
    aiScansLastHour: rolling.aiScansLastHour,
  };

  const evaluation = evaluateMicroserviceReadiness(metrics, config.thresholds);
  let snapshotSaved = false;
  let newAlertsCreated = 0;

  try {
    const intervalMs = config.snapshotIntervalMinutes * 60 * 1000;
    const lastSnapMs = globalForTelemetrySvc.__yekhooneLastSnapshotMs ?? 0;
    const shouldSaveSnapshot =
      Boolean(options?.forceSnapshot) ||
      now.getTime() - lastSnapMs >= intervalMs ||
      evaluation.overallStatus !== "healthy";

    if (shouldSaveSnapshot) {
      globalForTelemetrySvc.__yekhooneLastSnapshotMs = now.getTime();
      const domainScores: Record<string, number> = {};
      for (const c of evaluation.candidates) {
        domainScores[c.domain] = c.pressurePct;
      }
      await prisma.systemMetricSnapshot.create({
        data: {
          onlineUsers,
          liveNeshasstRooms,
          chatMessages15m,
          rpmTotal: rolling.rpmTotal,
          p95LatencyMs: rolling.p95LatencyMs,
          errorRatePct: rolling.errorRatePct,
          dbLatencyMs,
          dbSizeBytes: BigInt(Math.round(dbSizeBytes)),
          pgPoolActive: poolStats.activeCount,
          pgPoolIdle: poolStats.idleCount,
          pgPoolWaiting: poolStats.waitingCount,
          pgPoolMax: poolStats.max,
          heapUsedMb,
          rssMb,
          eventLoopLagMs,
          rateLimitKeys: rlStats.keys,
          typingStoreKeys: typingStats.keys,
          aiAvgLatencyMs: rolling.aiAvgLatencyMs,
          aiScansLastHour: rolling.aiScansLastHour,
          overallStatus: evaluation.overallStatus,
          domainScoresJson: JSON.stringify(domainScores),
        },
      });
      snapshotSaved = true;
    }

    // Periodic pruning of snapshots older than retentionDays (at most once per hour)
    const lastPruneMs = globalForTelemetrySvc.__yekhooneLastPruneMs ?? 0;
    if (now.getTime() - lastPruneMs >= 60 * 60 * 1000) {
      globalForTelemetrySvc.__yekhooneLastPruneMs = now.getTime();
      const cutoff = new Date(now.getTime() - config.retentionDays * 24 * 60 * 60 * 1000);
      await prisma.systemMetricSnapshot.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
    }

    // Persist new alerts with cooldown anti-spam + auto-resolve recovered non-test alerts
    const activeCodes = new Set(evaluation.triggeredAlerts.map((a) => a.code));
    const cooldownStart = new Date(now.getTime() - config.alertCooldownMinutes * 60 * 1000);

    for (const alert of evaluation.triggeredAlerts) {
      const existingRecent = await prisma.scaleAlertEvent.findFirst({
        where: {
          code: alert.code,
          isTest: false,
          OR: [
            { status: "open" },
            { createdAt: { gte: cooldownStart } },
          ],
        },
        select: { id: true },
      });

      if (!existingRecent) {
        await prisma.scaleAlertEvent.create({
          data: {
            domain: alert.domain,
            code: alert.code,
            severity: alert.severity,
            titleFa: alert.titleFa,
            detailFa: alert.detailFa,
            recommendedActionFa: alert.recommendedActionFa,
            metricValue: alert.metricValue,
            thresholdValue: alert.thresholdValue,
            unit: alert.unit,
            status: "open",
            isTest: false,
          },
        });
        newAlertsCreated += 1;

        if (config.notifySuperAdminsInApp) {
          const prefix = alert.severity === "critical" ? "🚨 اخطار بحرانی مقیاس" : "⚠️ هشدار مقیاس سرور";
          await notifySuperAdmins(
            `${prefix}: ${alert.titleFa}`,
            `${alert.detailFa} پیشنهاد اقدام: ${alert.recommendedActionFa}`
          );
        }
      }
    }

    // Auto-resolve recovered non-test open alerts
    const openNonTestAlerts = await prisma.scaleAlertEvent.findMany({
      where: { status: "open", isTest: false },
      select: { id: true, code: true },
    });
    const toResolveIds = openNonTestAlerts
      .filter((a) => !activeCodes.has(a.code))
      .map((a) => a.id);
    if (toResolveIds.length > 0) {
      await prisma.scaleAlertEvent.updateMany({
        where: { id: { in: toResolveIds } },
        data: { status: "resolved", resolvedAt: now },
      });
    }
  } catch (err) {
    console.warn("Telemetry persistence warning:", err);
  }

  return {
    timestamp: now.toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    nodeVersion: process.version,
    metrics: {
      ...metrics,
      rateLimitMaxKeys: rlStats.maxKeys,
      typingStoreMaxKeys: typingStats.maxKeys,
      apiWindowMinutes: rolling.windowMinutes,
      apiSampleCount: rolling.sampleCount,
      byDomain: rolling.byDomain,
      aiErrorCountLastHour: rolling.aiErrorCountLastHour,
    },
    evaluation,
    snapshotSaved,
    newAlertsCreated,
  };
}

/**
 * Lightweight background trigger invoked from `/api/health`.
 * Strictly throttled so health checks remain ultra-fast.
 */
export async function maybePersistScheduledSnapshot(): Promise<void> {
  const nowMs = Date.now();
  const lastSnapMs = globalForTelemetrySvc.__yekhooneLastSnapshotMs ?? 0;
  if (nowMs - lastSnapMs < 5 * 60 * 1000) return;
  await collectLiveTelemetryAndPersist({ forceSnapshot: false }).catch(() => {});
}

export async function createSimulatedTestAlert(actor: {
  id: string;
  fullName: string;
  role: string;
}) {
  const created = await prisma.scaleAlertEvent.create({
    data: {
      domain: "chat_notifications",
      code: "TEST_SIMULATION",
      severity: "warning",
      titleFa: "تست شبیه‌سازی اخطار رادار مقیاس",
      detailFa:
        "این یک اخطار آزمایشی برای اطمینان از صحت ذخیره لاگ و ارسال نوتیفیکیشن به مدیر ارشد است.",
      recommendedActionFa:
        "در شرایط واقعی، از این بخش می‌توانید راه‌حل آنی یا نقشه انتقال به میکروسرویس را اجرا کنید.",
      metricValue: 450,
      thresholdValue: 400,
      unit: "نفر",
      status: "open",
      isTest: true,
    },
  });

  await prisma.notification
    .create({
      data: {
        userId: actor.id,
        type: "system",
        title: "🧪 تست اخطار رادار مقیاس و سلامت سیستم",
        message:
          "سیستم ثبت لاگ و ارسال هشدار داخلی با موفقیت تست شد و آماده اعلام لحظه‌ای نیاز به میکروسرویس است.",
      },
    })
    .catch(() => {});

  await recordAuditLog({
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action: "SCALE_ALERT_TEST_SIMULATE",
    targetType: "ScaleAlertEvent",
    targetId: created.id,
    details: { isTest: true },
  });

  return created;
}

export async function getTelemetryHistory(range: "1h" | "24h" | "7d" | "30d") {
  const now = Date.now();
  const msMap: Record<"1h" | "24h" | "7d" | "30d", number> = {
    "1h": 60 * 60 * 1000,
    "24h": 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
  };
  const since = new Date(now - msMap[range]);

  const rows = await prisma.systemMetricSnapshot
    .findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      take: 500,
    })
    .catch(() => []);

  return rows.map((r) => ({
    id: r.id,
    onlineUsers: r.onlineUsers,
    liveNeshasstRooms: r.liveNeshasstRooms,
    chatMessages15m: r.chatMessages15m,
    rpmTotal: r.rpmTotal,
    p95LatencyMs: r.p95LatencyMs,
    errorRatePct: r.errorRatePct,
    dbLatencyMs: r.dbLatencyMs,
    dbSizeBytes: Number(r.dbSizeBytes),
    pgPoolActive: r.pgPoolActive,
    pgPoolIdle: r.pgPoolIdle,
    pgPoolWaiting: r.pgPoolWaiting,
    pgPoolMax: r.pgPoolMax,
    heapUsedMb: r.heapUsedMb,
    rssMb: r.rssMb,
    eventLoopLagMs: r.eventLoopLagMs,
    rateLimitKeys: r.rateLimitKeys,
    typingStoreKeys: r.typingStoreKeys,
    aiAvgLatencyMs: r.aiAvgLatencyMs,
    aiScansLastHour: r.aiScansLastHour,
    overallStatus: r.overallStatus,
    createdAt: r.createdAt.toISOString(),
  }));
}
