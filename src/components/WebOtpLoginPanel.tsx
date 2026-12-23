"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Phone,
  Lock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Edit3,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Eye,
  EyeOff,
  MessageSquareCode
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import SmartCaptcha, { type CaptchaPayload } from "./SmartCaptcha";
import ProvinceCitySelect from "./ProvinceCitySelect";
import {
  formatIranMobileDisplay,
  toLatinDigits,
  validateIranMobilePhone
} from "@/lib/authValidation";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";

interface WebOtpLoginPanelProps {
  initialFlow?: "login" | "reset_password";
  defaultProvince?: string;
  defaultCity?: string;
  onAuthenticated: (role?: string) => void;
  onRequireTwoFactor?: (twoFactorToken: string) => void;
  onSwitchToFullSignup?: (phone: string) => void;
  onBackToPassword?: () => void;
  compact?: boolean;
}

type OtpStep = "phone" | "code" | "onboarding";

const QUICK_ROLES = [
  { id: "buyer", label: "متقاضی مسکن" },
  { id: "seller", label: "مالک شخصی" },
  { id: "developer", label: "سازنده / انبوه‌ساز" },
  { id: "agent", label: "مشاور املاک" },
  { id: "agency", label: "دپارتمان املاک" }
] as const;

export default function WebOtpLoginPanel({
  initialFlow = "login",
  defaultProvince,
  defaultCity,
  onAuthenticated,
  onRequireTwoFactor,
  onSwitchToFullSignup,
  onBackToPassword,
  compact = false
}: WebOtpLoginPanelProps) {
  const { refreshSession, activeProvince, activeCity } = useUser();

  const flow: "login" | "reset_password" = initialFlow;
  const [step, setStep] = useState<OtpStep>("phone");

  const [phone, setPhone] = useState("");
  const [canonicalPhone, setCanonicalPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendLeft, setResendLeft] = useState(0);

  // Reset-password fields
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Inline quick onboarding fields (for new users verified via OTP on Web)
  const [onboardingToken, setOnboardingToken] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("buyer");
  const [companyName, setCompanyName] = useState("");
  const [province, setProvince] = useState(defaultProvince || activeProvince || DEFAULT_PROVINCE);
  const [city, setCity] = useState(defaultCity || activeCity || DEFAULT_CITY);

  // Captcha
  const [captchaValid, setCaptchaValid] = useState(false);
  const [captchaPayload, setCaptchaPayload] = useState<CaptchaPayload | undefined>(undefined);
  const [captchaError, setCaptchaError] = useState(false);
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendLeft <= 0) return;
    const t = setInterval(() => {
      setResendLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [resendLeft]);

  const mobileCheck = useMemo(() => {
    const raw = toLatinDigits(phone).replace(/[\s\-()]/g, "");
    if (!raw) return null;
    return validateIranMobilePhone(raw);
  }, [phone]);

  const handleCaptchaVerify = useCallback((valid: boolean, payload?: CaptchaPayload) => {
    setCaptchaValid(valid);
    setCaptchaPayload(valid ? payload : undefined);
    if (valid) setCaptchaError(false);
  }, []);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const check = validateIranMobilePhone(phone);
    if (!check.valid) {
      setErrorMsg(check.error || "شماره موبایل معتبر نیست.");
      return;
    }

    if (!captchaValid || !captchaPayload) {
      setCaptchaError(true);
      setErrorMsg("لطفاً ابتدا کد امنیتی ضد ربات را کامل کنید.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: check.normalized,
          purpose: flow === "reset_password" ? "password_reset" : "auth",
          captchaToken: captchaPayload.token,
          captchaAnswer: captchaPayload.answer
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "ارسال کد تأیید انجام نشد.");
        setCaptchaRefreshKey((k) => k + 1);
        setCaptchaValid(false);
        setCaptchaPayload(undefined);
        return;
      }

      setCanonicalPhone(data.phone || check.normalized);
      setDevCode(data.devCode || null);
      setOtpCode("");
      setResendLeft(data.resendCooldownSeconds || 60);
      setStep("code");
      setSuccessMsg(
        flow === "reset_password"
          ? "کد تأیید برای تعیین / بازیابی رمز عبور ارسال شد."
          : "کد تأیید ۵ رقمی به شماره شما ارسال شد."
      );
    } catch {
      setErrorMsg("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
      setCaptchaRefreshKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOrReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanCode = toLatinDigits(otpCode).replace(/\D/g, "").slice(0, 5);
    if (cleanCode.length !== 5) {
      setErrorMsg("کد تأیید باید دقیقاً ۵ رقم باشد.");
      return;
    }

    if (flow === "reset_password") {
      if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
        setErrorMsg("رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف انگلیسی و عدد باشد.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg("رمز عبور جدید و تکرار آن یکسان نیستند.");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/auth/password/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: canonicalPhone,
            code: cleanCode,
            newPassword
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(data.error || "تنظیم رمز عبور انجام نشد.");
          return;
        }
        setSuccessMsg(data.message || "رمز عبور با موفقیت تنظیم شد.");
        await refreshSession();
        onAuthenticated(data.user?.role);
      } catch {
        setErrorMsg("خطا در ارتباط با سرور.");
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: canonicalPhone,
          code: cleanCode
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "کد تأیید نامعتبر است.");
        return;
      }

      if (data.mode === "requires_2fa" && data.twoFactorToken) {
        onRequireTwoFactor?.(data.twoFactorToken);
        return;
      }

      if (data.mode === "needs_onboarding" && data.onboardingToken) {
        setOnboardingToken(data.onboardingToken);
        setStep("onboarding");
        setSuccessMsg("شماره موبایل شما تأیید شد. برای ساخت حساب، مشخصات کوتاه زیر را تکمیل کنید.");
        return;
      }

      if (data.mode === "signin") {
        setSuccessMsg(data.message || "با موفقیت وارد حساب کاربری شدید.");
        await refreshSession();
        onAuthenticated(data.user?.role);
      }
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = displayName.trim();
    if (trimmedName.length < 2) {
      setErrorMsg("لطفاً نام یا نام کاربری خود را حداقل ۲ کاراکتر وارد کنید.");
      return;
    }
    if ((selectedRole === "developer" || selectedRole === "agency") && companyName.trim().length < 2) {
      setErrorMsg(
        selectedRole === "developer"
          ? "وارد کردن نام شرکت یا گروه ساختمانی الزامی است."
          : "وارد کردن نام رسمی دپارتمان املاک الزامی است."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingToken,
          displayName: trimmedName,
          role: selectedRole,
          province,
          city,
          ...(selectedRole === "developer" || selectedRole === "agency"
            ? { companyName: companyName.trim() }
            : {})
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || "تکمیل ثبت‌نام انجام نشد.");
        return;
      }
      setSuccessMsg(data.message || "حساب کاربری شما با موفقیت ساخته شد.");
      await refreshSession();
      onAuthenticated(data.user?.role);
    } catch {
      setErrorMsg("خطا در ارتباط با سرور.");
    } finally {
      setLoading(false);
    }
  };

  const needsCompanyName = selectedRole === "developer" || selectedRole === "agency";

  return (
    <div className="space-y-4" dir="rtl">
      {flow === "reset_password" && (
        <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <span>تعیین یا بازیابی رمز عبور از طریق کد پیامکی</span>
          </span>
          {onBackToPassword && (
            <button
              type="button"
              onClick={onBackToPassword}
              className="text-sky-300 hover:text-white font-bold underline shrink-0 cursor-pointer"
            >
              بازگشت
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-red-950/60 border border-red-500/35 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {step === "phone" && (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs sm:text-sm font-black text-slate-200">
                شماره تلفن همراه (موبایل ثبت‌شده در اپ یا جدید):
              </label>
              {mobileCheck?.valid && mobileCheck.operator && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{mobileCheck.operator}</span>
                </span>
              )}
            </div>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
              <input
                type="tel"
                inputMode="numeric"
                dir="ltr"
                maxLength={14}
                placeholder="09XX XXX XXXX"
                value={phone}
                onChange={(e) => {
                  setPhone(toLatinDigits(e.target.value));
                  if (errorMsg) setErrorMsg(null);
                }}
                onBlur={() => {
                  const check = validateIranMobilePhone(phone);
                  if (check.valid) setPhone(formatIranMobileDisplay(check.normalized));
                }}
                className={`w-full bg-slate-950/70 border rounded-2xl pr-10 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold tracking-wide transition-colors ${
                  mobileCheck?.valid
                    ? "border-emerald-500/70 focus:border-emerald-400"
                    : "border-slate-800 focus:border-amber-500"
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-400 px-1">
              {flow === "reset_password"
                ? "اگر از طریق اپ موبایل بدون رمز عبور ثبت‌نام کرده‌اید، با این روش می‌توانید برای خود رمز عبور بسازید."
                : "بدون نیاز به رمز عبور! اگر با اپ موبایل ثبت‌نام کرده‌اید، با همین شماره مستقیم وارد وب می‌شوید."}
            </p>
          </div>

          <SmartCaptcha
            onVerify={handleCaptchaVerify}
            hasError={captchaError}
            hideLabel={compact}
            refreshTrigger={captchaRefreshKey}
          />

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-5 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <MessageSquareCode className="w-4 h-4" />
                <span>دریافت کد تأیید پیامکی</span>
              </>
            )}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={handleVerifyOrReset} className="space-y-4">
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-950 border border-slate-800 text-xs">
            <span className="text-slate-300">
              کد ارسال‌شده به <span dir="ltr" className="font-mono font-bold text-white mx-1">{formatIranMobileDisplay(canonicalPhone)}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setOtpCode("");
                setDevCode(null);
                setErrorMsg(null);
                setSuccessMsg(null);
                setCaptchaRefreshKey((k) => k + 1);
                setCaptchaValid(false);
                setCaptchaPayload(undefined);
              }}
              className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>ویرایش شماره</span>
            </button>
          </div>

          {devCode && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between">
              <span>کد تست محیط توسعه (Dev):</span>
              <span dir="ltr" className="font-mono font-black tracking-[0.2em] text-amber-300">
                {devCode}
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-black text-slate-200">
              کد تأیید ۵ رقمی:
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={5}
              autoFocus
              placeholder="12345"
              value={otpCode}
              onChange={(e) => setOtpCode(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 5))}
              className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-2xl px-4 py-3 text-center text-lg font-mono font-black tracking-[0.4em] text-white placeholder-slate-600 focus:outline-none"
            />
            <div className="flex items-center justify-between text-[11px] px-1">
              {resendLeft > 0 ? (
                <span className="text-slate-400">ارسال مجدد کد تا {resendLeft} ثانیه دیگر</span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStep("phone");
                    setCaptchaRefreshKey((k) => k + 1);
                    setCaptchaValid(false);
                    setCaptchaPayload(undefined);
                  }}
                  className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>درخواست کد جدید</span>
                </button>
              )}
            </div>
          </div>

          {flow === "reset_password" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-300">رمز عبور جدید</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                  <input
                    type={showNewPassword ? "text" : "password"}
                    dir="ltr"
                    placeholder="حداقل ۸ کاراکتر (حرف و عدد)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl pr-9 pl-9 py-2.5 text-xs text-white focus:outline-none text-left font-sans"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-300">تکرار رمز عبور جدید</label>
                <input
                  type={showNewPassword ? "text" : "password"}
                  dir="ltr"
                  placeholder="تکرار رمز جدید"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none text-left font-sans"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || otpCode.length !== 5}
            className="w-full py-3 px-5 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>
                  {flow === "reset_password"
                    ? "ذخیره رمز عبور و ورود به حساب"
                    : "تأیید کد و ورود به حساب"}
                </span>
                <ArrowLeft className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}

      {step === "onboarding" && (
        <form onSubmit={handleCompleteOnboarding} className="space-y-4">
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              شماره <span dir="ltr" className="font-mono font-bold mx-1">{formatIranMobileDisplay(canonicalPhone)}</span> تأیید شد. لطفاً اطلاعات کوتاه زیر را تکمیل کنید:
            </span>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-300">نام و نام خانوادگی (یا نام نمایشی) *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="مثال: مهران حیدری"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-300">نقش شما در سامانه:</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {QUICK_ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRole(r.id)}
                  className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    selectedRole === r.id
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {needsCompanyName && (
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-300">
                {selectedRole === "developer"
                  ? "نام شرکت یا گروه ساختمانی *"
                  : "نام رسمی آژانس / دپارتمان املاک *"}
              </label>
              <input
                type="text"
                required
                placeholder={selectedRole === "developer" ? "مثال: آریا سازه" : "مثال: املاک پایتخت"}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-300">استان و شهر فعالیت:</label>
            <ProvinceCitySelect
              province={province}
              city={city}
              onChange={(p, c) => {
                setProvince(p);
                setCity(c);
              }}
              compact={true}
              showLabels={false}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-5 rounded-2xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>تکمیل ثبت‌نام و ورود به یه خونه</span>
                <ArrowLeft className="w-4 h-4" />
              </>
            )}
          </button>

          {onSwitchToFullSignup && (
            <button
              type="button"
              onClick={() => onSwitchToFullSignup(canonicalPhone)}
              className="w-full py-1.5 text-xs text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              ترجیح می‌دهم با فرم ثبت‌نام کامل (اطلاعات شرکت، نقشه و لوگو) عضو شوم
            </button>
          )}
        </form>
      )}
    </div>
  );
}
