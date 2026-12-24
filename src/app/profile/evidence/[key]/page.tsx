"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowRight,
  ShieldAlert,
  Ban,
  CheckCircle2,
  MessageSquareWarning,
  Eye,
  EyeOff,
  Clock,
  RefreshCw,
  FileText,
  UserX
} from "lucide-react";

interface OffenderInfo {
  key: string;
  userId: string | null;
  fullName: string;
  phone: string | null;
  contact: string | null;
  blacklist: {
    id: string;
    isActive: boolean;
    smsSent: boolean;
    reason: string;
    bannedBy: string;
    createdAt: string;
  } | null;
}

interface EvidenceRecordItem {
  id: string;
  propertyId?: number | null;
  propertyTitle?: string | null;
  violationType: string;
  nsfwScore?: number | null;
  textSnapshot?: string | null;
  fileName?: string | null;
  fileSha256?: string | null;
  ipAddress?: string | null;
  adminNote?: string | null;
  createdAt: string;
}

const VIOLATION_LABELS: Record<string, string> = {
  nsfw_image: "تصویر مستهجن / غیراخلاقی",
  abusive_text: "الفاظ رکیک / غیراخلاقی",
  both: "تصویر و متن غیرمجاز",
  fraud: "تخلف / کلاهبرداری"
};

