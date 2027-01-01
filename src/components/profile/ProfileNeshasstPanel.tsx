"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useModules } from "@/context/ModulesContext";
import { useDialog } from "@/context/DialogContext";
import NeshasstCreateModal from "@/components/neshasst/NeshasstCreateModal";
import { formatPersianNumber } from "@/data/properties";

interface NeshasstSessionRow {
  id: string;
  title: string;
  status: string;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  locationType?: string | null;
  propertyTitle?: string | null;
  propertyDistrict?: string | null;
  agencyName?: string | null;
  supervisorName?: string | null;
  participantsCount?: number;
  onlineCount?: number;
  property?: { id: number; title: string; district: string } | null;
  participants?: Array<{ isOnline?: boolean }>;
}

const STATUS_META: Record<string, { label: string; cls: string; pulse?: boolean }> = {
  live: {
    label: "در حال برگزاری",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    pulse: true,
  },
  scheduled: {
    label: "زمان‌بندی‌شده",
    cls: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  concluded: {
    label: "تکمیل‌شده",
    cls: "bg-slate-800 text-slate-300 border-slate-700",
  },
  cancelled: {
    label: "لغو‌شده",
    cls: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  },
};

export default function ProfileNeshasstPanel() {
  const { baseUser, currentRole } = useUser();
  const { isModuleEnabled, canWriteModule } = useModules();
  const { confirm, alert: showAlert } = useDialog();

  const neshasstEnabled = isModuleEnabled("neshasst");
  const neshasstWritable = canWriteModule("neshasst");
  const canCreate =
    neshasstWritable &&
    (currentRole === "seller" ||
      currentRole === "developer" ||
      currentRole === "agent" ||
      currentRole === "agency" ||
      currentRole === "admin");

  const [sessions, setSessions] = useState<NeshasstSessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    if (!baseUser || !neshasstEnabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/neshasst", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [baseUser, neshasstEnabled]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleDelete = async (session: NeshasstSessionRow) => {
    const ok = await confirm({
      title: "حذف از تاریخچه نشست‌ها",
      message: `آیا از حذف «${session.title}» از تاریخچه نشست‌ها مطمئن هستید؟`,
      confirmLabel: "بله، حذف شود",
      cancelLabel: "انصراف",
      tone: "danger",
    });
    if (!ok) return;

    setDeletingId(session.id);
    try {
      const res = await fetch("/api/neshasst", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: session.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        await showAlert({
          title: "خطا در حذف نشست",
          message: data?.error || "حذف نشست انجام نشد.",
          tone: "danger",
        });
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
    } catch {
      await showAlert({
        title: "خطای ارتباط",
        message: "خطا در ارتباط با سرور هنگام حذف نشست.",
        tone: "danger",
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (!neshasstEnabled) {
    return (
      <div className="p-8 rounded-3xl bg-slate-900/50 border border-slate-800 text-center text-xs text-slate-400">
        ماژول اتاق نشست آنلاین در حال حاضر غیرفعال است.
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
        <div className="space-y-1">
          <h3 className="text-base font-black text-white flex items-center gap-2 flex-wrap">
            <Video className="w-5 h-5 text-amber-400" />
            <span>اتاق‌های نشست آنلاین</span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-300 border border-slate-700 text-xs font-bold">
              {formatPersianNumber(sessions.length)} نشست
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            مدیریت و تاریخچه جلسات قرارداد؛ با کلیک روی «ورود به اتاق زنده» فضای ویدیویی تمام‌صفحه باز می‌شود.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadSessions()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>بروزرسانی</span>
          </button>

          <Link
            href="/neshasst"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>نمای تمام‌صفحه</span>
          </Link>

          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-black shadow-md shadow-amber-500/20 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ایجاد نشست جدید</span>
            </button>
          )}
        </div>
      </div>

      {/* Sessions List */}
      {loading ? (
        <div className="py-16 text-center rounded-3xl bg-slate-900/40 border border-slate-800 space-y-3">
          <RefreshCw className="w-7 h-7 text-amber-400 animate-spin mx-auto" />
          <p className="text-xs text-slate-400">در حال دریافت لیست نشست‌های آنلاین...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-12 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 text-center space-y-3 max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center mx-auto">
            <Video className="w-7 h-7" />
          </div>
          <h4 className="text-sm font-black text-white">
            هنوز هیچ جلسه نشستی ثبت نشده است
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            {canCreate
              ? "می‌توانید همین‌جا یک اتاق نشست رسمی برای مذاکره و عقد قرارداد آنلاین ایجاد کنید."
              : "هنگامی که مشاور یا مالک یک اتاق نشست برای شما ایجاد کند، اینجا نمایش داده خواهد شد."}
          </p>
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ایجاد اولین نشست</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sessions.map((session) => {
            const status = STATUS_META[session.status] || {
              label: session.status,
              cls: "bg-slate-800 text-slate-300 border-slate-700",
            };
            const onlineCount =
              typeof session.onlineCount === "number"
                ? session.onlineCount
                : Array.isArray(session.participants)
                ? session.participants.filter((p) => p.isOnline).length
                : 0;
            const propLabel = session.property?.title || session.propertyTitle;
            const propDistrict = session.property?.district || session.propertyDistrict;

            return (
              <div
                key={session.id}
                className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 hover:border-amber-500/40 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-black text-white leading-snug">
                      {session.title}
                    </h4>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${status.cls}`}
                    >
                      {status.pulse && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                      <span>{status.label}</span>
                    </span>
                  </div>

                  {propLabel && (
                    <p className="text-xs font-semibold text-amber-300/90 truncate">
                      {propLabel}
                      {propDistrict ? ` • ${propDistrict}` : ""}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400 pt-1">
                    {(session.scheduledDate || session.scheduledTime) && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>
                          {session.scheduledDate || ""}
                          {session.scheduledTime ? ` • ساعت ${session.scheduledTime}` : ""}
                        </span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{formatPersianNumber(onlineCount)} نفر آنلاین</span>
                    </span>
                  </div>

                  {(session.agencyName || session.supervisorName) && (
                    <div className="text-[11px] text-slate-500 space-y-0.5 pt-1 border-t border-slate-800/70">
                      {session.agencyName && <div>دپارتمان: {session.agencyName}</div>}
                      {session.supervisorName && <div>ناظر جلسه: {session.supervisorName}</div>}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-800/80">
                  <Link
                    href={`/neshasst?session=${encodeURIComponent(session.id)}`}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-black transition-all ${
                      session.status === "live"
                        ? "bg-gradient-to-l from-emerald-500 to-teal-500 hover:from-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20"
                        : "bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 shadow-md shadow-amber-500/20"
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>
                      {session.status === "live"
                        ? "ورود به اتاق زنده"
                        : "ورود به لابی نشست"}
                    </span>
                  </Link>

                  <button
                    type="button"
                    disabled={deletingId === session.id}
                    onClick={() => void handleDelete(session)}
                    title="حذف نشست"
                    className="p-2.5 rounded-xl bg-slate-950 hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {createOpen && (
        <NeshasstCreateModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            void loadSessions();
          }}
        />
      )}
    </div>
  );
}
