"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Clock,
  AlertTriangle,
  Lock,
  UserCheck,
  Home,
  RefreshCw,
  CheckCircle2,
  Building2
} from "lucide-react";
import { useUser } from "@/context/UserContext";

export default function PendingAgencyGateCard() {
  const { baseUser, updateBaseUser } = useUser();
  const [switching, setSwitching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isRejected = baseUser?.agencyApprovalState === "rejected";
  const agencyName = baseUser?.pendingAgencyName?.trim() || "دپارتمان املاک انتخاب‌شده";

  const handleSwitchToIndependent = async () => {
    setSwitching(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/profile/agent", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "switch_to_independent" })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "خطا در تغییر وضعیت حساب. لطفاً دوباره تلاش کنید.");
        return;
      }
      setSuccessMsg(
        data.message ||
          "حساب شما به‌عنوان مشاور شخصی مستقل فعال شد."
      );
      updateBaseUser({
        agencyApprovalState: "none",
        isRestrictedAsGuest: false,
        pendingAgencyName: null
      });
    } catch {
      setErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setSwitching(false);
    }
  };

  return (
    <section
      dir="rtl"
      className={`rounded-3xl border p-6 sm:p-8 shadow-2xl space-y-6 ${
        isRejected
          ? "bg-rose-950/20 border-rose-500/40"
          : "bg-amber-950/20 border-amber-500/40"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div
          className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
            isRejected
              ? "bg-rose-500/15 border-rose-500/40 text-rose-400"
              : "bg-amber-500/15 border-amber-500/40 text-amber-400"
          }`}
        >
          {isRejected ? <AlertTriangle className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
        </div>

        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-black text-white">
              {isRejected
                ? `درخواست عضویت شما توسط «${agencyName}» تأیید نشد`
                : `در انتظار تأیید مدیریت «${agencyName}»`}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-900 border border-slate-700 text-slate-300">
              <Lock className="w-3 h-3 text-amber-400" />
              <span>دسترسی فعلی: کاربر مهمان</span>
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isRejected ? (
              <>
                مدیریت دپارتمان املاک <strong>«{agencyName}»</strong> درخواست معرفی شما به‌عنوان مشاور این مجموعه را رد کرده است. برای فعال شدن حساب و استفاده از امکانات سایت (مشاهده شماره تماس، ثبت فایل، چت آنلاین و...) باید به‌عنوان <strong>مشاور شخصی مستقل</strong> ادامه دهید.
              </>
            ) : (
              <>
                اعلان درخواست عضویت برای مدیریت دپارتمان املاک <strong>«{agencyName}»</strong> ارسال شده است. تا زمانی که این املاک عضویت شما را تأیید نکند، حساب کاربری شما دقیقاً مانند <strong>کاربر مهمان</strong> است و فقط امکان مشاهده آگهی‌ها را دارید.
              </>
            )}
          </p>
        </div>
      </div>

      {/* Limitations Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-2.5 text-slate-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>مشاهده آگهی‌ها و نقشه فعال است</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-2.5 text-slate-400">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>شماره تماس آگهی‌دهندگان مخفی است</span>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800/80 flex items-center gap-2.5 text-slate-400">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>ثبت آگهی، چت و ابزارهای مشاور قفل است</span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300">
          {successMsg}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-slate-800/80">
        <button
          type="button"
          disabled={switching}
          onClick={handleSwitchToIndependent}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-500/20 transition-all disabled:opacity-60 cursor-pointer"
        >
          {switching ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <UserCheck className="w-4 h-4" />
          )}
          <span>
            {isRejected
              ? "فعال‌سازی حساب به‌عنوان مشاور شخصی مستقل"
              : "لغو درخواست املاک و ادامه به‌عنوان مشاور شخصی مستقل"}
          </span>
        </button>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition-colors"
        >
          <Home className="w-4 h-4 text-amber-400" />
          <span>مشاهده آگهی‌ها</span>
        </Link>

        {!isRejected && (
          <div className="inline-flex items-center justify-center gap-1.5 text-[11px] text-slate-400 sm:mr-auto">
            <Building2 className="w-3.5 h-3.5 text-amber-400" />
            <span>یا منتظر تأیید مدیریت املاک بمانید</span>
          </div>
        )}
      </div>
    </section>
  );
}
