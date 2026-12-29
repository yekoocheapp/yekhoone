/**
 * Microservice-Readiness Evaluator & Action Playbook Engine for YeKhoone.
 * Pure TypeScript module (safe for both server and client rendering).
 */

export type MicroserviceDomain =
  | "chat_notifications"
  | "neshasst_webrtc"
  | "ai_moderation"
  | "database_core"
  | "core_runtime";

export type HealthSeverity = "healthy" | "warning" | "critical";

export interface ScaleThresholds {
  onlineUsersWarn: number;
  onlineUsersCrit: number;
  neshasstRoomsWarn: number;
  neshasstRoomsCrit: number;
  pgPoolUtilWarnPct: number;
  pgPoolUtilCritPct: number;
  dbLatencyWarnMs: number;
  dbLatencyCritMs: number;
  rssWarnMb: number;
  rssCritMb: number;
  eventLoopLagWarnMs: number;
  eventLoopLagCritMs: number;
  aiLatencyWarnMs: number;
  aiLatencyCritMs: number;
  errorRateWarnPct: number;
  errorRateCritPct: number;
  inMemoryKeysWarn: number;
  inMemoryKeysCrit: number;
  chatMsg15mWarn: number;
  chatMsg15mCrit: number;
}

export const DEFAULT_SCALE_THRESHOLDS: ScaleThresholds = {
  onlineUsersWarn: 400,
  onlineUsersCrit: 900,
  neshasstRoomsWarn: 15,
  neshasstRoomsCrit: 40,
  pgPoolUtilWarnPct: 70,
  pgPoolUtilCritPct: 88,
  dbLatencyWarnMs: 120,
  dbLatencyCritMs: 300,
  rssWarnMb: 1200,
  rssCritMb: 2048,
  eventLoopLagWarnMs: 60,
  eventLoopLagCritMs: 150,
  aiLatencyWarnMs: 2500,
  aiLatencyCritMs: 5000,
  errorRateWarnPct: 2,
  errorRateCritPct: 5,
  inMemoryKeysWarn: 5000,
  inMemoryKeysCrit: 15000,
  chatMsg15mWarn: 1500,
  chatMsg15mCrit: 5000,
};

export interface ThresholdDescriptor {
  key: keyof ScaleThresholds;
  labelFa: string;
  unit: string;
  min: number;
  max: number;
  group: MicroserviceDomain;
}

