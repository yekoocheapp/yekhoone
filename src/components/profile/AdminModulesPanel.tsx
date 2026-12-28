"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  History,
  Lock,
  MessageSquare,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  CORE_KERNEL_MODULES,
  DEFAULT_MODULE_STATES,
  MODULE_BY_ID,
  MODULE_CATEGORY_LABELS,
  MODULE_REGISTRY,
  type ModuleCategory,
  type ModuleDefinition,
  type ModuleId,
  type ModuleStateMap,
  type ModuleStatus,
} from "@yekhoone/shared";
import { formatPersianNumber } from "@/data/properties";
import { useModules } from "@/context/ModulesContext";

type PresetKey = "all_enabled" | "emergency_readonly" | "minimal_core";

interface LiveStatItem {
  count: number;
  label: string;
}

interface ModuleAuditLog {
  id: string;
  actorName: string;
  action: string;
  targetId: string;
  details?: string | null;
  createdAt: string;
}

interface PendingChange {
  kind: "single";
  moduleDef: ModuleDefinition;
  nextStatus: ModuleStatus;
}

interface PendingPreset {
  kind: "preset";
  preset: PresetKey;
  title: string;
  description: string;
}

const PRESET_CARDS: Array<{
  key: PresetKey;
  title: string;
  description: string;
  tone: string;
}> = [
  {
    key: "all_enabled",
    title: "فعال‌سازی همه (حالت عادی)",
    description: "تمام ۱۷ ماژول در وضعیت فعال قرار می‌گیرند.",
    tone: "bg-emerald-500/10 border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/20",
  },
  {
    key: "emergency_readonly",
    title: "فقط‌خواندنی بحران",
    description:
      "چت، نشست، ثبت آگهی، آژانس‌ها و تیکت‌ها فقط‌خواندنی می‌شوند و درگاه پرداخت بسته می‌شود.",
    tone: "bg-sky-500/10 border-sky-500/35 text-sky-200 hover:bg-sky-500/20",
  },
  {
    key: "minimal_core",
    title: "هسته حداقلی (سبک‌سازی)",
    description:
      "ماژول‌های غیرحیاتی خاموش می‌شوند و فقط نمایش آگهی، OTP و پنل مدیر باز می‌مانند.",
    tone: "bg-rose-500/10 border-rose-500/35 text-rose-200 hover:bg-rose-500/20",
  },
];

const STATUS_BADGE_MAP: Record<ModuleStatus, { label: string; className: string }> = {
  enabled: {
    label: "فعال",
    className: "bg-emerald-500/15 border-emerald-500/35 text-emerald-300",
  },
  readonly: {
    label: "فقط‌خواندنی",
    className: "bg-sky-500/15 border-sky-500/35 text-sky-300",
  },
  disabled: {
    label: "غیرفعال",
    className: "bg-rose-500/15 border-rose-500/35 text-rose-300",
  },
};

const PLATFORM_LABELS: Record<string, string> = {
  web: "Web",
  api: "API",
  mobile: "Mobile",
};

