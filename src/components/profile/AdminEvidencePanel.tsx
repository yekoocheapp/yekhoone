"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Ban,
  CheckCircle2,
  RefreshCw,
  MessageSquareWarning,
  Search,
  ChevronLeft,
  UserX,
  ImageIcon,
  FileText,
  Clock
} from "lucide-react";

interface OffenderPostItem {
  key: string;
  userId: string | null;
  fullName: string;
  phone: string | null;
  contact: string | null;
  evidenceCount: number;
  imageCount: number;
  textCount: number;
  violationTypes: string[];
  latestIncidentAt: string;
  firstIncidentAt: string;
  maxNsfwScore: number | null;
  blacklist: {
    id: string;
    isActive: boolean;
    smsSent: boolean;
    reason: string;
    bannedBy: string;
    createdAt: string;
  } | null;
}

const VIOLATION_LABELS: Record<string, string> = {
  nsfw_image: "تصویر مستهجن / غیراخلاقی",
  abusive_text: "الفاظ رکیک / غیراخلاقی",
  both: "تصویر و متن غیرمجاز",
  fraud: "تخلف / کلاهبرداری"
};

export default function AdminEvidencePanel({ canManageUsers }: { canManageUsers: boolean }) {
  const [offenders, setOffenders] = useState<OffenderPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/evidence");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت پرونده متخلفان");
      setOffenders(Array.isArray(data.offenders) ? data.offenders : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/evidence")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در دریافت پرونده متخلفان");
        if (!cancelled) {
          setOffenders(Array.isArray(data.offenders) ? data.offenders : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const handleAction = async (
    item: OffenderPostItem,
    action: "send_sms" | "unban" | "blacklist"
  ) => {
    setBusyKey(`${item.key}:${action}`);
    setError(null);
    try {
      const res = await fetch("/api/admin/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          phone: item.phone,
          contact: item.contact,
          userId: item.userId,
          userName: item.fullName,
          blacklistId: item.blacklist?.id || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در انجام عملیات");

      flashToast(data.message || "عملیات با موفقیت انجام شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در انجام عملیات");
    } finally {
      setBusyKey(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return offenders;
    return offenders.filter(
      (o) =>
        o.fullName.toLowerCase().includes(q) ||
        (o.phone && o.phone.includes(q)) ||
        (o.contact && o.contact.toLowerCase().includes(q))
    );
  }, [offenders, search]);

  const activeBannedCount = offenders.filter((o) => o.blacklist?.isActive).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <span>پرونده متخلفان و بایگانی مدارک ({offenders.length} نفر · {activeBannedCount} مسدود)</span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-1">
            روی هر پست متخلف کلیک کنید تا صفحه اختصاصی پرونده شامل تمام مدارک جرم، تاریخ وقوع، متن و تصویر باز شود.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>بروزرسانی</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو بر اساس نام یا شماره متخلف..."
          className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-rose-500/60"
        />
      </div>

      {toast && (
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading && offenders.length === 0 ? (
        <div className="p-10 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-rose-400" />
          <span>در حال بارگذاری پرونده‌ها...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
          هیچ پرونده متخلفی یافت نشد.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isBanned = Boolean(item.blacklist?.isActive);
            const dossierHref = `/profile/evidence/${encodeURIComponent(item.key)}`;
            return (
              <div
                key={item.key}
                className={`p-4 sm:p-5 rounded-3xl border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isBanned
                    ? "bg-rose-950/20 border-rose-500/40 hover:border-rose-400/70"
                    : "bg-slate-900/60 border-slate-800 hover:border-amber-500/40"
                }`}
              >
                {/* Clickable offender post -> opens dedicated dossier page */}
                <Link href={dossierHref} className="flex-1 space-y-2 group min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                        isBanned ? "bg-rose-500/20 text-rose-300" : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      <UserX className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-white group-hover:text-amber-300 transition-colors truncate">
                        {item.fullName}
                      </h4>
                      <p className="text-xs text-slate-400" dir="ltr">
                        {item.phone || item.contact || "بدون شماره"}
                      </p>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-bold ${
                        isBanned
                          ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
                          : item.blacklist
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      }`}
                    >
                      {isBanned ? "مسدود (لیست سیاه)" : item.blacklist ? "رفع مسدودیت‌شده" : "دارای مدرک"}
                    </span>

                    {item.blacklist?.smsSent && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                        پیامک هشدار ارسال شده
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {item.violationTypes.map((vt) => (
                      <span
                        key={vt}
                        className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] text-slate-200"
                      >
                        {VIOLATION_LABELS[vt] || vt}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <ImageIcon className="w-3.5 h-3.5 text-rose-400" />
                      {item.imageCount} مدرک تصویری
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-sky-400" />
                      {item.textCount} مدرک متنی
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      آخرین وقوع: {new Date(item.latestIncidentAt).toLocaleString("fa-IR")}
                    </span>
                  </div>
                </Link>

                {/* Action buttons right ON the offender post */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!item.phone || busyKey === `${item.key}:send_sms`}
                    onClick={() => handleAction(item, "send_sms")}
                    className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-40"
                    title="ارسال پیامک هشدار حقوقی به شماره متخلف"
                  >
                    <MessageSquareWarning className="w-3.5 h-3.5" />
                    <span>{busyKey === `${item.key}:send_sms` ? "در حال ارسال..." : "ارسال پیامک هشدار"}</span>
                  </button>

                  {canManageUsers && (
                    isBanned ? (
                      <button
                        type="button"
                        disabled={busyKey === `${item.key}:unban`}
                        onClick={() => handleAction(item, "unban")}
                        className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{busyKey === `${item.key}:unban` ? "در حال رفع..." : "رفع مسدودسازی"}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey === `${item.key}:blacklist`}
                        onClick={() => handleAction(item, "blacklist")}
                        className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-40"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{busyKey === `${item.key}:blacklist` ? "در حال مسدود..." : "مسدودسازی"}</span>
                      </button>
                    )
                  )}

                  <Link
                    href={dossierHref}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 transition-all"
                  >
                    <span>مشاهده مدارک</span>
                    <ChevronLeft className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