export const THRESHOLD_DESCRIPTORS: readonly ThresholdDescriptor[] = [
  { key: "onlineUsersWarn", labelFa: "هشدار کاربران آنلاین هم‌زمان", unit: "نفر", min: 5, max: 50000, group: "chat_notifications" },
  { key: "onlineUsersCrit", labelFa: "بحرانی کاربران آنلاین هم‌زمان", unit: "نفر", min: 10, max: 100000, group: "chat_notifications" },
  { key: "chatMsg15mWarn", labelFa: "هشدار پیام چت (۱۵ دقیقه)", unit: "پیام", min: 10, max: 100000, group: "chat_notifications" },
  { key: "chatMsg15mCrit", labelFa: "بحرانی پیام چت (۱۵ دقیقه)", unit: "پیام", min: 20, max: 200000, group: "chat_notifications" },
  { key: "neshasstRoomsWarn", labelFa: "هشدار اتاق‌های نشست زنده", unit: "اتاق", min: 2, max: 500, group: "neshasst_webrtc" },
  { key: "neshasstRoomsCrit", labelFa: "بحرانی اتاق‌های نشست زنده", unit: "اتاق", min: 4, max: 1000, group: "neshasst_webrtc" },
  { key: "pgPoolUtilWarnPct", labelFa: "هشدار اشغال Pool دیتابیس", unit: "٪", min: 20, max: 95, group: "database_core" },
  { key: "pgPoolUtilCritPct", labelFa: "بحرانی اشغال Pool دیتابیس", unit: "٪", min: 30, max: 100, group: "database_core" },
  { key: "dbLatencyWarnMs", labelFa: "هشدار تأخیر پینگ دیتابیس", unit: "ms", min: 20, max: 5000, group: "database_core" },
  { key: "dbLatencyCritMs", labelFa: "بحرانی تأخیر پینگ دیتابیس", unit: "ms", min: 50, max: 10000, group: "database_core" },
  { key: "aiLatencyWarnMs", labelFa: "هشدار زمان اسکن هوش مصنوعی", unit: "ms", min: 200, max: 30000, group: "ai_moderation" },
  { key: "aiLatencyCritMs", labelFa: "بحرانی زمان اسکن هوش مصنوعی", unit: "ms", min: 500, max: 60000, group: "ai_moderation" },
  { key: "rssWarnMb", labelFa: "هشدار مصرف رم (RSS)", unit: "MB", min: 150, max: 65536, group: "core_runtime" },
  { key: "rssCritMb", labelFa: "بحرانی مصرف رم (RSS)", unit: "MB", min: 256, max: 131072, group: "core_runtime" },
  { key: "eventLoopLagWarnMs", labelFa: "هشدار تأخیر Event Loop", unit: "ms", min: 10, max: 2000, group: "core_runtime" },
  { key: "eventLoopLagCritMs", labelFa: "بحرانی تأخیر Event Loop", unit: "ms", min: 20, max: 5000, group: "core_runtime" },
  { key: "inMemoryKeysWarn", labelFa: "هشدار کلیدهای حافظه موقت", unit: "کلید", min: 100, max: 25000, group: "core_runtime" },
  { key: "inMemoryKeysCrit", labelFa: "بحرانی کلیدهای حافظه موقت", unit: "کلید", min: 200, max: 35000, group: "core_runtime" },
  { key: "errorRateWarnPct", labelFa: "هشدار نرخ خطای 5xx", unit: "٪", min: 0.5, max: 50, group: "core_runtime" },
  { key: "errorRateCritPct", labelFa: "بحرانی نرخ خطای 5xx", unit: "٪", min: 1, max: 80, group: "core_runtime" },
] as const;

export interface LiveTelemetryMetricsInput {
  onlineUsers: number;
  liveNeshasstRooms: number;
  chatMessages15m: number;
  rpmTotal: number;
  p95LatencyMs: number;
  errorRatePct: number;
  dbLatencyMs: number;
  dbSizeBytes: number;
  pgPoolActive: number;
  pgPoolIdle: number;
  pgPoolWaiting: number;
  pgPoolMax: number;
  heapUsedMb: number;
  rssMb: number;
  eventLoopLagMs: number;
  rateLimitKeys: number;
  typingStoreKeys: number;
  aiAvgLatencyMs: number;
  aiP95LatencyMs: number;
  aiScansLastHour: number;
}

export interface MicroservicePlaybook {
  domain: MicroserviceDomain;
  titleFa: string;
  subtitleFa: string;
  recommendedStack: string;
  instantFixes: string[];
  microserviceSteps: string[];
}

