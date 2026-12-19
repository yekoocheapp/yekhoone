"use client";

import React, { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import SmartCaptcha, { type CaptchaPayload } from "@/components/SmartCaptcha";
import { useUser } from "@/context/UserContext";

interface StealthAdminLoginViewProps {
  adminHomePath: string;
}

export default function StealthAdminLoginView({
  adminHomePath,
}: StealthAdminLoginViewProps) {
  const router = useRouter();
  const { signInClassic, verifyAdminTwoFactor } = useUser();

  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isCaptchaValid, setIsCaptchaValid] = useState(false);
  const [captchaPayload, setCaptchaPayload] = useState<CaptchaPayload | undefined>(undefined);
  const [captchaError, setCaptchaError] = useState(false);
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);

  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleCaptchaVerify = useCallback((valid: boolean, payload?: CaptchaPayload) => {
    setIsCaptchaValid(valid);
    setCaptchaPayload(valid ? payload : undefined);
    if (valid) setCaptchaError(false);
  }, []);

  const handlePrimarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCaptchaError(false);

    if (!isCaptchaValid || !captchaPayload) {
      setCaptchaError(true);
      setErrorMsg("لطفاً کد امنیتی ضد ربات را وارد کنید.");
      return;
    }

    setLoading(true);
    const res = await signInClassic({
      contact: contact.trim(),
      password,
      captchaToken: captchaPayload.token,
      captchaAnswer: captchaPayload.answer,
    });

    if (!res.success) {
      setErrorMsg(res.error || "شناسه یا کلمه عبور معتبر نیست.");
      setCaptchaError(true);
      setCaptchaRefreshKey((k) => k + 1);
      setLoading(false);
      return;
    }

    if (res.requiresTwoFactor && res.twoFactorToken) {
      setTwoFactorToken(res.twoFactorToken);
      setTwoFactorCode("");
      setLoading(false);
      return;
    }

    if (res.role !== "admin") {
      setErrorMsg("این درگاه اختصاصاً برای حساب‌های اعضای تیم مدیریت فعال است.");
      setCaptchaRefreshKey((k) => k + 1);
      setLoading(false);
      return;
    }

    setSuccessMsg(`خوش آمدید ${res.userName || "مدیر گرامی"}! در حال انتقال به مرکز فرماندهی...`);
    setTimeout(() => {
      router.push(adminHomePath);
      router.refresh();
    }, 500);
  };

  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorToken) return;
    setErrorMsg(null);
    setLoading(true);

    const res = await verifyAdminTwoFactor({
      twoFactorToken,
      code: twoFactorCode.trim(),
    });

    if (!res.success) {
      setErrorMsg(res.error || "کد احراز هویت دومرحله‌ای معتبر نیست.");
      setLoading(false);
      return;
    }

    setSuccessMsg(
      res.usedBackupCode
        ? `تأیید با کد بازیابی انجام شد (${res.remainingBackupCodes ?? 0} کد باقی‌مانده). در حال ورود...`
        : `تأیید دومرحله‌ای انجام شد. خوش آمدید ${res.userName || "مدیر گرامی"}!`
    );

    setTimeout(() => {
      router.push(adminHomePath);
      router.refresh();
    }, 500);
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#05070c] text-slate-100 flex items-center justify-center p-4 relative overflow-hidden font-sans"
    >
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[560px] h-[280px] rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-slate-900/90 backdrop-blur-xl border border-amber-500/30 p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="text-center space-y-2 pb-3 border-b border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-black text-white">درگاه اختصاصی تیم مدیریت</h1>
          <p className="text-xs text-slate-400">
            احراز هویت دو‌مرحله‌ای (TOTP 2FA) • نشست امن ۸ ساعته
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-500/35 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {twoFactorToken ? (
          <form onSubmit={handleTwoFactorSubmit} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
              رمز عبور تأیید شد. کد ۶ رقمی نمایش‌داده‌شده در <strong>Google Authenticator</strong> (یا کد بازیابی ۸ کاراکتری) را وارد کنید.
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                کد ۶ رقمی Authenticator یا کد بازیابی:
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  dir="ltr"
                  placeholder="123456"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl bg-slate-950 border border-slate-700 focus:border-amber-400 text-center text-lg font-mono font-black tracking-[0.3em] text-white outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !twoFactorCode.trim()}
              className="w-full py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? "در حال بررسی..." : "تأیید و ورود به مرکز فرماندهی"}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setTwoFactorToken(null);
                setTwoFactorCode("");
                setErrorMsg(null);
                setCaptchaRefreshKey((k) => k + 1);
              }}
              className="w-full py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              بازگشت به مرحله رمز عبور
            </button>
          </form>
        ) : (
          <form onSubmit={handlePrimarySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                ایمیل یا شناسه اختصاصی مدیر:
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                <input
                  type="text"
                  inputMode="email"
                  required
                  dir="ltr"
                  placeholder="admin@yekhoone.ir"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl pr-10 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                کلمه عبور:
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  dir="ltr"
                  placeholder="••••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-2xl pr-10 pl-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-3 top-3 text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <SmartCaptcha
              onVerify={handleCaptchaVerify}
              hasError={captchaError}
              hideLabel={true}
              refreshTrigger={captchaRefreshKey}
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? "در حال بررسی..." : "ادامه و بررسی هویت"}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
