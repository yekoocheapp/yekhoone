"use client";

import React, { useState } from "react";
import {
  Lock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw
} from "lucide-react";
import { useUser } from "@/context/UserContext";

export default function PasswordSecurityCard() {
  const { baseUser, refreshSession } = useUser();
  const hasPassword = baseUser?.hasPassword !== false;
  const isAdmin = baseUser?.selectedCategory === "admin";

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!baseUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (hasPassword && !currentPassword) {
      setErrorMsg("لطفاً رمز عبور فعلی خود را وارد کنید.");
      return;
    }
    if (newPassword.length < (isAdmin ? 14 : 8)) {
      setErrorMsg(
        isAdmin
          ? "رمز عبور مدیریت باید حداقل ۱۴ کاراکتر باشد."
          : "رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف انگلیسی و عدد باشد."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("رمز عبور جدید و تکرار آن یکسان نیستند.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(hasPassword ? { currentPassword } : {}),
          newPassword
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "خطا در ذخیره رمز عبور.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg(data.message || "رمز عبور با موفقیت ذخیره شد.");
      await refreshSession();
    } catch {
      setErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white">
          <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{hasPassword ? "تغییر رمز عبور حساب کاربری" : "تعیین رمز عبور (برای ورود در وب)"}</span>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
            hasPassword
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              : "bg-amber-500/15 border-amber-500/35 text-amber-300"
          }`}
        >
          {hasPassword ? "رمز عبور فعال" : "بدون رمز عبور (ورود پیامکی)"}
        </span>
      </div>

      {!hasPassword && (
        <p className="text-xs text-amber-200/90 leading-relaxed bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
          حساب شما از طریق کد پیامکی ساخته شده و هنوز رمز عبور ندارد. می‌توانید همین حالا یک رمز عبور برای ورود کلاسیک در وب تعیین کنید (بدون نیاز به رمز قبلی).
        </p>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {hasPassword && (
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300">رمز عبور فعلی</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type={showPasswords ? "text" : "password"}
                dir="ltr"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl pr-9 pl-9 py-2 text-xs text-white text-left font-sans focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300">رمز عبور جدید</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type={showPasswords ? "text" : "password"}
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={isAdmin ? "حداقل ۱۴ کاراکتر" : "حداقل ۸ کاراکتر (حرف و عدد)"}
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl pr-9 pl-9 py-2 text-xs text-white text-left font-sans focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="absolute left-3 top-2.5 text-slate-500 hover:text-slate-300"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-300">تکرار رمز عبور جدید</label>
            <input
              type={showPasswords ? "text" : "password"}
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="تکرار رمز جدید"
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white text-left font-sans focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>در حال ذخیره...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{hasPassword ? "ذخیره رمز عبور جدید" : "تعیین رمز عبور"}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
