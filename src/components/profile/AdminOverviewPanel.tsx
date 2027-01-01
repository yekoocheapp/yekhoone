"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  HardDrive,
  Heart,
  History,
  Lock,
  MapPin,
  MessageSquare,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Video
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";

export interface AdminOverviewAuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface AdminOverviewMetrics {
  range: "7d" | "30d";
  rangeDays: number;
  generatedAt: string;
  anomalies: Array<{
    id: string;
    severity: "critical" | "warning" | "info";
    title: string;
    detail: string;
    targetTab: string;
  }>;
  actionRequired: {
    pendingProperties: number;
    oldestPendingHours: number | null;
    pendingReports: number;
    reviewingReports: number;
    pendingRoleRequests: number;
    highRiskAiProperties: number;
    suspectedRaidCount: number;
    pendingAgencyInvitations: number;
  };
  users: {
    total: number;
    verified: number;
    unverified: number;
    newInRange: number;
    newPrevRange: number;
    growthPercent: number | null;
    dau: number;
    wau: number;
    mau: number;
    totpEnabledUsers: number;
    totpEnabledAdmins: number;
    byRole: Record<string, number>;
    platforms: {
      android: number;
      ios: number;
      activePushAndroid: number;
      activePushIos: number;
      activePushWeb: number;
    };
  };
  agencies: {
    total: number;
    verified: number;
    unverified: number;
    invitations: {
      pending: number;
      accepted: number;
      expired: number;
      revoked: number;
    };
  };
  properties: {
    total: number;
    newInRange: number;
    newPrevRange: number;
    growthPercent: number | null;
    byModeration: {
      approved: number;
      pending: number;
      rejected: number;
      suspended: number;
    };
    byDealType: {
      sale: number;
      rent: number;
      barter: number;
      partnership: number;
    };
    byPostKind: {
      propertyListing: number;
      buyerRequest: number;
    };
    byPropertyType: Array<{ label: string; count: number }>;
    quality: {
      withoutImages: number;
      withVideoOrTour: number;
      exactLocation: number;
      approximateLocation: number;
      hiddenLocation: number;
    };
    conversion: {
      approvedCount: number;
      withViews: number;
      withFavorites: number;
      withChats: number;
      viewsRate: number;
      favoritesRate: number;
      chatsRate: number;
    };
    topDistricts: Array<{ district: string; city: string; count: number }>;
    topCities: Array<{ city: string; count: number }>;
  };
  supplyDemandGap: Array<{
    district: string;
    demandCount: number;
    supplyCount: number;
    gapScore: number;
  }>;
  topAgencies: Array<{
    id: string;
    name: string;
    isVerified: boolean;
    agentsCount: number;
    approvedProperties: number;
    rejectedProperties: number;
    totalProperties: number;
    rejectionRate: number;
  }>;
  engagement: {
    viewsTotal: number;
    viewsInRange: number;
    viewsPrevRange: number;
    viewsGrowthPercent: number | null;
    favoritesTotal: number;
    conversationsTotal: number;
    conversationsInRange: number;
    messagesTotal: number;
    messagesInRange: number;
    unreadMessages: number;
  };
  sessions: {
    total: number;
    live: number;
    scheduled: number;
    concluded: number;
    cancelled: number;
  };
  reports: {
    total: number;
    pending: number;
    reviewing: number;
    resolved: number;
    dismissed: number;
  };
  securityAndAi: {
    blacklistActive: number;
    blacklistTotal: number;
    blacklistSmsSent: number;
    evidence: {
      total: number;
      nsfwImage: number;
      abusiveText: number;
      both: number;
      fraud: number;
      legalHold: number;
    };
    aiDistribution: {
      totalAnalyzed: number;
      approve: number;
      review: number;
      holdSoft: number;
      blockPendingReview: number;
      suspectedRaid: number;
    };
    aiAccuracy: {
      totalFeedback: number;
      comparedCount: number;
      agreementCount: number;
      agreementRate: number | null;
      falsePositives: number;
      falseNegatives: number;
    };
  };
  operations: {
    savedSearchesTotal: number;
    savedSearchesActive: number;
    messengerConnections: {
      total: number;
      active: number;
      telegram: number;
      bale: number;
      whatsapp: number;
      eitaa: number;
    };
    alertDelivery: {
      total: number;
      sent: number;
      failed: number;
      skipped: number;
      failureRate: number;
    };
    diskUsageBytes: {
      uploads: number;
      evidence: number;
      models: number;
      database: number;
      total: number;
    };
  };
  timeSeries: Array<{
    dateKey: string;
    label: string;
    users: number;
    properties: number;
    views: number;
  }>;
  auditLogs: {
    total: number;
  };
  unsupported: Array<{
    key: string;
    label: string;
    status: string;
    reason: string;
  }>;
}

const ROLE_LABELS: Record<string, string> = {
  buyer: "متقاضی مسکن",
  seller: "مالک",
  developer: "انبوه‌ساز / شرکت سازنده",
  agent: "مشاور املاک",
  agency: "مدیر املاک",
  admin: "مدیر ارشد سیستم"
};