export const MICROSERVICE_PLAYBOOKS: Record<MicroserviceDomain, MicroservicePlaybook> = {
  chat_notifications: {
    domain: "chat_notifications",
    titleFa: "سرویس چت لحظه‌ای و اعلان‌ها",
    subtitleFa: "مدیریت کاربران آنلاین، زنگوله اعلان‌ها و گفتگوهای هم‌زمان",
    recommendedStack: "Node.js / Go WebSocket + Redis Pub/Sub",
    instantFixes: [
      "فاصله Polling اعلان‌ها را از ۱۵ ثانیه به ۲۵–۳۰ ثانیه افزایش دهید.",
      "در صورت فشار لحظه‌ای، نمایشگر وضعیت تایپ (Typing) را موقتاً محدود کنید.",
      "در پنل «مدیریت ماژول‌ها» می‌توانید چت را موقتاً روی حالت فقط‌خواندنی بگذارید.",
    ],
    microserviceSteps: [
      "راه‌اندازی یک سرویس سبک WebSocket/SSE مستقل روی لیارا یا VPS جدا.",
      "اضافه کردن Redis Pub/Sub برای توزیع آنی پیام‌ها و اعلان‌ها بین کانتینرها.",
      "انتقال chatTypingStore از حافظه موقت سرور به Redis با TTL خودکار.",
    ],
  },
  neshasst_webrtc: {
    domain: "neshasst_webrtc",
    titleFa: "سرویس اتاق نشست آنلاین (WebRTC)",
    subtitleFa: "سیگنالینگ، ارتباط صوتی/تصویری و مدیریت جلسات قرارداد",
    recommendedStack: "Coturn (TURN) + LiveKit SFU روی VPS لینوکسی",
    instantFixes: [
      "حالت تصویری را برای جلسات جدید به فقط‌صوتی راهنمایی کنید تا پهنای باند کم شود.",
      "در صورت اختلال شبکه، از تب «مدیریت ماژول‌ها» اتاق‌های جدید را موقتاً محدود کنید.",
      "سلامت سرورهای STUN/TURN در متغیرهای محیطی را بررسی کنید.",
    ],
    microserviceSteps: [
      "خرید یک سرور VPS لینوکسی سبک با پورت‌های UDP باز (خارج از PaaS معمولی).",
      "نصب سرور اختصاصی Coturn یا LiveKit SFU برای مدیریت ده‌ها اتاق هم‌زمان.",
      "اتصال آدرس سرور جدید به تنظیمات WebRTC بدون دست زدن به رابط کاربری وب و موبایل.",
    ],
  },
  ai_moderation: {
    domain: "ai_moderation",
    titleFa: "موتور هوش مصنوعی ممیزی و NSFW",
    subtitleFa: "اسکن تصاویر، تشخیص محتوای نامناسب و تحلیل ریسک آگهی‌ها",
    recommendedStack: "Python FastAPI + ONNX/PyTorch روی سرور GPU",
    instantFixes: [
      "در تب «مدیریت ماژول‌ها»، ماژول AI را موقتاً روی حالت فقط‌خواندنی یا خاموش بگذارید تا CPU آزاد شود.",
      "اسکن دسته‌ای تصاویر را فقط در ساعات کم‌ترافیک (بامداد) اجرا کنید.",
    ],
    microserviceSteps: [
      "انتقال مدل‌های ONNX/ViT به یک میکروسرویس Python (FastAPI) مستقل.",
      "قرار دادن سرویس AI روی سرور GPU جدا (یا استفاده از صف پیام غیرهم‌زمان).",
      "فراخوانی سرویس جدید از طریق HTTP داخلی توسط میز ممیزی.",
    ],
  },
  database_core: {
    domain: "database_core",
    titleFa: "هسته دیتابیس PostgreSQL و Pool",
    subtitleFa: "صف اتصال‌ها، سرعت کوئری‌ها و ظرفیت ذخیره‌سازی داده",
    recommendedStack: "PgBouncer + Read-Replica روی PostgreSQL",
    instantFixes: [
      "متغیر PG_POOL_MAX در .env سرور را از ۱۵ به ۳۰–۴۵ افزایش دهید (در صورت داشتن رم کافی).",
      "منابع RAM/CPU دیتابیس را در پنل سرور ارتقا دهید.",
      "کوئری‌های سنگین پنل ادمین را در ساعات اوج ترافیک کمتر اجرا کنید.",
    ],
    microserviceSteps: [
      "قرار دادن PgBouncer در حالت Transaction Pooling جلوی PostgreSQL.",
      "اضافه کردن یک Read-Replica برای خواندن صفحات عمومی سئو، /explore و آمار ادمین.",
      "نگهداری دیتابیس اصلی صرفاً برای عملیات نوشتن (ثبت آگهی، پرداخت و چت).",
    ],
  },
  core_runtime: {
    domain: "core_runtime",
    titleFa: "هسته سرور، حافظه RAM و کش",
    subtitleFa: "پایداری Node.js، Event Loop، حافظه موقت Rate Limit و خطاهای 5xx",
    recommendedStack: "CDN + Redis + اجرای چند نمونه (Horizontal Scaling)",
    instantFixes: [
      "سایت را پشت CDN (ابر آروان / کلودفلر) قرار دهید تا فایل‌های استاتیک و کش سئو به سرور نرسند.",
      "RAM/CPU اپلیکیشن Next.js را در لیارا یا VPS یک پله ارتقا دهید.",
      "لاگ‌های اخیر خطای 5xx سرور را برای رفع باگ احتمالی بررسی کنید.",
    ],
    microserviceSteps: [
      "اضافه کردن Redis مشترک و انتقال rateLimitStore و کش‌های درون‌حافظه‌ای به آن.",
      "اجرای ۲ تا ۴ نمونه (Replica) هم‌زمان از Next.js پشت Load Balancer.",
      "فعال‌سازی نظارت خودکار Health Check روی /api/health برای ری‌استارت هوشمند.",
    ],
  },
};

