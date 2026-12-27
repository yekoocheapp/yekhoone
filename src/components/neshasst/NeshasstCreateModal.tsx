"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Users,
  Video,
  VideoOff,
  X
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import type { NeshasstPrivacyMode } from "@/lib/neshasstTypes";

interface NeshasstCreateModalProps {
  open: boolean;
  onClose: () => void;
  defaultPropertyId?: number | null;
  defaultPropertyTitle?: string;
  defaultBuyerId?: string | null;
  defaultBuyerName?: string | null;
  onCreated?: (sessionId: string) => void;
}

interface HostPropertyOption {
  id: number;
  title: string;
  district: string;
  type: string;
}

interface BuyerCandidate {
  id: string;
  fullName: string;
  contact: string;
}

const PRIVACY_OPTIONS: Array<{
  value: NeshasstPrivacyMode;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  activeCls: string;
}> = [
  {
    value: "full_av",
    title: "تصویری و صوتی کامل",
    desc: "تصویر و صدای همه طرفین باز است.",
    icon: Video,
    activeCls: "bg-emerald-500/15 border-emerald-500/50 text-emerald-200"
  },
  {
    value: "audio_only_clear",
    title: "فقط صوتی برای خریدار و فروشنده",
    desc: "تصویر خریدار و فروشنده قطع و نامشان از هم مخفی است.",
    icon: VideoOff,
    activeCls: "bg-amber-500/15 border-amber-500/50 text-amber-200"
  }
  // Future option kept in backend/engine: "audio_only_disguised" (live voice disguise)
];

