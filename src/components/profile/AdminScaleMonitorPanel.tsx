"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Database,
  Download,
  Gauge,
  HardDrive,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  type HealthSeverity,
  type MicroserviceCandidateStatus,
  type ScaleThresholds,
  THRESHOLD_DESCRIPTORS,
} from "@/lib/telemetry/scaleAdvisor";

interface MetricHistoryPoint {
  id: string;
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
  aiScansLastHour: number;
  overallStatus: string;
  createdAt: string;
}

interface ScaleAlertItem {
  id: string;
  domain: string;
  code: string;
  severity: "warning" | "critical";
  titleFa: string;
  detailFa: string;
  recommendedActionFa: string;
  metricValue: number;
  thresholdValue: number;
  unit: string;
  status: "open" | "acknowledged" | "resolved";
  isTest: boolean;
  acknowledgedByName?: string | null;
  createdAt: string;
}

interface EffectiveScaleConfigPayload {
  thresholds: ScaleThresholds;
  snapshotIntervalMinutes: number;
  retentionDays: number;
  alertCooldownMinutes: number;
  notifySuperAdminsInApp: boolean;
  updatedByName: string | null;
  updatedAt: string | null;
}

interface TelemetryResponsePayload {
  success: boolean;
  range: "1h" | "24h" | "7d" | "30d";
  live: {
    timestamp: string;
    uptimeSeconds: number;
    nodeVersion: string;
    metrics: {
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
      rateLimitMaxKeys: number;
      typingStoreMaxKeys: number;
      apiWindowMinutes: number;
      apiSampleCount: number;
    };
    evaluation: {
      overallStatus: HealthSeverity;
      overallScorePct: number;
      candidates: MicroserviceCandidateStatus[];
    };
  };
  history: MetricHistoryPoint[];
  alerts: ScaleAlertItem[];
  config: EffectiveScaleConfigPayload;
}