export interface MicroserviceCandidateStatus {
  domain: MicroserviceDomain;
  titleFa: string;
  subtitleFa: string;
  recommendedStack: string;
  pressurePct: number;
  status: HealthSeverity;
  shouldSplitNow: boolean;
  primaryMetricLabel: string;
  currentValueLabel: string;
  thresholdLabel: string;
  instantFixes: string[];
  microserviceSteps: string[];
}

export interface CandidateAlert {
  domain: MicroserviceDomain;
  code: string;
  severity: "warning" | "critical";
  titleFa: string;
  detailFa: string;
  recommendedActionFa: string;
  metricValue: number;
  thresholdValue: number;
  unit: string;
}

export interface ScaleReadinessEvaluation {
  overallStatus: HealthSeverity;
  overallScorePct: number;
  candidates: MicroserviceCandidateStatus[];
  triggeredAlerts: CandidateAlert[];
}

function ratioPct(value: number, warn: number, crit: number): number {
  if (crit <= 0) return 0;
  if (value <= 0) return 0;
  if (value <= warn) {
    return Math.min(65, Math.round((value / Math.max(1, warn)) * 65));
  }
  const extra = Math.min(1, (value - warn) / Math.max(1, crit - warn));
  return Math.min(100, Math.round(65 + extra * 35));
}

function severityOf(value: number, warn: number, crit: number): HealthSeverity {
  if (value >= crit) return "critical";
  if (value >= warn) return "warning";
  return "healthy";
}

function worstStatus(...statuses: HealthSeverity[]): HealthSeverity {
  if (statuses.includes("critical")) return "critical";
  if (statuses.includes("warning")) return "warning";
  return "healthy";
}

export function sanitizeScaleThresholds(
  raw: Partial<ScaleThresholds> | null | undefined,
  base: ScaleThresholds = DEFAULT_SCALE_THRESHOLDS
): ScaleThresholds {
  const next: ScaleThresholds = { ...base };
  if (!raw || typeof raw !== "object") return next;

  for (const desc of THRESHOLD_DESCRIPTORS) {
    const val = raw[desc.key];
    if (typeof val === "number" && Number.isFinite(val)) {
      next[desc.key] = Math.max(desc.min, Math.min(desc.max, val));
    }
  }

  // Ensure crit is strictly >= warn for every pair
  const pairs: Array<[keyof ScaleThresholds, keyof ScaleThresholds]> = [
    ["onlineUsersWarn", "onlineUsersCrit"],
    ["neshasstRoomsWarn", "neshasstRoomsCrit"],
    ["pgPoolUtilWarnPct", "pgPoolUtilCritPct"],
    ["dbLatencyWarnMs", "dbLatencyCritMs"],
    ["rssWarnMb", "rssCritMb"],
    ["eventLoopLagWarnMs", "eventLoopLagCritMs"],
    ["aiLatencyWarnMs", "aiLatencyCritMs"],
    ["errorRateWarnPct", "errorRateCritPct"],
    ["inMemoryKeysWarn", "inMemoryKeysCrit"],
    ["chatMsg15mWarn", "chatMsg15mCrit"],
  ];
  for (const [w, c] of pairs) {
    if (next[c] < next[w]) next[c] = next[w];
  }

  return next;
}