const DEAL_TYPE_META: Array<{
  key: keyof AdminOverviewMetrics["properties"]["byDealType"];
  label: string;
  barClass: string;
  dotClass: string;
}> = [
  { key: "sale", label: "فروش", barClass: "bg-emerald-500", dotClass: "bg-emerald-400" },
  { key: "rent", label: "رهن و اجاره", barClass: "bg-amber-400", dotClass: "bg-amber-400" },
  { key: "partnership", label: "مشارکت در ساخت", barClass: "bg-purple-500", dotClass: "bg-purple-400" },
  { key: "barter", label: "معاوضه و تهاتر", barClass: "bg-pink-500", dotClass: "bg-pink-400" }
];

const AUDIT_ACTION_LABELS: Record<string, string> = {
  USER_VERIFY_TOGGLE: "تغییر وضعیت احراز کاربر",
  AGENCY_VERIFY_TOGGLE: "تغییر وضعیت احراز املاک",
  USER_ROLE_UPDATE: "تغییر نقش کاربر",
  PROPERTY_MODERATE: "ممیزی آگهی",
  PROPERTY_DELETE: "حذف آگهی",
  REPORT_RESOLVE: "رسیدگی به گزارش تخلف",
  USER_BLACKLIST: "مسدودسازی و لیست سیاه",
  USER_UNBAN: "رفع مسدودسازی کاربر",
  OFFENDER_NETWORK_ALERT: "ارسال هشدار شبکه‌ای"
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "۰ بایت";
  const units = ["بایت", "KB", "MB", "GB"];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  const formatted = idx === 0 ? Math.round(value).toString() : value.toFixed(1);
  return `${formatted} ${units[idx]}`;
}