export default function AdminModulesPanel({
  showToast,
}: {
  showToast?: (msg: string) => void;
}) {
  const { refreshModules: refreshGlobalModules } = useModules();

  const [modules, setModules] = useState<ModuleStateMap>(DEFAULT_MODULE_STATES);
  const [liveStats, setLiveStats] = useState<Partial<Record<ModuleId, LiveStatItem>>>({});
  const [recentLogs, setRecentLogs] = useState<ModuleAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<"all" | ModuleCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedMsgId, setExpandedMsgId] = useState<ModuleId | null>(null);
  const [draftMessages, setDraftMessages] = useState<Partial<Record<ModuleId, string>>>({});
  const [logsOpen, setLogsOpen] = useState(false);

  const [confirmAction, setConfirmAction] = useState<PendingChange | PendingPreset | null>(null);

  const notify = useCallback(
    (msg: string) => {
      setSuccessMsg(msg);
      showToast?.(msg);
      setTimeout(() => setSuccessMsg((prev) => (prev === msg ? null : prev)), 4500);
    },
    [showToast]
  );

  const fetchModules = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch(`/api/admin/modules?_t=${Date.now()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت وضعیت ماژول‌ها");
      if (data.modules) {
        setModules(data.modules as ModuleStateMap);
      }
      if (data.liveStats) {
        setLiveStats(data.liveStats);
      }
      if (Array.isArray(data.recentLogs)) {
        setRecentLogs(data.recentLogs);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchModules();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchModules]);

  const applySingleUpdate = async (
    moduleId: ModuleId,
    patch: { status?: ModuleStatus; adminBypass?: boolean; customMessage?: string | null }
  ) => {
    setSavingId(moduleId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/modules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره تنظیمات ماژول");
      if (data.modules) setModules(data.modules as ModuleStateMap);
      if (data.liveStats) setLiveStats(data.liveStats);
      if (Array.isArray(data.recentLogs)) setRecentLogs(data.recentLogs);
      notify(data.message || "تنظیمات ماژول ذخیره شد.");
      await refreshGlobalModules();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در به‌روزرسانی ماژول");
    } finally {
      setSavingId(null);
    }
  };

  const applyPresetAction = async (preset: PresetKey) => {
    setSavingId(`preset:${preset}`);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/modules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در اعمال الگوی ماژول‌ها");
      if (data.modules) setModules(data.modules as ModuleStateMap);
      if (data.liveStats) setLiveStats(data.liveStats);
      if (Array.isArray(data.recentLogs)) setRecentLogs(data.recentLogs);
      notify(data.message || "الگوی ماژول‌ها با موفقیت اعمال شد.");
      await refreshGlobalModules();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در اعمال الگو");
    } finally {
      setSavingId(null);
    }
  };

  const handleStatusClick = (def: ModuleDefinition, nextStatus: ModuleStatus) => {
    const current = modules[def.id]?.status ?? "enabled";
    if (current === nextStatus) return;
    if (nextStatus === "enabled") {
      void applySingleUpdate(def.id, { status: "enabled" });
      return;
    }
    setConfirmAction({ kind: "single", moduleDef: def, nextStatus });
  };

  const summary = useMemo(() => {
    let enabled = 0;
    let readonly = 0;
    let disabled = 0;
    for (const def of MODULE_REGISTRY) {
      const st = modules[def.id]?.status ?? "enabled";
      if (st === "enabled") enabled++;
      else if (st === "readonly") readonly++;
      else disabled++;
    }
    return { total: MODULE_REGISTRY.length, enabled, readonly, disabled };
  }, [modules]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MODULE_REGISTRY.filter((def) => {
      if (categoryFilter !== "all" && def.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = `${def.label} ${def.description} ${def.id}`.toLowerCase();
      return hay.includes(q);
    });
  }, [categoryFilter, searchQuery]);

  const openConfirmLiveStat =
    confirmAction?.kind === "single"
      ? liveStats[confirmAction.moduleDef.id]
      : undefined;

  return (
    <div className="space-y-6 text-slate-100">
      {/* Feedback Banners */}
      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="text-emerald-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Safety Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-amber-500/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-black text-white">
                  {confirmAction.kind === "preset"
                    ? `اعمال الگوی «${confirmAction.title}»`
                    : confirmAction.nextStatus === "disabled"
                    ? "تأیید غیرفعال‌سازی ماژول"
                    : "تأیید تغییر به حالت فقط‌خواندنی"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {confirmAction.kind === "single" ? (
              <div className="space-y-3 text-xs leading-relaxed text-slate-300">
                <p>
                  شما در حال تغییر وضعیت{" "}
                  <strong className="text-white">«{confirmAction.moduleDef.label}»</strong> به{" "}
                  <strong
                    className={
                      confirmAction.nextStatus === "disabled"
                        ? "text-rose-300"
                        : "text-sky-300"
                    }
                  >
                    {confirmAction.nextStatus === "disabled" ? "غیرفعال کامل" : "فقط‌خواندنی"}
                  </strong>{" "}
                  هستید.
                </p>

                {openConfirmLiveStat && openConfirmLiveStat.count > 0 && (
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-amber-200 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      آمار زنده فعلی:{" "}
                      <strong>{formatPersianNumber(openConfirmLiveStat.count)}</strong>{" "}
                      {openConfirmLiveStat.label}
                    </span>
                  </div>
                )}

                {confirmAction.moduleDef.impactWarning && (
                  <p className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-slate-300">
                    {confirmAction.moduleDef.impactWarning}
                  </p>
                )}

                <p className="text-[11px] text-emerald-300/90">
                  هیچ داده‌ای از دیتابیس حذف نمی‌شود و هر زمان می‌توانید با یک کلیک ماژول را دوباره فعال کنید.
                </p>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <p>{confirmAction.description}</p>
                <p className="text-[11px] text-amber-300">
                  این تغییر به‌صورت آنی روی وب، API و اپلیکیشن موبایل اعمال و در دفترچه وقایع ثبت می‌شود.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (action.kind === "single") {
                    void applySingleUpdate(action.moduleDef.id, {
                      status: action.nextStatus,
                    });
                  } else {
                    void applyPresetAction(action.preset);
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-colors ${
                  confirmAction.kind === "single" && confirmAction.nextStatus === "readonly"
                    ? "bg-sky-600 hover:bg-sky-500 text-white"
                    : "bg-rose-600 hover:bg-rose-500 text-white"
                }`}
              >
                تأیید و اعمال آنی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header & KPI Strip */}
      <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Cpu className="w-5 h-5 text-amber-400" />
              <span>مرکز فرماندهی معماری ماژولار</span>
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              کنترل آنی و بدون آسیب تمام ماژول‌ها در وب، API و اپلیکیشن موبایل (اندروید و iOS) بدون نیاز به انتشار پیش‌نویس CMS.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchModules()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 transition-colors shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${loading ? "animate-spin" : ""}`} />
            <span>بروزرسانی زنده</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400">کل ماژول‌ها</p>
            <p className="text-xl font-black text-white mt-1">
              {formatPersianNumber(summary.total)}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/25">
            <p className="text-[11px] text-emerald-300/80">فعال</p>
            <p className="text-xl font-black text-emerald-300 mt-1">
              {formatPersianNumber(summary.enabled)}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-sky-500/5 border border-sky-500/25">
            <p className="text-[11px] text-sky-300/80">فقط‌خواندنی</p>
            <p className="text-xl font-black text-sky-300 mt-1">
              {formatPersianNumber(summary.readonly)}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-rose-500/5 border border-rose-500/25">
            <p className="text-[11px] text-rose-300/80">غیرفعال</p>
            <p className="text-xl font-black text-rose-300 mt-1">
              {formatPersianNumber(summary.disabled)}
            </p>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="space-y-2">
          <p className="text-[11px] font-bold text-slate-400">الگوهای سریع (Quick Presets):</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PRESET_CARDS.map((p) => (
              <button
                key={p.key}
                type="button"
                disabled={savingId !== null}
                onClick={() =>
                  setConfirmAction({
                    kind: "preset",
                    preset: p.key,
                    title: p.title,
                    description: p.description,
                  })
                }
                className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer disabled:opacity-50 ${p.tone}`}
              >
                <p className="text-xs font-black">{p.title}</p>
                <p className="text-[11px] opacity-80 mt-1 leading-relaxed">
                  {p.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Immutable Kernel Section */}
      <div className="rounded-3xl bg-emerald-950/20 border border-emerald-500/25 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-emerald-300 text-xs font-black">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>هسته تغییرناپذیر سامانه (همیشه فعال — ضدقفل‌شدن)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {CORE_KERNEL_MODULES.map((k) => (
            <div
              key={k.id}
              className="p-3 rounded-2xl bg-slate-950/60 border border-emerald-500/20 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-200">
                <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>{k.label}</span>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">{k.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              categoryFilter === "all"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800"
            }`}
          >
            همه ({formatPersianNumber(MODULE_REGISTRY.length)})
          </button>
          {(Object.keys(MODULE_CATEGORY_LABELS) as ModuleCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                categoryFilter === cat
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {MODULE_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی ماژول..."
            className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
          />
        </div>
      </div>

      {/* Modules Grid */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
          <span>در حال بارگذاری وضعیت ماژول‌ها...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredModules.map((def) => {
            const state = modules[def.id] ?? DEFAULT_MODULE_STATES[def.id];
            const stat = liveStats[def.id];
            const badge = STATUS_BADGE_MAP[state.status];
            const isSaving = savingId === def.id;
            const isMsgOpen = expandedMsgId === def.id;
            const isPhase2Isolated = true;
            const draftMsg =
              draftMessages[def.id] !== undefined
                ? draftMessages[def.id]!
                : state.customMessage || "";

            return (
              <div
                key={def.id}
                className={`rounded-3xl border p-5 space-y-4 transition-all ${
                  state.status === "disabled"
                    ? "bg-rose-950/15 border-rose-500/35"
                    : state.status === "readonly"
                    ? "bg-sky-950/15 border-sky-500/35"
                    : "bg-slate-900/60 border-slate-800"
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-black text-white">{def.label}</h3>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      {isPhase2Isolated && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                          ایزوله کامل ۱۰۰٪
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {def.description}
                    </p>
                  </div>
                </div>

                {/* Metadata Badges */}
                <div className="flex flex-wrap items-center gap-2 text-[10px]">
                  {def.platforms.map((p) => (
                    <span
                      key={p}
                      className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300 font-mono"
                    >
                      {PLATFORM_LABELS[p] || p}
                    </span>
                  ))}
                  {stat && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 font-bold">
                      <Activity className="w-3 h-3" />
                      <span>
                        {formatPersianNumber(stat.count)} {stat.label}
                      </span>
                    </span>
                  )}
                  {def.softDependencies?.map((depId) => (
                    <span
                      key={depId}
                      className="px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-400"
                    >
                      وابستگی نرم: {MODULE_BY_ID[depId]?.label || depId}
                    </span>
                  ))}
                </div>

                {/* 3-State Segmented Control */}
                <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleStatusClick(def, "enabled")}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                      state.status === "enabled"
                        ? "bg-emerald-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>فعال</span>
                  </button>

                  {def.supportsReadOnly && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleStatusClick(def, "readonly")}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                        state.status === "readonly"
                          ? "bg-sky-600 text-white shadow"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>فقط‌خواندنی</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleStatusClick(def, "disabled")}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                      state.status === "disabled"
                        ? "bg-rose-600 text-white shadow"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>غیرفعال</span>
                  </button>
                </div>

                {/* Admin Bypass + Custom Message Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px]">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-300">
                    <input
                      type="checkbox"
                      checked={state.adminBypass}
                      disabled={isSaving}
                      onChange={(e) =>
                        void applySingleUpdate(def.id, {
                          adminBypass: e.target.checked,
                        })
                      }
                      className="w-4 h-4 rounded accent-amber-500"
                    />
                    <span>دسترسی آزمایشی مدیر ارشد</span>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedMsgId(isMsgOpen ? null : def.id)
                    }
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-amber-300 transition-colors font-bold"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      {state.customMessage ? "ویرایش پیام سفارشی" : "پیام سفارشی به کاربر"}
                    </span>
                    {isMsgOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {isMsgOpen && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-2">
                    <textarea
                      rows={2}
                      maxLength={240}
                      value={draftMsg}
                      onChange={(e) =>
                        setDraftMessages((prev) => ({
                          ...prev,
                          [def.id]: e.target.value,
                        }))
                      }
                      placeholder={def.defaultDisabledMessage}
                      className="w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-500/50"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-500">
                        خالی گذاشتن باعث نمایش پیام پیش‌فرض استاندارد می‌شود.
                      </span>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void applySingleUpdate(def.id, {
                            customMessage: draftMsg.trim() || null,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] disabled:opacity-50"
                      >
                        ذخیره پیام
                      </button>
                    </div>
                  </div>
                )}

                {state.updatedAt && (
                  <p className="text-[10px] text-slate-500 font-mono">
                    آخرین تغییر: {new Date(state.updatedAt).toLocaleString("fa-IR")}
                    {state.updatedByName ? ` — ${state.updatedByName}` : ""}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible Recent Module Audit Logs */}
      <div className="rounded-3xl bg-slate-900/50 border border-slate-800 overflow-hidden">
        <button
          type="button"
          onClick={() => setLogsOpen((prev) => !prev)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-200 hover:bg-slate-800/40 transition-colors"
        >
          <span className="flex items-center gap-2">
            <History className="w-4 h-4 text-purple-400" />
            <span>آخرین تغییرات وضعیت ماژول‌ها ({formatPersianNumber(recentLogs.length)})</span>
          </span>
          {logsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {logsOpen && (
          <div className="px-5 pb-4 pt-1 border-t border-slate-800 space-y-2 max-h-72 overflow-y-auto">
            {recentLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">هنوز تغییری ثبت نشده است.</p>
            ) : (
              recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{log.actorName}</span>
                    <span className="text-amber-300 font-mono">{log.targetId}</span>
                    <span className="text-slate-500">{log.action}</span>
                  </div>
                  <span className="text-slate-500 font-mono">
                    {new Date(log.createdAt).toLocaleString("fa-IR")}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