export function evaluateMicroserviceReadiness(
  metrics: LiveTelemetryMetricsInput,
  thresholds: ScaleThresholds = DEFAULT_SCALE_THRESHOLDS
): ScaleReadinessEvaluation {
  const triggeredAlerts: CandidateAlert[] = [];

  const poolUtilPct =
    metrics.pgPoolMax > 0
      ? Math.round((metrics.pgPoolActive / metrics.pgPoolMax) * 100)
      : 0;
  const totalInMemKeys = metrics.rateLimitKeys + metrics.typingStoreKeys;
  const aiMetricMs = Math.max(metrics.aiAvgLatencyMs, metrics.aiP95LatencyMs);

  // 1. Chat & Notifications
  const onlineSev = severityOf(metrics.onlineUsers, thresholds.onlineUsersWarn, thresholds.onlineUsersCrit);
  const chatSev = severityOf(metrics.chatMessages15m, thresholds.chatMsg15mWarn, thresholds.chatMsg15mCrit);
  const chatStatus = worstStatus(onlineSev, chatSev);
  const chatPct = Math.max(
    ratioPct(metrics.onlineUsers, thresholds.onlineUsersWarn, thresholds.onlineUsersCrit),
    ratioPct(metrics.chatMessages15m, thresholds.chatMsg15mWarn, thresholds.chatMsg15mCrit)
  );
  if (onlineSev !== "healthy") {
    triggeredAlerts.push({
      domain: "chat_notifications",
      code: "ONLINE_USERS_HIGH",
      severity: onlineSev,
      titleFa:
        onlineSev === "critical"
          ? "بحرانی: کاربران آنلاین هم‌زمان از سقف ایمن عبور کردند"
          : "هشدار: افزایش چشمگیر کاربران آنلاین هم‌زمان",
      detailFa: `تعداد کاربران فعال ۵ دقیقه اخیر به ${metrics.onlineUsers} نفر رسیده است.`,
      recommendedActionFa:
        onlineSev === "critical"
          ? MICROSERVICE_PLAYBOOKS.chat_notifications.microserviceSteps[0]
          : MICROSERVICE_PLAYBOOKS.chat_notifications.instantFixes[0],
      metricValue: metrics.onlineUsers,
      thresholdValue:
        onlineSev === "critical" ? thresholds.onlineUsersCrit : thresholds.onlineUsersWarn,
      unit: "نفر",
    });
  }
  if (chatSev !== "healthy") {
    triggeredAlerts.push({
      domain: "chat_notifications",
      code: "CHAT_VOLUME_HIGH",
      severity: chatSev,
      titleFa: "افزایش فشار پیام‌های چت در ۱۵ دقیقه اخیر",
      detailFa: `حجم پیام‌های چت در ۱۵ دقیقه اخیر به ${metrics.chatMessages15m} پیام رسیده است.`,
      recommendedActionFa: MICROSERVICE_PLAYBOOKS.chat_notifications.microserviceSteps[0],
      metricValue: metrics.chatMessages15m,
      thresholdValue:
        chatSev === "critical" ? thresholds.chatMsg15mCrit : thresholds.chatMsg15mWarn,
      unit: "پیام",
    });
  }

  // 2. Neshasst WebRTC
  const neshasstStatus = severityOf(
    metrics.liveNeshasstRooms,
    thresholds.neshasstRoomsWarn,
    thresholds.neshasstRoomsCrit
  );
  const neshasstPct = ratioPct(
    metrics.liveNeshasstRooms,
    thresholds.neshasstRoomsWarn,
    thresholds.neshasstRoomsCrit
  );
  if (neshasstStatus !== "healthy") {
    triggeredAlerts.push({
      domain: "neshasst_webrtc",
      code: "NESHASST_ROOMS_HIGH",
      severity: neshasstStatus,
      titleFa:
        neshasstStatus === "critical"
          ? "بحرانی: زمان راه‌اندازی سرور TURN/LiveKit اختصاصی برای نشست"
          : "هشدار: افزایش اتاق‌های نشست آنلاین هم‌زمان",
      detailFa: `هم‌اکنون ${metrics.liveNeshasstRooms} اتاق نشست زنده در جریان است.`,
      recommendedActionFa:
        neshasstStatus === "critical"
          ? MICROSERVICE_PLAYBOOKS.neshasst_webrtc.microserviceSteps[1]
          : MICROSERVICE_PLAYBOOKS.neshasst_webrtc.instantFixes[0],
      metricValue: metrics.liveNeshasstRooms,
      thresholdValue:
        neshasstStatus === "critical"
          ? thresholds.neshasstRoomsCrit
          : thresholds.neshasstRoomsWarn,
      unit: "اتاق",
    });
  }

  // 3. AI Moderation
  const aiStatus =
    metrics.aiScansLastHour > 0
      ? severityOf(aiMetricMs, thresholds.aiLatencyWarnMs, thresholds.aiLatencyCritMs)
      : "healthy";
  const aiPct =
    metrics.aiScansLastHour > 0
      ? ratioPct(aiMetricMs, thresholds.aiLatencyWarnMs, thresholds.aiLatencyCritMs)
      : 0;
  if (aiStatus !== "healthy") {
    triggeredAlerts.push({
      domain: "ai_moderation",
      code: "AI_LATENCY_HIGH",
      severity: aiStatus,
      titleFa:
        aiStatus === "critical"
          ? "بحرانی: کندی موتور AI روی CPU — زمان انتقال به سرور GPU"
          : "هشدار: افزایش زمان پردازش اسکن هوش مصنوعی",
      detailFa: `زمان P95 اسکن AI به ${Math.round(aiMetricMs)}ms رسیده (${metrics.aiScansLastHour} اسکن در ساعت اخیر).`,
      recommendedActionFa:
        aiStatus === "critical"
          ? MICROSERVICE_PLAYBOOKS.ai_moderation.microserviceSteps[0]
          : MICROSERVICE_PLAYBOOKS.ai_moderation.instantFixes[0],
      metricValue: Math.round(aiMetricMs),
      thresholdValue:
        aiStatus === "critical" ? thresholds.aiLatencyCritMs : thresholds.aiLatencyWarnMs,
      unit: "ms",
    });
  }

  // 4. Database Core
  const poolSev =
    metrics.pgPoolWaiting > 0
      ? "critical"
      : severityOf(poolUtilPct, thresholds.pgPoolUtilWarnPct, thresholds.pgPoolUtilCritPct);
  const dbLatSev = severityOf(
    metrics.dbLatencyMs,
    thresholds.dbLatencyWarnMs,
    thresholds.dbLatencyCritMs
  );
  const dbStatus = worstStatus(poolSev, dbLatSev);
  const dbPct = Math.max(
    metrics.pgPoolWaiting > 0 ? 95 : 0,
    ratioPct(poolUtilPct, thresholds.pgPoolUtilWarnPct, thresholds.pgPoolUtilCritPct),
    ratioPct(metrics.dbLatencyMs, thresholds.dbLatencyWarnMs, thresholds.dbLatencyCritMs)
  );
  if (poolSev !== "healthy") {
    triggeredAlerts.push({
      domain: "database_core",
      code: "PG_POOL_SATURATED",
      severity: poolSev,
      titleFa:
        metrics.pgPoolWaiting > 0
          ? "بحرانی: صف انتظار اتصال به دیتابیس PostgreSQL تشکیل شد"
          : "هشدار: اشغال بالای Pool اتصال‌های دیتابیس",
      detailFa: `وضعیت Pool: ${metrics.pgPoolActive}/${metrics.pgPoolMax} فعال (${poolUtilPct}٪) و ${metrics.pgPoolWaiting} اتصال در صف انتظار.`,
      recommendedActionFa:
        poolSev === "critical"
          ? MICROSERVICE_PLAYBOOKS.database_core.microserviceSteps[0]
          : MICROSERVICE_PLAYBOOKS.database_core.instantFixes[0],
      metricValue: poolUtilPct,
      thresholdValue:
        poolSev === "critical" ? thresholds.pgPoolUtilCritPct : thresholds.pgPoolUtilWarnPct,
      unit: "٪",
    });
  }
  if (dbLatSev !== "healthy") {
    triggeredAlerts.push({
      domain: "database_core",
      code: "DB_LATENCY_HIGH",
      severity: dbLatSev,
      titleFa: "افزایش تأخیر پاسخ‌دهی دیتابیس PostgreSQL",
      detailFa: `تأخیر پینگ دیتابیس به ${metrics.dbLatencyMs}ms رسیده است.`,
      recommendedActionFa: MICROSERVICE_PLAYBOOKS.database_core.instantFixes[1],
      metricValue: metrics.dbLatencyMs,
      thresholdValue:
        dbLatSev === "critical" ? thresholds.dbLatencyCritMs : thresholds.dbLatencyWarnMs,
      unit: "ms",
    });
  }

  // 5. Core Runtime (RAM, Event Loop, In-memory stores, 5xx rate)
  const rssSev = severityOf(metrics.rssMb, thresholds.rssWarnMb, thresholds.rssCritMb);
  const loopSev = severityOf(
    metrics.eventLoopLagMs,
    thresholds.eventLoopLagWarnMs,
    thresholds.eventLoopLagCritMs
  );
  const memKeysSev = severityOf(
    totalInMemKeys,
    thresholds.inMemoryKeysWarn,
    thresholds.inMemoryKeysCrit
  );
  const errSev = severityOf(
    metrics.errorRatePct,
    thresholds.errorRateWarnPct,
    thresholds.errorRateCritPct
  );
  const runtimeStatus = worstStatus(rssSev, loopSev, memKeysSev, errSev);
  const runtimePct = Math.max(
    ratioPct(metrics.rssMb, thresholds.rssWarnMb, thresholds.rssCritMb),
    ratioPct(metrics.eventLoopLagMs, thresholds.eventLoopLagWarnMs, thresholds.eventLoopLagCritMs),
    ratioPct(totalInMemKeys, thresholds.inMemoryKeysWarn, thresholds.inMemoryKeysCrit),
    ratioPct(metrics.errorRatePct, thresholds.errorRateWarnPct, thresholds.errorRateCritPct)
  );
  if (rssSev !== "healthy") {
    triggeredAlerts.push({
      domain: "core_runtime",
      code: "MEMORY_PRESSURE",
      severity: rssSev,
      titleFa: "مصرف بالای حافظه RAM سرور اصلی",
      detailFa: `مصرف حافظه RSS به ${Math.round(metrics.rssMb)}MB (Heap: ${Math.round(metrics.heapUsedMb)}MB) رسیده است.`,
      recommendedActionFa: MICROSERVICE_PLAYBOOKS.core_runtime.instantFixes[1],
      metricValue: Math.round(metrics.rssMb),
      thresholdValue: rssSev === "critical" ? thresholds.rssCritMb : thresholds.rssWarnMb,
      unit: "MB",
    });
  }
  if (loopSev !== "healthy") {
    triggeredAlerts.push({
      domain: "core_runtime",
      code: "EVENT_LOOP_LAG",
      severity: loopSev,
      titleFa: "تأخیر در حلقه رویداد سرور (Event Loop Lag)",
      detailFa: `تأخیر حلقه رویداد به ${metrics.eventLoopLagMs}ms رسیده که نشان‌دهنده فشار CPU یا پردازش هم‌زمان سنگین است.`,
      recommendedActionFa: MICROSERVICE_PLAYBOOKS.core_runtime.microserviceSteps[1],
      metricValue: metrics.eventLoopLagMs,
      thresholdValue:
        loopSev === "critical" ? thresholds.eventLoopLagCritMs : thresholds.eventLoopLagWarnMs,
      unit: "ms",
    });
  }
  if (memKeysSev !== "healthy") {
    triggeredAlerts.push({
      domain: "core_runtime",
      code: "IN_MEMORY_STORE_HIGH",
      severity: memKeysSev,
      titleFa: "رشد بالای حافظه موقت Rate Limit / Typing — نیاز به Redis",
      detailFa: `تعداد کلیدهای درون‌حافظه‌ای به ${totalInMemKeys} کلید رسیده است.`,
      recommendedActionFa: MICROSERVICE_PLAYBOOKS.core_runtime.microserviceSteps[0],
      metricValue: totalInMemKeys,
      thresholdValue:
        memKeysSev === "critical" ? thresholds.inMemoryKeysCrit : thresholds.inMemoryKeysWarn,
      unit: "کلید",
    });
  }
  if (errSev !== "healthy") {
    triggeredAlerts.push({
      domain: "core_runtime",
      code: "API_ERROR_RATE_HIGH",
      severity: errSev,
      titleFa: "افزایش نرخ خطاهای سرور (5xx)",
      detailFa: `نرخ خطای سرور در ۱۵ دقیقه اخیر به ${metrics.errorRatePct}٪ رسیده است.`,
      recommendedActionFa: MICROSERVICE_PLAYBOOKS.core_runtime.instantFixes[2],
      metricValue: metrics.errorRatePct,
      thresholdValue:
        errSev === "critical" ? thresholds.errorRateCritPct : thresholds.errorRateWarnPct,
      unit: "٪",
    });
  }

  const candidates: MicroserviceCandidateStatus[] = [
    {
      ...MICROSERVICE_PLAYBOOKS.chat_notifications,
      pressurePct: chatPct,
      status: chatStatus,
      shouldSplitNow: chatStatus === "critical",
      primaryMetricLabel: "کاربران آنلاین / پیام چت",
      currentValueLabel: `${metrics.onlineUsers} نفر • ${metrics.chatMessages15m} پیام`,
      thresholdLabel: `آستانه بحرانی: ${thresholds.onlineUsersCrit} نفر / ${thresholds.chatMsg15mCrit} پیام`,
    },
    {
      ...MICROSERVICE_PLAYBOOKS.neshasst_webrtc,
      pressurePct: neshasstPct,
      status: neshasstStatus,
      shouldSplitNow: neshasstStatus === "critical",
      primaryMetricLabel: "اتاق‌های نشست زنده",
      currentValueLabel: `${metrics.liveNeshasstRooms} اتاق`,
      thresholdLabel: `آستانه بحرانی: ${thresholds.neshasstRoomsCrit} اتاق`,
    },
    {
      ...MICROSERVICE_PLAYBOOKS.ai_moderation,
      pressurePct: aiPct,
      status: aiStatus,
      shouldSplitNow: aiStatus === "critical",
      primaryMetricLabel: "زمان P95 اسکن AI",
      currentValueLabel:
        metrics.aiScansLastHour > 0
          ? `${Math.round(aiMetricMs)}ms (${metrics.aiScansLastHour} اسکن/ساعت)`
          : "بدون اسکن در ساعت اخیر",
      thresholdLabel: `آستانه بحرانی: ${thresholds.aiLatencyCritMs}ms`,
    },
    {
      ...MICROSERVICE_PLAYBOOKS.database_core,
      pressurePct: dbPct,
      status: dbStatus,
      shouldSplitNow: dbStatus === "critical",
      primaryMetricLabel: "اشغال Pool و تأخیر DB",
      currentValueLabel: `${metrics.pgPoolActive}/${metrics.pgPoolMax} (${poolUtilPct}٪) • ${metrics.dbLatencyMs}ms`,
      thresholdLabel: `آستانه بحرانی: ${thresholds.pgPoolUtilCritPct}٪ / ${thresholds.dbLatencyCritMs}ms`,
    },
    {
      ...MICROSERVICE_PLAYBOOKS.core_runtime,
      pressurePct: runtimePct,
      status: runtimeStatus,
      shouldSplitNow: runtimeStatus === "critical",
      primaryMetricLabel: "RAM و Event Loop",
      currentValueLabel: `${Math.round(metrics.rssMb)}MB • ${metrics.eventLoopLagMs}ms`,
      thresholdLabel: `آستانه بحرانی: ${thresholds.rssCritMb}MB / ${thresholds.eventLoopLagCritMs}ms`,
    },
  ];

  const overallStatus = worstStatus(...candidates.map((c) => c.status));
  const overallScorePct = Math.max(...candidates.map((c) => c.pressurePct), 0);

  return {
    overallStatus,
    overallScorePct,
    candidates,
    triggeredAlerts,
  };
}