export default function OffenderEvidenceDossierPage() {
  const params = useParams<{ key: string }>();
  const offenderKey = typeof params?.key === "string" ? decodeURIComponent(params.key) : "";

  const [offender, setOffender] = useState<OffenderInfo | null>(null);
  const [evidence, setEvidence] = useState<EvidenceRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const reloadDossier = useCallback(async () => {
    if (!offenderKey) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/evidence/dossier?key=${encodeURIComponent(offenderKey)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت پرونده متخلف");
      setOffender(data.offender || null);
      setEvidence(Array.isArray(data.evidence) ? data.evidence : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }, [offenderKey]);

  useEffect(() => {
    if (!offenderKey) return;
    let cancelled = false;
    fetch(`/api/admin/evidence/dossier?key=${encodeURIComponent(offenderKey)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در دریافت پرونده متخلف");
        if (!cancelled) {
          setOffender(data.offender || null);
          setEvidence(Array.isArray(data.evidence) ? data.evidence : []);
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
  }, [offenderKey]);

  const handleAction = async (action: "send_sms" | "unban" | "blacklist") => {
    if (!offender) return;
    setBusyAction(action);
    setError(null);
    try {
      const res = await fetch("/api/admin/evidence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          phone: offender.phone,
          contact: offender.contact,
          userId: offender.userId,
          userName: offender.fullName,
          blacklistId: offender.blacklist?.id || null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در انجام عملیات");
      setToast(data.message || "عملیات با موفقیت انجام شد.");
      setTimeout(() => setToast(null), 4500);
      await reloadDossier();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در انجام عملیات");
    } finally {
      setBusyAction(null);
    }
  };

  const isBanned = Boolean(offender?.blacklist?.isActive);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8" dir="rtl">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/profile?tab=evidence"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition-all"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به پنل مدیریت</span>
          </Link>

          <button
            type="button"
            onClick={reloadDossier}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>بروزرسانی پرونده</span>
          </button>
        </div>

        {toast && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
            {error}
          </div>
        )}

        {loading && !offender ? (
          <div className="p-16 rounded-3xl bg-slate-900/50 border border-slate-800 text-center text-sm text-slate-400">
            <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-3 text-rose-400" />
            <span>در حال بارگذاری پرونده مدارک...</span>
          </div>
        ) : offender ? (
          <>
            {/* Offender Dossier Header Card */}
            <div
              className={`p-6 rounded-3xl border space-y-4 ${
                isBanned
                  ? "bg-rose-950/25 border-rose-500/40"
                  : "bg-slate-900/70 border-slate-800"
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      isBanned ? "bg-rose-500/20 text-rose-300" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    <UserX className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-lg font-black text-white">{offender.fullName}</h1>
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                          isBanned
                            ? "bg-rose-500/15 border-rose-500/40 text-rose-300"
                            : offender.blacklist
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                            : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                        }`}
                      >
                        {isBanned ? "مسدود (لیست سیاه)" : offender.blacklist ? "رفع مسدودیت‌شده" : "دارای سابقه مدرک"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-300 font-mono" dir="ltr">
                      {offender.phone || offender.contact || "بدون شماره"}
                    </p>
                    {offender.blacklist && (
                      <p className="text-xs text-slate-400">
                        علت مسدودیت: {offender.blacklist.reason} · ثبت توسط: {offender.blacklist.bannedBy} ·{" "}
                        {new Date(offender.blacklist.createdAt).toLocaleString("fa-IR")}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!offender.phone || busyAction === "send_sms"}
                    onClick={() => handleAction("send_sms")}
                    className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    <span>{busyAction === "send_sms" ? "در حال ارسال..." : "ارسال پیامک هشدار"}</span>
                  </button>

                  {isBanned ? (
                    <button
                      type="button"
                      disabled={busyAction === "unban"}
                      onClick={() => handleAction("unban")}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{busyAction === "unban" ? "در حال رفع..." : "رفع مسدودسازی"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyAction === "blacklist"}
                      onClick={() => handleAction("blacklist")}
                      className="px-4 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Ban className="w-4 h-4" />
                      <span>{busyAction === "blacklist" ? "در حال مسدود..." : "مسدودسازی"}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-4 text-xs text-slate-400">
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  مجموع مدارک ثبت‌شده: <strong className="text-white">{evidence.length}</strong>
                </span>
                {offender.blacklist?.smsSent && (
                  <span className="text-amber-300 font-bold">
                    ✓ پیامک هشدار حقوقی قبلاً برای این شماره ارسال شده است.
                  </span>
                )}
              </div>
            </div>

            {/* Chronological Evidence Records */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-400" />
                <span>تمامی مدارک جرم به ترتیب تاریخ وقوع ({evidence.length})</span>
              </h2>

              {evidence.length === 0 ? (
                <div className="p-10 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
                  مدرک جداگانه‌ای در بایگانی برای این کاربر ثبت نشده است.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {evidence.map((ev) => {
                    const revealed = Boolean(revealedIds[ev.id]);
                    return (
                      <div
                        key={ev.id}
                        className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-bold">
                            {VIOLATION_LABELS[ev.violationType] || ev.violationType}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(ev.createdAt).toLocaleString("fa-IR")}
                          </span>
                        </div>

                        <div className="space-y-1 text-slate-300 text-[11px]">
                          {ev.propertyTitle && (
                            <p>
                              آگهی مرتبط: <strong className="text-white">{ev.propertyTitle}</strong>{" "}
                              {ev.propertyId ? `(#${ev.propertyId})` : ""}
                            </p>
                          )}
                          {typeof ev.nsfwScore === "number" && (
                            <p>
                              درصد اطمینان تشخیص:{" "}
                              <strong className="text-rose-300">{Math.round(ev.nsfwScore * 100)}٪</strong>
                            </p>
                          )}
                          {ev.adminNote && <p className="text-slate-400">یادداشت سیستم/ناظر: {ev.adminNote}</p>}
                          {ev.ipAddress && (
                            <p className="text-slate-500 font-mono" dir="ltr">
                              IP: {ev.ipAddress}
                            </p>
                          )}
                        </div>

                        {ev.fileName && (
                          <div className="space-y-2">
                            <div className="relative w-full h-56 rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`/api/admin/evidence/${ev.id}/file`}
                                alt="مدرک جرم بایگانی‌شده"
                                className={`w-full h-full object-contain transition-all duration-200 ${
                                  revealed ? "" : "blur-2xl scale-110 opacity-35"
                                }`}
                              />
                              {!revealed && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 text-[11px] text-slate-200">
                                    برای ایمنی ممیزی تار شده است
                                  </span>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => setRevealedIds((prev) => ({ ...prev, [ev.id]: !prev[ev.id] }))}
                              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-100 inline-flex items-center gap-1.5"
                            >
                              {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              <span>{revealed ? "تار کردن مجدد" : "نمایش مدرک"}</span>
                            </button>
                          </div>
                        )}

                        {ev.textSnapshot && (
                          <div className="space-y-1">
                            <span className="text-[11px] font-bold text-slate-400">متن ثبت‌شده به‌عنوان مدرک:</span>
                            <pre className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] text-slate-200 whitespace-pre-wrap max-h-44 overflow-y-auto font-sans">
                              {ev.textSnapshot}
                            </pre>
                          </div>
                        )}

                        {ev.fileSha256 && (
                          <p className="text-[10px] text-slate-500 font-mono break-all pt-1 border-t border-slate-800/80" dir="ltr">
                            SHA-256: {ev.fileSha256}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