export default function NeshasstCreateModal({
  open,
  onClose,
  defaultPropertyId = null,
  defaultPropertyTitle,
  defaultBuyerId = null,
  defaultBuyerName = null,
  onCreated
}: NeshasstCreateModalProps) {
  const { currentRole } = useUser();
  const isBrokerage =
    currentRole === "agent" || currentRole === "agency" || currentRole === "admin";
  const canCreate =
    currentRole === "seller" ||
    currentRole === "developer" ||
    isBrokerage;

  const [properties, setProperties] = useState<HostPropertyOption[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<number | "">(
    defaultPropertyId || ""
  );
  const [buyers, setBuyers] = useState<BuyerCandidate[]>([]);
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>(defaultBuyerId || "");
  const [buyerContact, setBuyerContact] = useState<string>("");
  const [scheduledDate, setScheduledDate] = useState<string>(() => {
    try {
      return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date());
    } catch {
      return "امروز";
    }
  });
  const [scheduledTime, setScheduledTime] = useState<string>("18:00");
  const [privacyMode, setPrivacyMode] = useState<NeshasstPrivacyMode>("full_av");
  const [contractDraft, setContractDraft] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdSessionId, setCreatedSessionId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !canCreate) return;
    if (defaultPropertyId) {
      const t = setTimeout(() => setSelectedPropertyId(defaultPropertyId), 0);
      return () => clearTimeout(t);
    }
    fetch("/api/neshasst/candidates", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.properties)) {
          setProperties(d.properties);
          if (d.properties.length > 0) {
            setSelectedPropertyId((prev) => prev || d.properties[0].id);
          }
        }
      })
      .catch(() => {});
  }, [open, canCreate, defaultPropertyId]);

  useEffect(() => {
    if (!open || !canCreate || !selectedPropertyId) return;
    if (defaultBuyerId) {
      const t = setTimeout(() => setSelectedBuyerId(defaultBuyerId), 0);
      return () => clearTimeout(t);
    }
    fetch(`/api/neshasst/candidates?propertyId=${selectedPropertyId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.buyers)) {
          setBuyers(d.buyers);
        }
      })
      .catch(() => {});
  }, [open, canCreate, selectedPropertyId, defaultBuyerId]);

  if (!open || !canCreate || typeof document === "undefined") return null;

  const handleClose = () => {
    setErrorMsg(null);
    setCreatedSessionId(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedPropertyId) {
      setErrorMsg("لطفاً یک فایل ملکی انتخاب کنید.");
      return;
    }
    if (!selectedBuyerId && !buyerContact.trim()) {
      setErrorMsg("لطفاً متقاضی را از فهرست چت‌ها انتخاب کنید یا شماره تماس او را بنویسید.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/neshasst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: Number(selectedPropertyId),
          buyerId: selectedBuyerId || undefined,
          buyerContact: !selectedBuyerId ? buyerContact.trim() : undefined,
          scheduledDate: scheduledDate.trim(),
          scheduledTime: scheduledTime.trim(),
          privacyMode: isBrokerage ? privacyMode : "full_av",
          contractDraft: contractDraft.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.session?.id) {
        setErrorMsg(data?.error || "ایجاد اتاق نشست انجام نشد.");
        return;
      }
      setCreatedSessionId(data.session.id);
      onCreated?.(data.session.id);
    } catch {
      setErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      dir="rtl"
      className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
    >
      <div className="fixed inset-0" onClick={handleClose} />
      <div className="relative z-10 w-full max-w-xl max-h-[90vh] rounded-[28px] bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-amber-500/30 shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col text-xs">
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">تنظیم اتاق نشست آنلاین قرارداد</h3>
              <p className="text-[11px] text-slate-400">
                {isBrokerage
                  ? "نشست با حضور مشاور / مدیر املاک و کنترل محرمانگی طرفین"
                  : "نشست مستقیم ۲ نفره مالک / سازنده با متقاضی"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {createdSessionId ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-black text-white">اتاق نشست آنلاین ساخته شد!</h4>
                <p className="text-xs text-slate-400">
                  اعلان دعوت برای طرفین ارسال شد و اتاق هم‌اکنون آماده ورود است.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Link
                  href={`/neshasst?session=${createdSessionId}`}
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5"
                >
                  <Video className="w-4 h-4" />
                  <span>ورود مستقیم به اتاق نشست</span>
                </Link>
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  بستن
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Property selector */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-300 block">فایل ملکی</label>
                {defaultPropertyId ? (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white font-bold">
                    {defaultPropertyTitle || `فایل ملکی #${defaultPropertyId}`}
                  </div>
                ) : (
                  <select
                    value={selectedPropertyId}
                    onChange={(e) => {
                      setSelectedPropertyId(e.target.value ? Number(e.target.value) : "");
                      setSelectedBuyerId("");
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="">انتخاب کنید...</option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.district})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Invited Buyer */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-300 block">خریدار / متقاضی دعوت‌شده</label>
                {defaultBuyerId ? (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-emerald-300 font-bold">
                    {defaultBuyerName || "متقاضی گفتگو"}
                  </div>
                ) : (
                  <>
                    {buyers.length > 0 && (
                      <select
                        value={selectedBuyerId}
                        onChange={(e) => {
                          setSelectedBuyerId(e.target.value);
                          if (e.target.value) setBuyerContact("");
                        }}
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white mb-2"
                      >
                        <option value="">انتخاب از متقاضیان چت این آگهی...</option>
                        {buyers.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.fullName} ({b.contact})
                          </option>
                        ))}
                      </select>
                    )}
                    {!selectedBuyerId && (
                      <input
                        type="text"
                        dir="ltr"
                        value={buyerContact}
                        onChange={(e) => setBuyerContact(e.target.value)}
                        placeholder="شماره موبایل یا ایمیل متقاضی (مثلاً 0912...)"
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white text-left"
                      />
                    )}
                  </>
                )}
              </div>

              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300 block">تاریخ نشست</label>
                  <input
                    type="text"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300 block">ساعت نشست</label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white text-left font-mono"
                  />
                </div>
              </div>

              {/* 3-Tier Brokerage Privacy Controls (ONLY for Agent / Agency / Admin) */}
              {isBrokerage && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5 text-sky-300 font-black">
                    <ShieldCheck className="w-4 h-4" />
                    <span>تنظیم محرمانگی تصویر و صدای خریدار و فروشنده</span>
                  </div>
                  <div className="space-y-2">
                    {PRIVACY_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = privacyMode === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setPrivacyMode(opt.value)}
                          className={`w-full text-right p-3 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${
                            active
                              ? opt.activeCls
                              : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold block">{opt.title}</span>
                            <span className="text-[10px] opacity-80 block mt-0.5">{opt.desc}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    در هر دو حالت، تصویر و صدای <strong className="text-slate-200">مشاور و مدیر املاک</strong> باز می‌ماند.
                  </p>
                </div>
              )}

              <textarea
                rows={2}
                value={contractDraft}
                onChange={(e) => setContractDraft(e.target.value)}
                placeholder="یادداشت اولیه یا دستور جلسه نشست (اختیاری)..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-white resize-none"
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>ایجاد اتاق و ارسال دعوت</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
