"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import SmartCaptcha, { type CaptchaPayload } from "./SmartCaptcha";
import ProvinceCitySelect from "./ProvinceCitySelect";
import { UserRole } from "@/data/users";
import { isValidIranMobile, normalizeIranMobile } from "@/data/iranLocations";
import { sanitizeNextUrl } from "@/lib/urlSafety";
import {
  User,
  Phone,
  Lock,
  MapPin,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Briefcase,
  Building2,
  HardHat,
  Sparkles,
  Check
} from "lucide-react";

interface AuthPageContentProps {
  defaultMode?: "signup" | "signin";
  nextUrl?: string;
  notice?: string;
  initialRole?: UserRole;
}

const ROLES_CONFIG: {
  role: UserRole;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    role: "buyer",
    label: "متقاضی مسکن",
    shortDesc: "خرید، رهن و تهاتر در سراسر ایران",
    icon: Home
  },
  {
    role: "seller",
    label: "مالک شخصی",
    shortDesc: "ثبت مستقیم ملک شخصی برای فروش، اجاره یا تهاتر",
    icon: KeyRound
  },
  {
    role: "developer",
    label: "سازنده و انبوه‌ساز",
    shortDesc: "شرکت ساختمانی، پیش‌فروش پروژه‌ها و مشارکت در ساخت",
    icon: HardHat
  },
  {
    role: "agent",
    label: "مشاور رسمی",
    shortDesc: "فایلینگ تخصصی و نشست آنلاین قرارداد",
    icon: Briefcase
  },
  {
    role: "agency",
    label: "دپارتمان املاک",
    shortDesc: "مدیریت سازمانی مشاوران و نظارت قرارداد",
    icon: Building2
  }
];

