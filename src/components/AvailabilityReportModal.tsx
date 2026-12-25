"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CheckCircle2, Clock, X, AlertCircle, RefreshCw, Lock } from "lucide-react";
import { useUser } from "@/context/UserContext";

interface AvailabilityReportModalProps {
  open: boolean;
  onClose: () => void;
  propertyId: number;
  propertyTitle: string;
}

const REASONS = [
  { value: "sold_or_rented", label: "فروخته یا اجاره رفته است" },
  { value: "unavailable", label: "مالک منصرف شده / ملک ناموجود است" },
  { value: "wrong_number", label: "شماره تماس اشتباه است / پاسخگو نیست" },
];

export default function AvailabilityReportModal({
  open,
  onClose,
  propertyId,
  propertyTitle,
}: AvailabilityReportModalProps) {
  const { baseUser, currentRole } = useUser();
  const isAuthenticated = Boolean(baseUser && currentRole !== "guest");

  const [reason, setReason] = useState("sold_or_rented");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleClose = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setNote("");
    setReason("sold_or_rented");
    onClose();
  };

  if (!open || typeof document === "undefined") return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/properties/${propertyId}/availability-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, note: note.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "ثبت گزارش انجام نشد.");
        return;
      }
      setSuccessMsg(data?.message || "یادآوری بررسی وضعیت برای آگهی‌دهنده ارسال شد.");
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      dir="rtl"
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div className="fixed inset-0" onClick={handleClose} />
      <div className="relative z-10 w-full max-w-md rounded-[26px] bg-gradient-to-b from-slate-900 to-slate-950 border border-amber-500/30 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white">این ملک واگذار شده است؟</h3>
              <p className="text-[11px] text-slate-400 truncate">{propertyTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 text-xs space-y-4">
          {!isAuthenticated ? (
            <div className="py-5 text-center space-y-3">
              <Lock className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-xs text-slate-300">برای اعلام وضعیت موجودیت، لطفاً وارد حساب شوید.</p>
              <Link
                href="/auth"
                onClick={handleClose}
                className="inline-flex px-5 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
              >
                ورود به حساب
              </Link>
            </div>
          ) : successMsg ? (
            <div className="py-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <p className="text-sm font-black text-white">سپاس از همکاری شما</p>
              <p className="text-xs text-slate-300 leading-relaxed">{successMsg}</p>
              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
              >
                بستن
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                این گزینه برای <strong className="text-slate-200">تازه‌نگه‌داشتن بازار</strong> است و به‌عنوان تخلف ثبت نمی‌شود. یک یادآوری محترمانه برای آگهی‌دهنده ارسال خواهد شد.
              </p>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="space-y-2">
                {REASONS.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setReason(r.value)}
                    className={`w-full text-right px-3.5 py-2.5 rounded-2xl border font-bold transition-all cursor-pointer ${
                      reason === r.value
                        ? "bg-amber-500/15 border-amber-500/50 text-amber-200"
                        : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={400}
                placeholder="یادداشت کوتاه (اختیاری)..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 focus:border-amber-500/50 focus:outline-none text-white"
              />

              <div className="flex items-center gap-2 pt-1">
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
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>ارسال یادآوری وضعیت</span>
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