function GrowthPill({ growth, newCount }: { growth: number | null; newCount: number }) {
  if (growth === null) {
    return (
      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
        <ArrowUpRight className="w-3 h-3" />
        <span>+{formatPersianNumber(newCount)} جدید</span>
      </span>
    );
  }
  const isUp = growth > 0;
  const isDown = growth < 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
        isUp
          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
          : isDown
          ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
          : "bg-slate-800 text-slate-300 border-slate-700"
      }`}
    >
      {isUp && <ArrowUpRight className="w-3 h-3" />}
      {isDown && <ArrowDownRight className="w-3 h-3" />}
      <span>{isUp ? "+" : ""}{formatPersianNumber(growth)}٪</span>
    </span>
  );
}

function ProgressRow({
  label,
  value,
  max,
  barClass,
  subLabel
}: {
  label: string;
  value: number;
  max: number;
  barClass: string;
  subLabel?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-200 font-medium">{label}</span>
        <span className="text-slate-400 font-mono">
          <strong className="text-white">{formatPersianNumber(value)}</strong>
          {subLabel ? ` · ${subLabel}` : ""}
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
        <div className={`h-full rounded-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function csvEscape(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminOverviewPanel({
  metrics,
  recentAuditLogs,
  loading,
  range,
  onRangeChange,
  onRefresh,
  onNavigateTab,
  onSelectAuditLog
}: {
  metrics: AdminOverviewMetrics | null;
  recentAuditLogs: AdminOverviewAuditLog[];
  loading: boolean;
  range: "7d" | "30d";
  onRangeChange: (nextRange: "7d" | "30d") => void;
  onRefresh: () => void;
  onNavigateTab: (tab: string) => void;
  onSelectAuditLog: (log: AdminOverviewAuditLog) => void;
}) {
  const [trendSeries, setTrendSeries] = useState<"views" | "users" | "properties">("views");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const handleExportCsv = () => {
    if (!metrics) return;
    const rows: Array<Array<string | number>> = [
      ["بخش", "شاخص", "مقدار"],
      ["بازه زمانی", "تعداد روز", metrics.rangeDays],
      ["کاربران", "کل کاربران", metrics.users.total],
      ["کاربران", "احرازشده", metrics.users.verified],
      ["کاربران", "جدید در بازه", metrics.users.newInRange],
      ["کاربران", "DAU / WAU / MAU", `${metrics.users.dau} / ${metrics.users.wau} / ${metrics.users.mau}`],
      ["املاک", "کل آژانس‌ها", metrics.agencies.total],
      ["املاک", "پروانه‌دار", metrics.agencies.verified],
      ["آگهی‌ها", "کل", metrics.properties.total],
      ["آگهی‌ها", "منتشرشده", metrics.properties.byModeration.approved],
      ["آگهی‌ها", "در صف ممیزی", metrics.properties.byModeration.pending],
      ["آگهی‌ها", "ردشده", metrics.properties.byModeration.rejected],
      ["آگهی‌ها", "تعلیق‌شده", metrics.properties.byModeration.suspended],
      ["تعامل", "بازدید کل", metrics.engagement.viewsTotal],
      ["تعامل", "بازدید در بازه", metrics.engagement.viewsInRange],
      ["تعامل", "کل نشان‌شده‌ها", metrics.engagement.favoritesTotal],
      ["تعامل", "کل چت‌ها", metrics.engagement.conversationsTotal],
      ["تعامل", "کل پیام‌ها", metrics.engagement.messagesTotal],
      ["امنیت و AI", "لیست سیاه فعال", metrics.securityAndAi.blacklistActive],
      ["امنیت و AI", "کل مدارک بایگانی", metrics.securityAndAi.evidence.total],
      ["امنیت و AI", "نرخ توافق AI و مدیر (٪)", metrics.securityAndAi.aiAccuracy.agreementRate ?? "-"],
      ["عملیات", "گوش‌به‌زنگ فعال", metrics.operations.savedSearchesActive],
      ["عملیات", "اتصال فعال ربات‌ها", metrics.operations.messengerConnections.active],
      ["عملیات", "نرخ خطای ارسال اعلان (٪)", metrics.operations.alertDelivery.failureRate],
      ["دیسک", "مصرف کل (بایت)", metrics.operations.diskUsageBytes.total],
      [],
      ["تاریخ", "کاربران جدید", "آگهی‌های جدید", "بازدیدها"]
    ];

    for (const pt of metrics.timeSeries) {
      rows.push([pt.dateKey, pt.users, pt.properties, pt.views]);
    }

    const csv = "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yekhoone-macro-stats-${metrics.range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (loading && !metrics) {
    return (
      <div className="p-12 text-center text-slate-400 rounded-3xl bg-slate-900/60 border border-slate-800">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-amber-400" />
        <span className="text-sm font-bold">در حال محاسبه شاخص‌های کلان و تحلیلی سامانه...</span>
      </div>
    );
  }

  if (!metrics) return null;

  // Chart calculations
  const series = metrics.timeSeries;
  const chartMeta =
    trendSeries === "views"
      ? { label: "بازدید کل سایت", stroke: "#38bdf8", fill: "rgba(56,189,248,0.18)", dot: "#38bdf8" }
      : trendSeries === "users"
      ? { label: "ثبت‌نام کاربران جدید", stroke: "#34d399", fill: "rgba(52,211,153,0.18)", dot: "#34d399" }
      : { label: "آگهی‌های جدید ثبت‌شده", stroke: "#fbbf24", fill: "rgba(251,191,36,0.18)", dot: "#fbbf24" };

  const chartW = 720;
  const chartH = 210;
  const padTop = 20;
  const padBottom = 30;
  const padLeft = 18;
  const padRight = 40;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const values = series.map((s) => s[trendSeries]);
  const rawMax = Math.max(0, ...values);
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax];

  const points = series.map((pt, idx) => {
    const val = pt[trendSeries];
    const x = series.length <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (series.length - 1)) * plotW;
    const y = padTop + plotH - (val / (yMax || 1)) * plotH;
    return { ...pt, val, x, y, idx };
  });

  const linePath =
    points.length === 0
      ? ""
      : points.reduce((acc, pt, i, arr) => {
          if (i === 0) return `M ${pt.x} ${pt.y}`;
          const prev = arr[i - 1];
          const midX = (prev.x + pt.x) / 2;
          return `${acc} Q ${prev.x} ${prev.y}, ${midX} ${(prev.y + pt.y) / 2} T ${pt.x} ${pt.y}`;
        }, "");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : "";

  const activePoint = hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : points[points.length - 1] || null;
  const xLabelStep = series.length <= 7 ? 1 : 5;

  const dealTotal =
    metrics.properties.byDealType.sale +
    metrics.properties.byDealType.rent +
    metrics.properties.byDealType.barter +
    metrics.properties.byDealType.partnership;

  const totalLocationEntries =
    metrics.properties.quality.exactLocation +
    metrics.properties.quality.approximateLocation +
    metrics.properties.quality.hiddenLocation;

  const totalPropCount = Math.max(metrics.properties.total, 1);
  const withoutImagesPct = Math.round((metrics.properties.quality.withoutImages / totalPropCount) * 100);
  const withMediaPct = Math.round((metrics.properties.quality.withVideoOrTour / totalPropCount) * 100);
  const diskTotalSafe = Math.max(metrics.operations.diskUsageBytes.total, 1);
  const maxDistrictCount = Math.max(1, ...metrics.properties.topDistricts.map((d) => d.count));

  const actionItems = [
    {
      id: "pending_props",
      label: "آگهی در انتظار ممیزی",
      count: metrics.actionRequired.pendingProperties,
      hint:
        metrics.actionRequired.oldestPendingHours !== null && metrics.actionRequired.pendingProperties > 0
          ? `قدیمی‌ترین: ${formatPersianNumber(metrics.actionRequired.oldestPendingHours)} ساعت`
          : "صف خلوت است",
      tab: "properties",
      tone: metrics.actionRequired.pendingProperties > 0 ? "amber" : "slate"
    },
    {
      id: "pending_reports",
      label: "گزارش تخلف باز",
      count: metrics.actionRequired.pendingReports + metrics.actionRequired.reviewingReports,
      hint: `${formatPersianNumber(metrics.actionRequired.pendingReports)} جدید · ${formatPersianNumber(metrics.actionRequired.reviewingReports)} در حال بررسی`,
      tab: "reports",
      tone: metrics.actionRequired.pendingReports > 0 ? "rose" : "slate"
    },
    {
      id: "role_requests",
      label: "درخواست ارتقای رسته",
      count: metrics.actionRequired.pendingRoleRequests,
      hint: "مشاور / مدیر املاک",
      tab: "role_requests",
      tone: metrics.actionRequired.pendingRoleRequests > 0 ? "sky" : "slate"
    },
    {
      id: "ai_risky",
      label: "پرریسک AI / خرابکاری",
      count: metrics.actionRequired.highRiskAiProperties + metrics.actionRequired.suspectedRaidCount,
      hint: `${formatPersianNumber(metrics.actionRequired.suspectedRaidCount)} هشدار Raid`,
      tab: "properties",
      tone:
        metrics.actionRequired.highRiskAiProperties + metrics.actionRequired.suspectedRaidCount > 0
          ? "rose"
          : "emerald"
    },
    {
      id: "invitations",
      label: "دعوت‌نامه املاک معلق",
      count: metrics.actionRequired.pendingAgencyInvitations,
      hint: "در انتظار پذیرش مشاور",
      tab: "agencies",
      tone: metrics.actionRequired.pendingAgencyInvitations > 0 ? "purple" : "slate"
    }
  ];

  const toneStyles: Record<string, string> = {
    amber: "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15",
    rose: "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/15",
    sky: "border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/15",
    purple: "border-purple-500/40 bg-purple-500/10 text-purple-200 hover:bg-purple-500/15",
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15",
    slate: "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-3xl bg-slate-900/60 border border-slate-800">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-black text-white">مرکز فرماندهی و آمار کلان سامانه</h2>
          </div>
          <p className="text-[11px] text-slate-400">
            آخرین محاسبه:{" "}
            <span className="font-mono text-slate-300">
              {new Date(metrics.generatedAt).toLocaleString("fa-IR")}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => onRangeChange("7d")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                range === "7d" ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
              }`}
            >
              ۷ روزه
            </button>
            <button
              type="button"
              onClick={() => onRangeChange("30d")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                range === "30d" ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
              }`}
            >
              ۳۰ روزه
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>خروجی CSV</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loading ? "animate-spin" : ""}`} />
            <span>بروزرسانی</span>
          </button>
        </div>
      </div>

      {/* Smart Anomaly Banner */}
      {metrics.anomalies.length > 0 && (
        <div className="space-y-2">
          {metrics.anomalies.map((an) => (
            <button
              key={an.id}
              type="button"
              onClick={() => onNavigateTab(an.targetTab)}
              className={`w-full text-right p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                an.severity === "critical"
                  ? "bg-rose-500/10 border-rose-500/40 text-rose-200 hover:bg-rose-500/15"
                  : an.severity === "warning"
                  ? "bg-amber-500/10 border-amber-500/40 text-amber-200 hover:bg-amber-500/15"
                  : "bg-sky-500/10 border-sky-500/35 text-sky-200 hover:bg-sky-500/15"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-black">{an.title}</p>
                  <p className="text-[11px] opacity-85">{an.detail}</p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-950/60 border border-current/20 shrink-0">
                بررسی سریع
              </span>
            </button>
          ))}
        </div>
      )}

      {/* SECTION 1: Action Required Strip */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black text-slate-300 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>نوار اقدام فوری (کلیک برای رفتن به صف)</span>
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {actionItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateTab(item.tab)}
              className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer space-y-1 ${toneStyles[item.tone]}`}
            >
              <span className="block text-[11px] opacity-85 font-medium">{item.label}</span>
              <span className="block text-xl font-black font-mono">{formatPersianNumber(item.count)}</span>
              <span className="block text-[10px] opacity-75 truncate">{item.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 2: Macro KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* Users */}
        <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              کل کاربران
            </span>
            <GrowthPill growth={metrics.users.growthPercent} newCount={metrics.users.newInRange} />
          </div>
          <div className="text-2xl font-black text-white font-mono">{formatPersianNumber(metrics.users.total)}</div>
          <div className="text-[11px] text-emerald-400">
            {formatPersianNumber(metrics.users.verified)} احرازشده ·{" "}
            <span className="text-slate-400">{formatPersianNumber(metrics.users.unverified)} در انتظار</span>
          </div>
          <div className="pt-1.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>DAU: {formatPersianNumber(metrics.users.dau)}</span>
            <span>WAU: {formatPersianNumber(metrics.users.wau)}</span>
            <span>MAU: {formatPersianNumber(metrics.users.mau)}</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-400">
            <Smartphone className="w-3 h-3 text-sky-400 shrink-0" />
            <span>
              اندروید {formatPersianNumber(metrics.users.platforms.android)} · iOS{" "}
              {formatPersianNumber(metrics.users.platforms.ios)} · پوش{" "}
              {formatPersianNumber(
                metrics.users.platforms.activePushAndroid +
                  metrics.users.platforms.activePushIos +
                  metrics.users.platforms.activePushWeb
              )}
            </span>
          </div>
        </div>

        {/* Properties */}
        <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              آگهی‌های منتشرشده
            </span>
            <GrowthPill growth={metrics.properties.growthPercent} newCount={metrics.properties.newInRange} />
          </div>
          <div className="text-2xl font-black text-amber-400 font-mono">
            {formatPersianNumber(metrics.properties.byModeration.approved)}
          </div>
          <div className="text-[11px] text-slate-400">
            از کل <strong className="text-slate-200">{formatPersianNumber(metrics.properties.total)}</strong> فایل ثبت‌شده
          </div>
          <div className="pt-1.5 border-t border-slate-800/80 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
            <span className="text-amber-300">صف: {formatPersianNumber(metrics.properties.byModeration.pending)}</span>
            <span className="text-rose-300">رد: {formatPersianNumber(metrics.properties.byModeration.rejected)}</span>
            <span className="text-slate-300">تعلیق: {formatPersianNumber(metrics.properties.byModeration.suspended)}</span>
          </div>
        </div>

        {/* Agencies */}
        <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-purple-400" />
              دپارتمان‌ها و املاک
            </span>
          </div>
          <div className="text-2xl font-black text-purple-400 font-mono">
            {formatPersianNumber(metrics.agencies.total)}
          </div>
          <div className="text-[11px] text-purple-300">
            {formatPersianNumber(metrics.agencies.verified)} دارای پروانه ·{" "}
            <span className="text-slate-400">{formatPersianNumber(metrics.agencies.unverified)} تأییدنشده</span>
          </div>
          <div className="pt-1.5 border-t border-slate-800/80 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
            <span>دعوت باز: {formatPersianNumber(metrics.agencies.invitations.pending)}</span>
            <span className="text-emerald-300">پذیرفته: {formatPersianNumber(metrics.agencies.invitations.accepted)}</span>
          </div>
        </div>

        {/* Site-wide Views */}
        <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              بازدید کل سامانه
            </span>
            <GrowthPill growth={metrics.engagement.viewsGrowthPercent} newCount={metrics.engagement.viewsInRange} />
          </div>
          <div className="text-2xl font-black text-sky-400 font-mono">
            {formatPersianNumber(metrics.engagement.viewsInRange)}
          </div>
          <div className="text-[11px] text-slate-400">
            در {formatPersianNumber(metrics.rangeDays)} روز اخیر · کل:{" "}
            <strong className="text-slate-200">{formatPersianNumber(metrics.engagement.viewsTotal)}</strong>
          </div>
          <div className="pt-1.5 border-t border-slate-800/80 flex items-center gap-1.5 text-[10px] text-pink-300">
            <Heart className="w-3 h-3" />
            <span>{formatPersianNumber(metrics.engagement.favoritesTotal)} نشان‌شده فعال در کل سایت</span>
          </div>
        </div>

        {/* Chats & Sessions */}
        <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
              گفتگوها و نشست‌ها
            </span>
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {formatPersianNumber(metrics.engagement.conversationsTotal)}
          </div>
          <div className="text-[11px] text-cyan-300">
            +{formatPersianNumber(metrics.engagement.conversationsInRange)} چت جدید ·{" "}
            {formatPersianNumber(metrics.engagement.messagesInRange)} پیام
          </div>
          <div className="pt-1.5 border-t border-slate-800/80 flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-400">
            <span className="text-emerald-300">نشست زنده: {formatPersianNumber(metrics.sessions.live)}</span>
            <span>زمان‌بندی: {formatPersianNumber(metrics.sessions.scheduled)}</span>
            <span>کل: {formatPersianNumber(metrics.sessions.total)}</span>
          </div>
        </div>
      </div>

      {/* SECTION 3: Market, Trend Chart, Geography, Supply vs Demand & Agencies */}
      <div className="space-y-4">
        {/* Daily Trend Chart */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400" />
                <span>روند روزانه سامانه ({formatPersianNumber(metrics.rangeDays)} روز اخیر)</span>
              </h3>
              {activePoint && (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {activePoint.label} ({activePoint.dateKey}):{" "}
                  <strong className="text-white font-mono">{formatPersianNumber(activePoint.val)}</strong>{" "}
                  {chartMeta.label}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
              {[
                { id: "views", label: "بازدیدها" },
                { id: "users", label: "کاربران جدید" },
                { id: "properties", label: "آگهی‌های جدید" }
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setTrendSeries(btn.id as "views" | "users" | "properties")}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    trendSeries === btn.id
                      ? "bg-slate-800 text-white border border-slate-600"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto" dir="ltr">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full min-w-[420px] h-52">
              {yTicks.map((tick) => {
                const y = padTop + plotH - (tick / (yMax || 1)) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke="rgba(148,163,184,0.12)"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={chartW - padRight + 8}
                      y={y + 3}
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {Math.round(tick)}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill={chartMeta.fill} />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke={chartMeta.stroke}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {points.map((pt, idx) => {
                const showLabel = idx % xLabelStep === 0 || idx === points.length - 1;
                const isActive = hoveredIdx === idx;
                return (
                  <g
                    key={pt.dateKey}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5 : series.length <= 10 ? 3.5 : 2}
                      fill={chartMeta.dot}
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                    {showLabel && (
                      <text
                        x={pt.x}
                        y={chartH - 8}
                        fill="#94a3b8"
                        fontSize="10"
                        textAnchor="middle"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Row: Deal Types + PostKind & PropertyType + Conversion Funnel */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Deal Types */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>ترکیب نوع معامله</span>
            </h3>
            <div className="space-y-2.5">
              {DEAL_TYPE_META.map((d) => {
                const val = metrics.properties.byDealType[d.key];
                const pct = dealTotal > 0 ? Math.round((val / dealTotal) * 100) : 0;
                return (
                  <ProgressRow
                    key={d.key}
                    label={d.label}
                    value={val}
                    max={Math.max(dealTotal, 1)}
                    barClass={d.barClass}
                    subLabel={`${formatPersianNumber(pct)}٪`}
                  />
                );
              })}
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>
                آگهی ملک:{" "}
                <strong className="text-white">{formatPersianNumber(metrics.properties.byPostKind.propertyListing)}</strong>
              </span>
              <span>
                تقاضای خریدار:{" "}
                <strong className="text-sky-300">{formatPersianNumber(metrics.properties.byPostKind.buyerRequest)}</strong>
              </span>
            </div>
          </div>

          {/* Property Types & Content Quality */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Video className="w-4 h-4 text-purple-400" />
              <span>نوع ملک و کیفیت محتوا</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {metrics.properties.byPropertyType.map((pt) => (
                <span
                  key={pt.label}
                  className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-200"
                >
                  {pt.label}: <strong className="text-amber-400 font-mono">{formatPersianNumber(pt.count)}</strong>
                </span>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-800 space-y-2 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">آگهی بدون عکس</span>
                <span className={`font-mono font-bold ${withoutImagesPct > 20 ? "text-rose-400" : "text-slate-200"}`}>
                  {formatPersianNumber(metrics.properties.quality.withoutImages)} ({formatPersianNumber(withoutImagesPct)}٪)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">دارای ویدیو یا تور مجازی</span>
                <span className="font-mono font-bold text-emerald-300">
                  {formatPersianNumber(metrics.properties.quality.withVideoOrTour)} ({formatPersianNumber(withMediaPct)}٪)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                  لوکیشن دقیق: {formatPersianNumber(metrics.properties.quality.exactLocation)}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300">
                  تقریبی: {formatPersianNumber(metrics.properties.quality.approximateLocation)}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
                  مخفی: {formatPersianNumber(metrics.properties.quality.hiddenLocation)}
                </span>
              </div>
              <p className="text-[10px] text-slate-500">
                از مجموع {formatPersianNumber(totalLocationEntries)} فایل دارای تنظیم نمایش موقعیت
              </p>
            </div>
          </div>

          {/* Conversion Funnel */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>قیف تبدیل آگهی‌های منتشرشده</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              از <strong className="text-white">{formatPersianNumber(metrics.properties.conversion.approvedCount)}</strong>{" "}
              آگهی فعال:
            </p>
            <div className="space-y-2.5">
              <ProgressRow
                label="حداقل ۱ بازدید گرفته"
                value={metrics.properties.conversion.withViews}
                max={Math.max(metrics.properties.conversion.approvedCount, 1)}
                barClass="bg-sky-500"
                subLabel={`${formatPersianNumber(metrics.properties.conversion.viewsRate)}٪`}
              />
              <ProgressRow
                label="حداقل ۱ نشان‌شده (Bookmark)"
                value={metrics.properties.conversion.withFavorites}
                max={Math.max(metrics.properties.conversion.approvedCount, 1)}
                barClass="bg-pink-500"
                subLabel={`${formatPersianNumber(metrics.properties.conversion.favoritesRate)}٪`}
              />
              <ProgressRow
                label="حداقل ۱ گفتگو/چت شروع شده"
                value={metrics.properties.conversion.withChats}
                max={Math.max(metrics.properties.conversion.approvedCount, 1)}
                barClass="bg-emerald-500"
                subLabel={`${formatPersianNumber(metrics.properties.conversion.chatsRate)}٪`}
              />
            </div>
          </div>
        </div>

        {/* Roles Breakdown */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            <span>توزیع نقش‌های کاربری فعال در سامانه</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center text-xs">
            {Object.entries(metrics.users.byRole).map(([r, cnt]) => (
              <div key={r} className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="block text-slate-400 text-[11px] mb-1">{ROLE_LABELS[r] || r}</span>
                <strong className="text-lg text-white font-mono">{formatPersianNumber(cnt)}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Row: Top Districts + Supply vs Demand Gap + Top Agencies */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Top Districts & Cities */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" />
              <span>محله‌ها و شهرهای برتر (عرضه فعال)</span>
            </h3>
            {metrics.properties.topDistricts.length === 0 ? (
              <p className="text-xs text-slate-500">هنوز آگهی منتشرشده‌ای ثبت نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {metrics.properties.topDistricts.map((d) => (
                  <ProgressRow
                    key={`${d.city}-${d.district}`}
                    label={`${d.district} (${d.city})`}
                    value={d.count}
                    max={maxDistrictCount}
                    barClass="bg-amber-500"
                  />
                ))}
              </div>
            )}
            {metrics.properties.topCities.length > 0 && (
              <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-1.5">
                {metrics.properties.topCities.map((c) => (
                  <span
                    key={c.city}
                    className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] text-slate-300"
                  >
                    {c.city}: {formatPersianNumber(c.count)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Supply vs Demand Gap */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-rose-400" />
              <span>شکاف عرضه و تقاضا (گوش‌به‌زنگ)</span>
            </h3>
            {metrics.supplyDemandGap.length === 0 ? (
              <p className="text-xs text-slate-500">
                هنوز گوش‌به‌زنگ محله‌محور فعالی برای محاسبه شکاف ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {metrics.supplyDemandGap.map((g) => (
                  <div
                    key={g.district}
                    className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{g.district}</p>
                      <p className="text-[10px] text-slate-400">
                        تقاضا: {formatPersianNumber(g.demandCount)} · عرضه فعال:{" "}
                        {formatPersianNumber(g.supplyCount)}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        g.gapScore >= 2
                          ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      نسبت {formatPersianNumber(g.gapScore)}x
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Agencies Leaderboard */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-purple-400" />
              <span>عملکرد برترین املاک‌ها</span>
            </h3>
            {metrics.topAgencies.length === 0 ? (
              <p className="text-xs text-slate-500">هنوز دپارتمان املاکی ثبت نشده است.</p>
            ) : (
              <div className="space-y-2">
                {metrics.topAgencies.map((ag) => (
                  <div
                    key={ag.id}
                    className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white truncate">{ag.name}</span>
                        {ag.isVerified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {formatPersianNumber(ag.agentsCount)} مشاور ·{" "}
                        {formatPersianNumber(ag.approvedProperties)} فایل فعال
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 ${
                        ag.rejectionRate >= 30
                          ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                          : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      رد {formatPersianNumber(ag.rejectionRate)}٪
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 4: Security, AI Moderation & Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Blacklist & 2FA */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>لیست سیاه و امنیت حساب</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("evidence")}
              className="text-[10px] text-amber-400 hover:underline cursor-pointer"
            >
              مدیریت
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <span className="block text-[10px] text-slate-400">مسدودی فعال</span>
              <strong className="text-lg text-rose-400 font-mono">
                {formatPersianNumber(metrics.securityAndAi.blacklistActive)}
              </strong>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <span className="block text-[10px] text-slate-400">پیامک هشدار ارسالی</span>
              <strong className="text-lg text-amber-300 font-mono">
                {formatPersianNumber(metrics.securityAndAi.blacklistSmsSent)}
              </strong>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              احراز دومرحله‌ای (2FA)
            </span>
            <span className="font-mono text-emerald-300">
              {formatPersianNumber(metrics.users.totpEnabledAdmins)} مدیر ·{" "}
              {formatPersianNumber(metrics.users.totpEnabledUsers)} کل
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>کل گزارش‌های رسیدگی‌شده</span>
            <span className="font-mono text-slate-200">
              {formatPersianNumber(metrics.reports.resolved)} تأیید ·{" "}
              {formatPersianNumber(metrics.reports.dismissed)} رد
            </span>
          </div>
        </div>

        {/* Evidence Archive */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>بایگانی مدارک تخلف</span>
            </h3>
            <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-200">
              کل: {formatPersianNumber(metrics.securityAndAi.evidence.total)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-slate-400">تصویر NSFW</span>
              <strong className="text-rose-300 font-mono">
                {formatPersianNumber(metrics.securityAndAi.evidence.nsfwImage)}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-slate-400">الفاظ رکیک</span>
              <strong className="text-amber-300 font-mono">
                {formatPersianNumber(metrics.securityAndAi.evidence.abusiveText)}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-slate-400">ترکیبی</span>
              <strong className="text-orange-300 font-mono">
                {formatPersianNumber(metrics.securityAndAi.evidence.both)}
              </strong>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-slate-400">کلاهبرداری</span>
              <strong className="text-purple-300 font-mono">
                {formatPersianNumber(metrics.securityAndAi.evidence.fraud)}
              </strong>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">پرونده‌های نگهداری حقوقی (Legal Hold)</span>
            <strong className="text-rose-300 font-mono">
              {formatPersianNumber(metrics.securityAndAi.evidence.legalHold)}
            </strong>
          </div>
        </div>

        {/* AI Moderation Health & Agreement */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-sky-400" />
              <span>سلامت AI ممیزی</span>
            </h3>
            <span className="px-2 py-0.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-[10px] font-bold text-sky-300">
              {formatPersianNumber(metrics.securityAndAi.aiDistribution.totalAnalyzed)} تحلیل
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-emerald-300">سالم</span>
              <strong className="font-mono text-white">
                {formatPersianNumber(metrics.securityAndAi.aiDistribution.approve)}
              </strong>
            </div>
            <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-amber-300">بررسی</span>
              <strong className="font-mono text-white">
                {formatPersianNumber(metrics.securityAndAi.aiDistribution.review)}
              </strong>
            </div>
            <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-orange-300">مشکوک</span>
              <strong className="font-mono text-white">
                {formatPersianNumber(metrics.securityAndAi.aiDistribution.holdSoft)}
              </strong>
            </div>
            <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex justify-between">
              <span className="text-rose-300">پرریسک</span>
              <strong className="font-mono text-white">
                {formatPersianNumber(metrics.securityAndAi.aiDistribution.blockPendingReview)}
              </strong>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-800 space-y-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">نرخ توافق AI با مدیر</span>
              <strong className="text-sky-300 font-mono">
                {metrics.securityAndAi.aiAccuracy.agreementRate !== null
                  ? `${formatPersianNumber(metrics.securityAndAi.aiAccuracy.agreementRate)}٪`
                  : "داده کافی نیست"}
              </strong>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>مثبت کاذب: {formatPersianNumber(metrics.securityAndAi.aiAccuracy.falsePositives)}</span>
              <span>منفی کاذب: {formatPersianNumber(metrics.securityAndAi.aiAccuracy.falseNegatives)}</span>
              <span>بازخورد: {formatPersianNumber(metrics.securityAndAi.aiAccuracy.totalFeedback)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 5: Operations, Bots & Disk Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Bots & Alert Delivery */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400" />
              <span>سلامت ربات‌ها و گوش‌به‌زنگ‌ها</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              {formatPersianNumber(metrics.operations.savedSearchesActive)} از{" "}
              {formatPersianNumber(metrics.operations.savedSearchesTotal)} گوش‌به‌زنگ فعال
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[11px]">
            {[
              { label: "تلگرام", val: metrics.operations.messengerConnections.telegram },
              { label: "واتساپ", val: metrics.operations.messengerConnections.whatsapp },
              { label: "بله", val: metrics.operations.messengerConnections.bale },
              { label: "ایتا", val: metrics.operations.messengerConnections.eitaa }
            ].map((b) => (
              <div key={b.label} className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="block text-slate-400 text-[10px]">{b.label}</span>
                <strong className="text-base text-white font-mono">{formatPersianNumber(b.val)}</strong>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-emerald-300">
              ارسال موفق: {formatPersianNumber(metrics.operations.alertDelivery.sent)}
            </span>
            <span className="text-slate-400">
              ردشده: {formatPersianNumber(metrics.operations.alertDelivery.skipped)}
            </span>
            <span
              className={`font-bold ${
                metrics.operations.alertDelivery.failureRate >= 10 ? "text-rose-400" : "text-slate-300"
              }`}
            >
              ناموفق: {formatPersianNumber(metrics.operations.alertDelivery.failed)} (
              {formatPersianNumber(metrics.operations.alertDelivery.failureRate)}٪)
            </span>
          </div>
        </div>

        {/* Real Disk Usage */}
        <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-amber-400" />
              <span>مصرف واقعی فضای دیسک</span>
            </h3>
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-300" dir="ltr">
              {formatBytes(metrics.operations.diskUsageBytes.total)}
            </span>
          </div>
          <div className="space-y-2.5">
            <ProgressRow
              label="تصاویر و فایل‌های آپلودشده (public/uploads)"
              value={metrics.operations.diskUsageBytes.uploads}
              max={diskTotalSafe}
              barClass="bg-sky-500"
              subLabel={formatBytes(metrics.operations.diskUsageBytes.uploads)}
            />
            <ProgressRow
              label="مدارک محرمانه (storage/evidence)"
              value={metrics.operations.diskUsageBytes.evidence}
              max={diskTotalSafe}
              barClass="bg-rose-500"
              subLabel={formatBytes(metrics.operations.diskUsageBytes.evidence)}
            />
            <ProgressRow
              label="مدل هوش مصنوعی محلی (models/hf-cache)"
              value={metrics.operations.diskUsageBytes.models}
              max={diskTotalSafe}
              barClass="bg-purple-500"
              subLabel={formatBytes(metrics.operations.diskUsageBytes.models)}
            />
            <ProgressRow
              label="دیتابیس PostgreSQL"
              value={metrics.operations.diskUsageBytes.database}
              max={diskTotalSafe}
              barClass="bg-emerald-500"
              subLabel={formatBytes(metrics.operations.diskUsageBytes.database)}
            />
          </div>
        </div>
      </div>

      {/* SECTION 6: Recent Audit Logs Feed */}
      <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-purple-400" />
            <span>آخرین وقایع نظارتی ({formatPersianNumber(metrics.auditLogs.total)} رویداد ثبت‌شده)</span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab("audit_logs")}
            className="text-xs font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
          >
            مشاهده دفترچه کامل ←
          </button>
        </div>
        {recentAuditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">هنوز رویداد نظارتی ثبت نشده است.</p>
        ) : (
          <div className="divide-y divide-slate-800/80 rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden">
            {recentAuditLogs.map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => onSelectAuditLog(log)}
                className="w-full px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-right hover:bg-slate-900/80 transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <UserCheck className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <strong className="text-white">{log.actorName}</strong>
                  <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] text-amber-300">
                    {AUDIT_ACTION_LABELS[log.action] || log.action}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {log.targetType}#{log.targetId.slice(0, 8)}
                  </span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono shrink-0">
                  {new Date(log.createdAt).toLocaleString("fa-IR")}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Unsupported Metrics Banner */}
      <div className="p-5 rounded-3xl bg-slate-900/40 border border-slate-800 space-y-2.5">
        <h4 className="text-xs font-bold text-slate-400 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-slate-500" />
          <span>شاخص‌های بدون زیرساخت داده‌ای (شفاف و غیرساختگی):</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {metrics.unsupported.map((u) => (
            <div
              key={u.key}
              className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-2"
            >
              <span className="text-slate-300">{u.label}</span>
              <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-[10px] text-slate-400 border border-slate-700 shrink-0">
                {u.reason}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