export default function AuthPageContent({
  defaultMode = "signup",
  nextUrl = "/",
  notice,
  initialRole
}: AuthPageContentProps) {
  const router = useRouter();
  const { signUpClassic, signInClassic, verifyAdminTwoFactor, activeProvince, activeCity, hasExplicitLocation } = useUser();
  const [mode, setMode] = useState<"signup" | "signin">(defaultMode);
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");

  // Form Fields (auto pre-filled from guest's previously selected city for seamless handoff)
  const [provinceOverride, setProvinceOverride] = useState<string | null>(null);
  const [cityOverride, setCityOverride] = useState<string | null>(null);
  const province = provinceOverride ?? (hasExplicitLocation ? activeProvince : "");
  const city = cityOverride ?? (hasExplicitLocation ? activeCity : "");
  const setProvince = (v: string) => setProvinceOverride(v);
  const setCity = (v: string) => setCityOverride(v);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole || "buyer");

  // Developer-specific fields (سازنده و انبوه‌ساز شرکتی)
  const [developerCompanyName, setDeveloperCompanyName] = useState("");
  const [developerLegalEntityType, setDeveloperLegalEntityType] = useState("سهامی خاص");
  const [developerGrade, setDeveloperGrade] = useState("پایه ۱ انبوه‌سازی");
  const [developerRegistrationNumber, setDeveloperRegistrationNumber] = useState("");
  const [developerNationalId, setDeveloperNationalId] = useState("");
  const [developerConstructionLicense, setDeveloperConstructionLicense] = useState("");
  const [developerOfficePhone, setDeveloperOfficePhone] = useState("");

  // Agency-specific fields
  const [agencyLegalName, setAgencyLegalName] = useState("");
  const [agencyRegistrationNumber, setAgencyRegistrationNumber] = useState("");
  const [agencyOwnerNationalCode, setAgencyOwnerNationalCode] = useState("");
  const [agencyLicenseNumber, setAgencyLicenseNumber] = useState("");
  const [agencyOfficePhone, setAgencyOfficePhone] = useState("");
  const [agencyAddress, setAgencyAddress] = useState("");

  // Agent-specific fields
  const [agentAffiliationType, setAgentAffiliationType] = useState<"independent" | "agency">("independent");
  const [selectedAgencyId, setSelectedAgencyId] = useState("");
  const [publicAgencies, setPublicAgencies] = useState<Array<{ id: string; name: string; legalEntityName?: string | null; city: string; isVerified: boolean }>>([]);

  useEffect(() => {
    if (selectedRole === "agent" && publicAgencies.length === 0) {
      fetch("/api/agencies/public")
        .then((r) => r.json())
        .then((d) => {
          if (d?.success && Array.isArray(d.agencies)) {
            setPublicAgencies(d.agencies);
          }
        })
        .catch(() => {});
    }
  }, [selectedRole, publicAgencies.length]);

  // Captcha State
  const [isCaptchaValid, setIsCaptchaValid] = useState(false);
  const [captchaPayload, setCaptchaPayload] = useState<CaptchaPayload | undefined>(undefined);
  const [captchaError, setCaptchaError] = useState(false);
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);

  const handleCaptchaVerify = useCallback((valid: boolean, payload?: CaptchaPayload) => {
    setIsCaptchaValid(valid);
    setCaptchaPayload(valid ? payload : undefined);
    if (valid) setCaptchaError(false);
  }, []);

  // Feedback State
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const switchMode = (newMode: "signup" | "signin") => {
    setMode(newMode);
    setTwoFactorToken(null);
    setTwoFactorCode("");
    setErrorMsg(null);
    setConfirmPassword("");
    setSuccessMsg(null);
    setIsCaptchaValid(false);
    setCaptchaPayload(undefined);
    setCaptchaError(false);
  };

  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorToken) return;
    setErrorMsg(null);
    if (!twoFactorCode.trim()) {
      setErrorMsg("لطفاً کد ۶ رقمی Google Authenticator یا کد بازیابی را وارد کنید.");
      return;
    }
    setLoading(true);
    const res = await verifyAdminTwoFactor({
      twoFactorToken,
      code: twoFactorCode.trim(),
    });
    if (!res.success) {
      setErrorMsg(res.error || "کد دومرحله‌ای معتبر نیست.");
      setLoading(false);
      return;
    }
    setSuccessMsg(
      res.usedBackupCode
        ? `تأیید با کد بازیابی انجام شد (${res.remainingBackupCodes ?? 0} کد باقی‌مانده). در حال ورود به پنل مدیریت...`
        : `تأیید دومرحله‌ای انجام شد. خوش آمدید ${res.userName || "مدیر گرامی"}!`
    );
    const safeNext = sanitizeNextUrl(nextUrl);
    const destination = safeNext === "/" || safeNext === "/admin" ? "/profile" : safeNext;
    setTimeout(() => {
      router.push(destination);
      router.refresh();
    }, 600);
  };

  const activeRoleData = useMemo(() => {
    return ROLES_CONFIG.find((r) => r.role === selectedRole) || ROLES_CONFIG[0];
  }, [selectedRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCaptchaError(false);

    if (!isCaptchaValid || !captchaPayload) {
      setCaptchaError(true);
      setErrorMsg("لطفاً کد امنیتی ضد ربات را وارد فرمایید.");
      return;
    }

    if (mode === "signup") {
      if (!province || !city) {
        setErrorMsg("لطفاً ابتدا استان و شهر (یا شهرستان) خود را انتخاب نمایید.");
        return;
      }
      if (contact.includes("@") || !isValidIranMobile(contact)) {
        setErrorMsg("ثبت‌نام فقط با شماره تلفن همراه معتبر ایرانی (۱۱ رقم با شروع ۰۹) امکان‌پذیر است و ایمیل پذیرفته نمی‌شود.");
        return;
      }
    } else if (!contact.trim() || contact.trim().length < 5) {
      setErrorMsg("لطفاً شماره تلفن همراه معتبر خود را وارد کنید.");
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg("کلمه عبور باید حداقل ۶ کاراکتر باشد.");
      return;
    }

    setLoading(true);

    if (mode === "signup") {
      if (!firstName.trim() || !lastName.trim()) {
        setErrorMsg("لطفاً نام و نام خانوادگی خود را کامل وارد کنید.");
        setLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("کلمه عبور و تکرار آن یکسان نیستند. لطفاً بررسی فرمایید.");
        setLoading(false);
        return;
      }

      if (selectedRole === "developer" && !developerCompanyName.trim()) {
        setErrorMsg("لطفاً نام شرکت، هلدینگ یا گروه ساختمانی را وارد کنید.");
        setLoading(false);
        return;
      }

      if (selectedRole === "agency" && !agencyLegalName.trim()) {
        setErrorMsg("لطفاً نام حقوقی و رسمی آژانس املاک را وارد کنید.");
        setLoading(false);
        return;
      }

      if (selectedRole === "agent" && agentAffiliationType === "agency" && !selectedAgencyId) {
        setErrorMsg("لطفاً آژانس املاک مورد نظر خود را انتخاب کنید یا گزینه فعالیت مستقل را برگزینید.");
        setLoading(false);
        return;
      }

      const extraFields: Record<string, unknown> = {};
      if (selectedRole === "developer") {
        extraFields.developerCompanyName = developerCompanyName.trim();
        extraFields.developerLegalEntityType = developerLegalEntityType;
        extraFields.developerGrade = developerGrade;
        extraFields.developerRegistrationNumber = developerRegistrationNumber.trim();
        extraFields.developerNationalId = developerNationalId.trim();
        extraFields.developerConstructionLicense = developerConstructionLicense.trim();
        extraFields.developerOfficePhone = developerOfficePhone.trim();
      } else if (selectedRole === "agency") {
        extraFields.agencyLegalName = agencyLegalName.trim();
        extraFields.agencyRegistrationNumber = agencyRegistrationNumber.trim();
        extraFields.agencyOwnerNationalCode = agencyOwnerNationalCode.trim();
        extraFields.agencyLicenseNumber = agencyLicenseNumber.trim();
        extraFields.agencyOfficePhone = agencyOfficePhone.trim();
        extraFields.agencyAddress = agencyAddress.trim();
      } else if (selectedRole === "agent") {
        extraFields.agentAffiliationType = agentAffiliationType;
        if (agentAffiliationType === "agency") {
          extraFields.selectedAgencyId = selectedAgencyId;
        }
      }

      const res = await signUpClassic({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        contact: normalizeIranMobile(contact),
        password,
        role: selectedRole,
        province,
        city,
        extraFields,
        captchaToken: captchaPayload.token,
        captchaAnswer: captchaPayload.answer
      });

      if (!res.success) {
        setErrorMsg(res.error || "ثبت‌نام ناموفق بود. لطفاً مجدداً تلاش فرمایید.");
        setCaptchaError(true);
        setCaptchaRefreshKey((k) => k + 1);
        setLoading(false);
        return;
      }

      setSuccessMsg(`حساب کاربری «${activeRoleData.label}» با موفقیت ایجاد شد! در حال انتقال...`);
    } else {
      const res = await signInClassic({
        contact: contact.trim(),
        password,
        captchaToken: captchaPayload.token,
        captchaAnswer: captchaPayload.answer
      });

      if (!res.success) {
        setErrorMsg(res.error || "ورود ناموفق بود. لطفاً اطلاعات حساب را بررسی فرمایید.");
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

      setSuccessMsg(`خوش آمدید، ${res.userName || "کاربر گرامی"}! در حال انتقال...`);
      const safeNextAdmin = sanitizeNextUrl(nextUrl);
      const targetAfterSignin =
        safeNextAdmin === "/admin"
          ? "/profile"
          : safeNextAdmin;
      setTimeout(() => {
        router.push(targetAfterSignin);
        router.refresh();
      }, 700);
      return;
    }

    const safeNext = sanitizeNextUrl(nextUrl);
    setTimeout(() => {
      router.push(safeNext);
      router.refresh();
    }, 700);
  };

  return (
    <div
      className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between relative selection:bg-amber-500/30 font-sans"
      dir="rtl"
    >
      {/* Ambient Lighting & Luxury Grid Backdrop */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[360px] bg-gradient-to-b from-amber-500/15 via-amber-500/4 to-transparent blur-3xl pointer-events-none rounded-full" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none opacity-40" />

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8 py-4 sm:py-5 flex items-center justify-between shrink-0">
        <Link href="/" className="inline-flex items-center gap-3 group">
          <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-amber-500/40 group-hover:border-amber-500 transition-colors shadow-md shadow-amber-500/10">
            <Image src="/logo.jpg" alt="یه خونه" fill className="object-cover" priority />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-black text-amber-400 tracking-tight">یه خونه</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white px-3.5 py-1.5 rounded-xl hover:bg-slate-900/80 border border-transparent hover:border-slate-800 transition-all group"
        >
          <span>بازگشت به سایت</span>
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform text-slate-400 group-hover:text-amber-400" />
        </Link>
      </header>

      {/* Main Center Stage */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-4 py-2 sm:py-4 flex-1 flex flex-col justify-center items-center">
        <div
          className={`w-full bg-slate-900/75 backdrop-blur-2xl border border-white/[0.08] shadow-[0_25px_70px_-15px_rgba(0,0,0,0.85)] rounded-3xl p-5 sm:p-7 space-y-5 transition-all ${
            mode === "signin" ? "max-w-lg" : "max-w-4xl"
          }`}
        >
          {/* Card Top: Title & Mode Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg sm:text-xl md:text-2xl font-black text-white tracking-tight">
                  {mode === "signup" ? "عضویت در سامانه مسکن «یه خونه»" : "ورود به حساب کاربری"}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 font-bold">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>معاملات و تهاتر مسکن</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                {mode === "signup"
                  ? "ابتدا استان و شهر خود را انتخاب کنید و سپس با شماره تلفن همراه عضو شوید."
                  : "شماره تلفن همراه و کلمه عبور خود را وارد نمایید."}
              </p>
            </div>

            {/* Pill Mode Switcher */}
            <div className="flex items-center p-1 rounded-2xl bg-slate-950 border border-slate-800 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${
                  mode === "signup"
                    ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/25"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ثبت‌نام
              </button>
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-black transition-all ${
                  mode === "signin"
                    ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/25"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ورود
              </button>
            </div>
          </div>

          {/* Context Notice / Alerts */}
          {notice && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs sm:text-sm flex items-center gap-2.5 shadow-sm">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" />
              <span>{notice}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-red-950/60 border border-red-500/30 text-red-300 text-xs sm:text-sm flex items-center gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm flex items-center gap-2.5 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form Content */}
          {twoFactorToken ? (
            <form onSubmit={handleTwoFactorSubmit} className="space-y-4 py-2">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 space-y-1.5">
                <div className="flex items-center gap-2 font-black text-amber-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>احراز هویت دومرحله‌ای مدیر (Google Authenticator)</span>
                </div>
                <p className="text-amber-100/85 leading-relaxed">
                  رمز عبور تأیید شد. لطفاً کد ۶ رقمی نمایش‌داده‌شده در اپلیکیشن Authenticator (یا یکی از کدهای بازیابی ۸ کاراکتری) را وارد نمایید.
                </p>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-black text-slate-200 mb-1.5">
                  کد ۶ رقمی Authenticator یا کد بازیابی:
                </label>
                <input
                  type="text"
                  autoComplete="one-time-code"
                  dir="ltr"
                  autoFocus
                  required
                  placeholder="123456 یا XXXX-XXXX"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-700 rounded-2xl px-4 py-3.5 text-center text-lg font-mono font-black tracking-[0.25em] text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !twoFactorCode.trim()}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-l from-amber-500 via-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>تأیید و ورود امن به پنل مدیریت</span>
                    <ArrowLeft className="w-5 h-5" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTwoFactorToken(null);
                  setTwoFactorCode("");
                  setErrorMsg(null);
                  setCaptchaRefreshKey((k) => k + 1);
                }}
                className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                بازگشت به فرم ورود
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit}>
            {mode === "signup" ? (
              /* SIGNUP: STEP 1 LOCATION FIRST + 2-COLUMN BALANCED WIDESCREEN GRID */
              <div className="space-y-5">
                {/* STEP 1: Mandatory Province & City Selection FIRST */}
                <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-300">
                      <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>۱. از کدام استان و شهر اقدام به ثبت‌نام می‌کنید؟</span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      پوشش سراسری ۳۱ استان و تمام شهرستان‌های ایران
                    </span>
                  </div>
                  <ProvinceCitySelect
                    province={province}
                    city={city}
                    onChange={(p, c) => {
                      setProvince(p);
                      setCity(c);
                    }}
                    required={true}
                  />
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    پس از عضویت، آگهی‌ها و نقشه هوشمند صرفاً برای <strong className="text-slate-200">استان و شهر انتخابی شما</strong> نمایش داده می‌شود (بعداً در هر زمان از پنل خود می‌توانید آن را تغییر دهید).
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                
                {/* RIGHT COLUMN: Role Selection & Identity */}
                <div className="space-y-4">
                  {/* Role Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs sm:text-sm font-black text-slate-200">
                        ۲. نقش شما در سامانه:
                      </label>
                      <span className="text-xs text-amber-400 font-bold">
                        {activeRoleData.label}
                      </span>
                    </div>

                    {/* 5 Clean Role Buttons */}
                    <div className="grid grid-cols-2 gap-2">
                      {ROLES_CONFIG.map((opt, idx) => {
                        const Icon = opt.icon;
                        const isSelected = selectedRole === opt.role;
                        const isFullWidthLast = ROLES_CONFIG.length % 2 === 1 && idx === ROLES_CONFIG.length - 1;
                        return (
                          <button
                            key={opt.role}
                            type="button"
                            onClick={() => setSelectedRole(opt.role)}
                            className={`p-2.5 rounded-2xl border text-right transition-all flex items-center gap-2.5 ${
                              isFullWidthLast ? "col-span-2" : ""
                            } ${
                              isSelected
                                ? "bg-amber-500/20 border-amber-500 text-white ring-1 ring-amber-500/60 shadow-md shadow-amber-500/10"
                                : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                            }`}
                          >
                            <div
                              className={`p-2 rounded-xl shrink-0 transition-colors ${
                                isSelected ? "bg-amber-500 text-slate-950 shadow-sm" : "bg-slate-900 text-slate-400"
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <span
                              className={`text-xs sm:text-sm font-bold truncate flex-1 ${
                                isSelected ? "text-amber-300 font-black" : "text-slate-300"
                              }`}
                            >
                              {opt.label}
                            </span>
                            {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-xs text-slate-400 mt-1.5 px-0.5">
                      💡 {activeRoleData.shortDesc}
                    </p>
                  </div>

                  {/* Name Fields (2 Columns) */}
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-slate-200 mb-1.5">
                      ۳. مشخصات فردی:
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                        <input
                          type="text"
                          required
                          placeholder="نام"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl pr-9 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-semibold transition-colors"
                        />
                      </div>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                        <input
                          type="text"
                          required
                          placeholder="نام خانوادگی"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl pr-9 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-semibold transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Contact Field (Mobile Phone Only) */}
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-slate-200 mb-1.5">
                      ۴. شماره تلفن همراه (فقط موبایل):
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                      <input
                        type="tel"
                        inputMode="numeric"
                        required
                        dir="ltr"
                        maxLength={14}
                        placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl pr-9 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left font-sans font-semibold transition-colors"
                      />
                    </div>
                  </div>

                  {/* Role-Specific Fields for Developer (سازنده و انبوه‌ساز شرکتی) */}
                  {selectedRole === "developer" && (
                    <div className="p-3.5 rounded-2xl bg-teal-500/5 border border-teal-500/25 space-y-2.5">
                      <div className="text-xs font-black text-teal-300 flex items-center gap-1.5">
                        <HardHat className="w-4 h-4 shrink-0" />
                        مشخصات حقوقی شرکت سازنده / گروه انبوه‌سازی (نام بالا متعلق به مدیرعامل یا نماینده رسمی است)
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="نام شرکت یا گروه ساختمانی (مثلاً: آریا سازه)"
                        value={developerCompanyName}
                        onChange={(e) => setDeveloperCompanyName(e.target.value)}
                        className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 font-semibold"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={developerLegalEntityType}
                          onChange={(e) => setDeveloperLegalEntityType(e.target.value)}
                          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-semibold"
                        >
                          <option value="سهامی خاص">شرکت سهامی خاص</option>
                          <option value="با مسئولیت محدود">با مسئولیت محدود</option>
                          <option value="تعاونی مسکن">تعاونی مسکن</option>
                          <option value="هلدینگ ساختمانی">هلدینگ ساختمانی</option>
                          <option value="گروه سازندگان حقیقی">گروه سازندگان حقیقی</option>
                        </select>
                        <select
                          value={developerGrade}
                          onChange={(e) => setDeveloperGrade(e.target.value)}
                          className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-semibold"
                        >
                          <option value="پایه ۱ انبوه‌سازی">پایه ۱ انبوه‌سازی</option>
                          <option value="پایه ۲ انبوه‌سازی">پایه ۲ انبوه‌سازی</option>
                          <option value="پایه ۳ انبوه‌سازی">پایه ۳ انبوه‌سازی</option>
                          <option value="انبوه‌ساز تخصصی">انبوه‌ساز تخصصی</option>
                          <option value="سازنده مسکن">سازنده مسکن</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شماره ثبت شرکت"
                          value={developerRegistrationNumber}
                          onChange={(e) => setDeveloperRegistrationNumber(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شناسه ملی شرکت"
                          value={developerNationalId}
                          onChange={(e) => setDeveloperNationalId(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شماره پروانه انبوه‌سازی"
                          value={developerConstructionLicense}
                          onChange={(e) => setDeveloperConstructionLicense(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="تلفن ثابت دفتر مرکزی"
                          value={developerOfficePhone}
                          onChange={(e) => setDeveloperOfficePhone(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
                        />
                      </div>
                    </div>
                  )}

                  {/* Role-Specific Fields for Agency */}
                  {selectedRole === "agency" && (
                    <div className="p-3.5 rounded-2xl bg-purple-500/5 border border-purple-500/25 space-y-2.5">
                      <div className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4" />
                        مشخصات حقوقی املاک و صاحب امتیاز (نام و نام خانوادگی بالا متعلق به صاحب املاک است)
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="نام رسمی املاک (مثلاً: مسکن بزرگ نیاوران)"
                        value={agencyLegalName}
                        onChange={(e) => setAgencyLegalName(e.target.value)}
                        className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 font-semibold"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="کد ملی صاحب املاک"
                          value={agencyOwnerNationalCode}
                          onChange={(e) => setAgencyOwnerNationalCode(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 text-left font-sans"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شماره ثبت / شناسه صنفی"
                          value={agencyRegistrationNumber}
                          onChange={(e) => setAgencyRegistrationNumber(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 text-left font-sans"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شماره پروانه کسب"
                          value={agencyLicenseNumber}
                          onChange={(e) => setAgencyLicenseNumber(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 text-left font-sans"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="تلفن ثابت دفتر"
                          value={agencyOfficePhone}
                          onChange={(e) => setAgencyOfficePhone(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 text-left font-sans"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="نشانی کامل دفتر املاک (اختیاری)"
                        value={agencyAddress}
                        onChange={(e) => setAgencyAddress(e.target.value)}
                        className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                  )}

                  {/* Role-Specific Fields for Agent */}
                  {selectedRole === "agent" && (
                    <div className="p-3.5 rounded-2xl bg-violet-500/5 border border-violet-500/25 space-y-2.5">
                      <div className="text-xs font-black text-violet-300 flex items-center gap-1.5">
                        <Briefcase className="w-4 h-4" />
                        وضعیت فعالیت مشاور املاک
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setAgentAffiliationType("independent")}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                            agentAffiliationType === "independent"
                              ? "bg-violet-500/20 border-violet-500 text-white"
                              : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          مشاور مستقل (شخصی)
                        </button>
                        <button
                          type="button"
                          onClick={() => setAgentAffiliationType("agency")}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                            agentAffiliationType === "agency"
                              ? "bg-violet-500/20 border-violet-500 text-white"
                              : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          از طرف آژانس املاک خاص
                        </button>
                      </div>

                      {agentAffiliationType === "agency" && (
                        <div className="space-y-1.5">
                          <select
                            value={selectedAgencyId}
                            onChange={(e) => setSelectedAgencyId(e.target.value)}
                            className="w-full bg-slate-950/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-500 font-bold"
                          >
                            <option value="">-- انتخاب آژانس املاک ثبت‌شده --</option>
                            {publicAgencies.map((ag) => (
                              <option key={ag.id} value={ag.id}>
                                {ag.legalEntityName || ag.name} ({ag.city})
                              </option>
                            ))}
                          </select>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            درخواست عضویت شما پس از ثبت‌نام برای تأیید به صاحب آژانس ارسال می‌شود.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* LEFT COLUMN: Security & Submission */}
                <div className="space-y-4 flex flex-col justify-between">
                  {/* Password & Confirm Password */}
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-slate-200 mb-1.5">
                      ۵. کلمه عبور و تکرار آن:
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          dir="ltr"
                          placeholder="کلمه عبور"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl pr-9 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left font-sans font-semibold transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          required
                          dir="ltr"
                          placeholder="تکرار کلمه عبور"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className={`w-full bg-slate-950/70 border rounded-2xl pr-9 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold transition-colors ${
                            confirmPassword && confirmPassword === password && password.length >= 6
                              ? "border-emerald-500/80"
                              : confirmPassword && confirmPassword !== password
                              ? "border-red-500"
                              : "border-slate-800 focus:border-amber-500"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Smart Captcha */}
                  <div className="space-y-1">
                    <label className="block text-xs sm:text-sm font-black text-slate-200">
                      ۶. اعتبارسنجی ضد ربات:
                    </label>
                    <SmartCaptcha onVerify={handleCaptchaVerify} hasError={captchaError} hideLabel={true} refreshTrigger={captchaRefreshKey} />
                  </div>

                  {/* Action Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-l from-amber-500 via-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-[0.99] text-slate-950 font-black text-sm sm:text-base shadow-xl shadow-amber-500/25 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60"
                  >
                    {loading ? (
                      <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>ثبت نهایی و ورود به سامانه «یه خونه»</span>
                        <ArrowLeft className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
              </div>
            ) : (
              /* SIGNIN: COMPACT SINGLE COLUMN WITH COMFORTABLE READABLE FONTS */
              <div className="space-y-4 py-1">
                <div>
                  <label className="block text-xs sm:text-sm font-black text-slate-200 mb-1.5">
                    شماره تلفن همراه (یا ایمیل اختصاصی مدیریت):
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                    <input
                      type="text"
                      inputMode="email"
                      required
                      dir="ltr"
                      placeholder="۰۹۱۲۳۴۵۶۷۸۹ یا admin@yekhoone.ir"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl pr-10 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left font-sans font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs sm:text-sm font-black text-slate-200">کلمه عبور:</label>
                    <span className="text-xs text-amber-400 hover:text-amber-300 cursor-pointer font-bold">
                      فراموشی کلمه عبور؟
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      dir="ltr"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-950/70 border border-slate-800 rounded-2xl pr-10 pl-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 text-left font-sans font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs sm:text-sm font-black text-slate-200">
                    کد امنیتی ضد ربات:
                  </label>
                  <SmartCaptcha onVerify={handleCaptchaVerify} hasError={captchaError} hideLabel={true} refreshTrigger={captchaRefreshKey} />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-l from-amber-500 via-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-[0.99] text-slate-950 font-black text-sm sm:text-base shadow-xl shadow-amber-500/25 transition-all flex items-center justify-center gap-2.5 disabled:opacity-60"
                >
                  {loading ? (
                    <span className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>ورود به حساب کاربری</span>
                      <ArrowLeft className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            )}
          </form>
          )}

          {/* Quick Switch Prompt */}
          <div className="text-center pt-2 border-t border-slate-800/60">
            {mode === "signup" ? (
              <p className="text-xs sm:text-sm text-slate-400">
                قبلاً در سامانه ثبت‌نام کرده‌اید؟{" "}
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="text-amber-400 hover:text-amber-300 font-black underline underline-offset-4 mr-1 transition-colors"
                >
                  وارد حساب خود شوید
                </button>
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-400">
                هنوز حساب کاربری ندارید؟{" "}
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className="text-amber-400 hover:text-amber-300 font-black underline underline-offset-4 mr-1 transition-colors"
                >
                  همین حالا رایگان ثبت‌نام کنید
                </button>
              </p>
            )}
          </div>
        </div>
      </main>

      {/* Bottom Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-800/40 shrink-0">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>ارتباط امن SSL و احراز هویت رمزنگاری‌شده ۲۵۶ بیتی</span>
        </div>
        <p>© تمامی حقوق محفوظ و متعلق به سامانه هوشمند «یه خونه» است.</p>
      </footer>
    </div>
  );
}