function toFa(v: number | string): string {
  return String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function formatUptimeFa(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${toFa(days)} روز و ${toFa(hours)} ساعت`;
  if (hours > 0) return `${toFa(hours)} ساعت و ${toFa(mins)} دقیقه`;
  return `${toFa(Math.max(1, mins))} دقیقه`;
}

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${toFa((mb / 1024).toFixed(2))} GB`;
  return `${toFa(mb.toFixed(1))} MB`;
}

function statusBadgeMeta(status: HealthSeverity) {
  if (status === "critical") {
    return {
      label: "بحرانی — آماده جداسازی میکروسرویس",
      short: "بحرانی",
      cls: "bg-rose-500/15 text-rose-300 border-rose-500/40",
      barCls: "bg-gradient-to-l from-rose-500 to-red-600",
    };
  }
  if (status === "warning") {
    return {
      label: "هشدار — بهینه‌سازی آنی توصیه می‌شود",
      short: "هشدار",
      cls: "bg-amber-500/15 text-amber-300 border-amber-500/40",
      barCls: "bg-gradient-to-l from-amber-400 to-orange-500",
    };
  }
  return {
    label: "سالم — معماری یکپارچه فعلی عالی است",
    short: "سالم",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    barCls: "bg-gradient-to-l from-emerald-400 to-teal-500",
  };
}

type TrendMetricKey =
  | "onlineUsers"
  | "p95LatencyMs"
  | "rssMb"
  | "eventLoopLagMs"
  | "pgPoolActive"
  | "dbLatencyMs";

const TREND_METRICS: ReadonlyArray<{ key: TrendMetricKey; label: string; unit: string }> = [
  { key: "onlineUsers", label: "کاربران آنلاین", unit: "نفر" },
  { key: "p95LatencyMs", label: "تأخیر P95 API", unit: "ms" },
  { key: "rssMb", label: "مصرف RAM (RSS)", unit: "MB" },
  { key: "eventLoopLagMs", label: "Event Loop Lag", unit: "ms" },
  { key: "pgPoolActive", label: "اتصال فعال DB", unit: "اتصال" },
  { key: "dbLatencyMs", label: "تأخیر DB", unit: "ms" },
];

export default function AdminScaleMonitorPanel({
  canManage,
  showToast,
}: {
  canManage: boolean;
  showToast?: (msg: string) => void;
}) {
  const [data, setData] = useState<TelemetryResponsePayload | null>(null);
  const [range, setRange] = useState<"1h" | "24h" | "7d" | "30d">("24h");
  const [trendMetric, setTrendMetric] = useState<TrendMetricKey>("onlineUsers");
  const [alertFilter, setAlertFilter] = useState<"all" | "open" | "acknowledged" | "resolved">("all");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedDomain, setExpandedDomain] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftConfig, setDraftConfig] = useState<EffectiveScaleConfigPayload | null>(null);

  const loadTelemetry = useCallback(
    async (opts?: { forceSnapshot?: boolean; silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ range });
        if (opts?.forceSnapshot) qs.set("refresh", "1");
        const res = await fetch(`/api/admin/telemetry?${qs.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "خطا در دریافت داده‌های رادار مقیاس");
        setData(json as TelemetryResponsePayload);
        setDraftConfig((prev) => prev ?? (json.config as EffectiveScaleConfigPayload));
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [range]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadTelemetry();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadTelemetry]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void loadTelemetry({ silent: true });
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [autoRefresh, loadTelemetry]);

  const runAction = async (
    action: "simulate_test_alert" | "capture_snapshot" | "acknowledge_alert" | "resolve_alert" | "clear_test_alerts",
    alertId?: string
  ) => {
    setBusyAction(alertId ? `${action}:${alertId}` : action);
    setError(null);
    try {
      const res = await fetch("/api/admin/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, alertId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "خطا در اجرای عملیات");
      showToast?.(json.message || "عملیات انجام شد.");
      if (action === "simulate_test_alert" && typeof window !== "undefined") {
        window.dispatchEvent(new Event("yekhoone:refresh-notifications"));
      }
      await loadTelemetry({ silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در اجرای عملیات");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftConfig) return;
    setBusyAction("save_config");
    setError(null);
    try {
      const res = await fetch("/api/admin/telemetry", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thresholds: draftConfig.thresholds,
          snapshotIntervalMinutes: draftConfig.snapshotIntervalMinutes,
          retentionDays: draftConfig.retentionDays,
          alertCooldownMinutes: draftConfig.alertCooldownMinutes,
          notifySuperAdminsInApp: draftConfig.notifySuperAdminsInApp,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "خطا در ذخیره تنظیمات");
      setDraftConfig(json.config as EffectiveScaleConfigPayload);
      showToast?.(json.message || "تنظیمات با موفقیت ذخیره شد.");
      await loadTelemetry({ silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yekhoone-scale-telemetry-${range}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const overallMeta = data ? statusBadgeMeta(data.live.evaluation.overallStatus) : null;
  const openAlertsCount = data
    ? data.alerts.filter((a) => a.status === "open").length
    : 0;
  const filteredAlerts = data
    ? data.alerts.filter((a) => alertFilter === "all" || a.status === alertFilter)
    : [];

  const history = data?.history ?? [];
  const maxTrendVal = Math.max(
    1,
    ...history.map((pt) => Number(pt[trendMetric]) || 0)
  );
  const activeTrendMeta =
    TREND_METRICS.find((m) => m.key === trendMetric) || TREND_METRICS[0];

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Banner: Overall Scale Health & Quick Controls */}
      <section className="rounded-3xl bg-slate-900/70 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" />
                <span>رادار مانیتورینگ، لاگ و آمادگی میکروسرویس</span>
              </h2>
              {overallMeta && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${overallMeta.cls}`}
                >
                  {data?.live.evaluation.overallStatus === "healthy" ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>{overallMeta.label}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              پایش زنده ظرفیت سرور، ثبت خودکار تاریخچه در دیتابیس و هشدار پیش‌دستانه قبل از نیاز به جداسازی میکروسرویس
              {data ? ` • آپتایم: ${formatUptimeFa(data.live.uptimeSeconds)} • Node ${data.live.nodeVersion}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-bold text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>بروزرسانی ۳۰ثانیه‌ای</span>
            </label>

            <button
              type="button"
              onClick={() => void loadTelemetry({ forceSnapshot: true })}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>اسنپ‌شات تازه</span>
            </button>

            {canManage && (
              <button
                type="button"
                onClick={() => void runAction("simulate_test_alert")}
                disabled={busyAction === "simulate_test_alert"}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>تست اخطار</span>
              </button>
            )}

            <a
              href={`/api/admin/telemetry?range=${range}&format=csv`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-sky-300 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </a>

            <button
              type="button"
              onClick={handleExportJson}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Live Vitals Strip */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
            {[
              {
                label: "کاربران آنلاین (۵د)",
                value: `${toFa(data.live.metrics.onlineUsers)} نفر`,
                sub: `${toFa(data.live.metrics.chatMessages15m)} پیام چت (۱۵د)`,
                icon: Users,
                cls: "text-sky-300",
              },
              {
                label: "اتاق‌های نشست زنده",
                value: `${toFa(data.live.metrics.liveNeshasstRooms)} اتاق`,
                sub: "ارتباط WebRTC",
                icon: Video,
                cls: "text-amber-300",
              },
              {
                label: "مصرف حافظه RAM",
                value: `${toFa(Math.round(data.live.metrics.rssMb))} MB`,
                sub: `Heap: ${toFa(Math.round(data.live.metrics.heapUsedMb))} MB`,
                icon: HardDrive,
                cls: "text-violet-300",
              },
              {
                label: "Event Loop Lag",
                value: `${toFa(data.live.metrics.eventLoopLagMs)} ms`,
                sub: `کلید موقت: ${toFa(data.live.metrics.rateLimitKeys + data.live.metrics.typingStoreKeys)}`,
                icon: Cpu,
                cls: "text-emerald-300",
              },
              {
                label: "Pool دیتابیس",
                value: `${toFa(data.live.metrics.pgPoolActive)}/${toFa(data.live.metrics.pgPoolMax)}`,
                sub: `صف: ${toFa(data.live.metrics.pgPoolWaiting)} • ${toFa(data.live.metrics.dbLatencyMs)}ms • ${formatMb(data.live.metrics.dbSizeBytes)}`,
                icon: Database,
                cls: "text-teal-300",
              },
              {
                label: "ترافیک و خطا API",
                value: `${toFa(data.live.metrics.rpmTotal)} RPM`,
                sub: `P95: ${toFa(data.live.metrics.p95LatencyMs)}ms • خطا: ${toFa(data.live.metrics.errorRatePct)}٪`,
                icon: Gauge,
                cls: "text-indigo-300",
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="p-3.5 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${kpi.cls}`} />
                    <span className="truncate">{kpi.label}</span>
                  </div>
                  <div className={`text-lg font-black ${kpi.cls}`}>{kpi.value}</div>
                  <div className="text-[10px] text-slate-500 truncate">{kpi.sub}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5 Microservice Candidates Readiness Matrix */}
      {data && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-amber-400" />
              <span>آمادگی جداسازی ۵ سرویس کاندید میکروسرویس</span>
            </h3>
            <span className="text-[11px] text-slate-400">
              روی هر کارت کلیک کنید تا دستورالعمل اقدام سریع و نقشه مهاجرت نمایش داده شود
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {data.live.evaluation.candidates.map((cand) => {
              const meta = statusBadgeMeta(cand.status);
              const isOpen = expandedDomain === cand.domain;
              return (
                <div
                  key={cand.domain}
                  className={`rounded-3xl bg-slate-900/65 border p-5 space-y-3 transition-colors ${
                    cand.status === "critical"
                      ? "border-rose-500/45"
                      : cand.status === "warning"
                      ? "border-amber-500/40"
                      : "border-slate-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-black text-white">{cand.titleFa}</h4>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.cls}`}
                        >
                          {meta.short} • {toFa(cand.pressurePct)}٪
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{cand.subtitleFa}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedDomain(isOpen ? null : cand.domain)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-[11px] font-bold text-slate-300 cursor-pointer shrink-0"
                    >
                      <span>Playbook</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-800/80">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${meta.barCls}`}
                      style={{ width: `${Math.max(4, cand.pressurePct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-300 font-bold">
                      {cand.primaryMetricLabel}:{" "}
                      <span className="text-white">{cand.currentValueLabel}</span>
                    </span>
                    <span className="text-slate-500">{cand.thresholdLabel}</span>
                  </div>

                  {isOpen && (
                    <div className="pt-3 border-t border-slate-800/80 space-y-3 text-xs">
                      <div className="text-[11px] text-sky-300 font-bold">
                        استک پیشنهادی در صورت جداسازی:{" "}
                        <span className="text-white font-mono" dir="ltr">
                          {cand.recommendedStack}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-2xl bg-slate-950/80 border border-emerald-500/20 space-y-1.5">
                          <div className="text-[11px] font-black text-emerald-300">
                            راه‌حل آنی (۵ دقیقه‌ای)
                          </div>
                          <ul className="space-y-1 pr-4 list-disc text-[11px] text-slate-300 leading-relaxed">
                            {cand.instantFixes.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-950/80 border border-amber-500/20 space-y-1.5">
                          <div className="text-[11px] font-black text-amber-300">
                            مراحل تبدیل به میکروسرویس
                          </div>
                          <ul className="space-y-1 pr-4 list-disc text-[11px] text-slate-300 leading-relaxed">
                            {cand.microserviceSteps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Historical Trend Chart */}
      <section className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-black text-white">
            روند تاریخی: {activeTrendMeta.label}{" "}
            <span className="text-xs font-normal text-slate-400">
              ({toFa(history.length)} اسنپ‌شات ثبت‌شده)
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["1h", "24h", "7d", "30d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  range === r
                    ? "bg-amber-500 text-slate-950 border-amber-400"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {r === "1h" ? "۱ ساعت" : r === "24h" ? "۲۴ ساعت" : r === "7d" ? "۷ روز" : "۳۰ روز"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TREND_METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setTrendMetric(m.key)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                trendMetric === m.key
                  ? "bg-sky-500/20 text-sky-200 border-sky-500/40"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {history.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-400">
            هنوز اسنپ‌شات تاریخی در این بازه ثبت نشده است. روی «اسنپ‌شات تازه» کلیک کنید تا اولین نقطه ثبت شود.
          </div>
        ) : (
          <div className="h-44 flex items-end gap-1 p-4 rounded-2xl bg-slate-950/80 border border-slate-800 overflow-x-auto">
            {history.slice(-60).map((pt) => {
              const val = Number(pt[trendMetric]) || 0;
              const hPct = Math.max(6, Math.round((val / maxTrendVal) * 100));
              const barColor =
                pt.overallStatus === "critical"
                  ? "bg-rose-500"
                  : pt.overallStatus === "warning"
                  ? "bg-amber-400"
                  : "bg-emerald-400/85";
              return (
                <div
                  key={pt.id}
                  title={`${new Date(pt.createdAt).toLocaleString("fa-IR")} — ${val} ${activeTrendMeta.unit}`}
                  className="flex-1 min-w-[6px] h-full flex items-end group"
                >
                  <div
                    className={`w-full rounded-t-md transition-all group-hover:opacity-100 opacity-85 ${barColor}`}
                    style={{ height: `${hPct}%` }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Alert Events Log */}
      <section className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <BellRing className="w-4 h-4 text-amber-400" />
            <span>تاریخچه لاگ اخطارها ({toFa(openAlertsCount)} اخطار باز)</span>
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "open", "acknowledged", "resolved"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAlertFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  alertFilter === st
                    ? "bg-white text-slate-950 border-white"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                {st === "all"
                  ? "همه"
                  : st === "open"
                  ? "باز"
                  : st === "acknowledged"
                  ? "بررسی‌شده"
                  : "حل‌شده"}
              </button>
            ))}
            {canManage && data?.alerts.some((a) => a.isTest) && (
              <button
                type="button"
                onClick={() => void runAction("clear_test_alerts")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] font-bold cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>حذف تست‌ها</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredAlerts.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <span>هیچ اخطاری در این فیلتر ثبت نشده است. وضعیت سامانه پایدار است.</span>
            </div>
          ) : (
            filteredAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 rounded-2xl bg-slate-950/85 border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  alert.severity === "critical"
                    ? "border-rose-500/40"
                    : "border-amber-500/30"
                }`}
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-full border ${
                        alert.severity === "critical"
                          ? "bg-rose-500/15 text-rose-300 border-rose-500/35"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/35"
                      }`}
                    >
                      {alert.severity === "critical" ? "بحرانی" : "هشدار"}
                    </span>
                    {alert.isTest && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                        آزمایشی
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-slate-300">
                      {alert.status === "open"
                        ? "باز"
                        : alert.status === "acknowledged"
                        ? "بررسی‌شده"
                        : "حل‌شده"}
                    </span>
                    <span className="text-slate-500">
                      {new Date(alert.createdAt).toLocaleString("fa-IR")}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-black text-white">
                    {alert.titleFa}
                  </div>
                  <p className="text-xs text-slate-300">{alert.detailFa}</p>
                  <p className="text-[11px] text-emerald-300">
                    اقدام پیشنهادی: {alert.recommendedActionFa}
                  </p>
                </div>

                {canManage && alert.status !== "resolved" && (
                  <div className="flex items-center gap-2 shrink-0">
                    {alert.status === "open" && (
                      <button
                        type="button"
                        onClick={() => void runAction("acknowledge_alert", alert.id)}
                        disabled={busyAction === `acknowledge_alert:${alert.id}`}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        دیدم
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void runAction("resolve_alert", alert.id)}
                      disabled={busyAction === `resolve_alert:${alert.id}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      حل شد
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Editable Thresholds Studio (Super Admin Only) */}
      {canManage && draftConfig && (
        <section className="rounded-3xl bg-slate-900/60 border border-slate-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-slate-800/40 transition-colors"
          >
            <div className="flex items-center gap-2 text-sm font-black text-white">
              <Sliders className="w-4 h-4 text-sky-400" />
              <span>تنظیم آستانه‌های اخطار و ذخیره لاگ (ویژه مدیر ارشد)</span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${settingsOpen ? "rotate-180" : ""}`}
            />
          </button>

          {settingsOpen && (
            <form
              onSubmit={handleSaveConfig}
              className="p-5 sm:p-6 border-t border-slate-800 space-y-5 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">
                    فاصله ثبت خودکار اسنپ‌شات (دقیقه)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={draftConfig.snapshotIntervalMinutes}
                    onChange={(e) =>
                      setDraftConfig((p) =>
                        p ? { ...p, snapshotIntervalMinutes: Number(e.target.value) || 5 } : p
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">
                    نگهداری لاگ در دیتابیس (روز)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={draftConfig.retentionDays}
                    onChange={(e) =>
                      setDraftConfig((p) =>
                        p ? { ...p, retentionDays: Number(e.target.value) || 30 } : p
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">
                    Cooldown ضداسپم اخطار (دقیقه)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={720}
                    value={draftConfig.alertCooldownMinutes}
                    onChange={(e) =>
                      setDraftConfig((p) =>
                        p ? { ...p, alertCooldownMinutes: Number(e.target.value) || 30 } : p
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer mt-4 sm:mt-0">
                  <input
                    type="checkbox"
                    checked={draftConfig.notifySuperAdminsInApp}
                    onChange={(e) =>
                      setDraftConfig((p) =>
                        p ? { ...p, notifySuperAdminsInApp: e.target.checked } : p
                      )
                    }
                    className="accent-emerald-500 w-4 h-4"
                  />
                  <span className="font-bold text-slate-200">
                    ارسال اخطار به زنگوله اعلان مدیر ارشد
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800/80">
                {THRESHOLD_DESCRIPTORS.map((desc) => (
                  <div key={desc.key}>
                    <label className="block text-slate-400 font-medium mb-1">
                      {desc.labelFa} ({desc.unit})
                    </label>
                    <input
                      type="number"
                      step={desc.key.includes("errorRate") ? "0.5" : "1"}
                      min={desc.min}
                      max={desc.max}
                      value={draftConfig.thresholds[desc.key]}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setDraftConfig((p) =>
                          p
                            ? {
                                ...p,
                                thresholds: { ...p.thresholds, [desc.key]: Number.isFinite(v) ? v : desc.min },
                              }
                            : p
                        );
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={busyAction === "save_config"}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{busyAction === "save_config" ? "در حال ذخیره..." : "ذخیره تنظیمات رادار"}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
