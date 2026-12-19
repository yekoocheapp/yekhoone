"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import SmartCaptcha, { type CaptchaPayload } from "./SmartCaptcha";
import ProvinceCitySelect from "./ProvinceCitySelect";
import { UserRole } from "@/data/users";
import { isValidIranMobile, normalizeIranMobile } from "@/data/iranLocations";
import {
  User,
  Phone,
  Lock,
  MapPin,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Briefcase,
  Building2,
  HardHat,
  Check
} from "lucide-react";

interface ClassicSignUpFormProps {
  onSuccess?: () => void;
  className?: string;
  defaultMode?: "signup" | "signin";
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
    shortDesc: "جستجو، رهن، خرید و معاوضه تهاتری در ۲۲ منطقه تهران",
    icon: Home
  },
  {
    role: "seller",
    label: "مالک شخصی",
    shortDesc: "ثبت مستقیم ملک شخصی برای فروش، اجاره، تهاتر یا عرضه کلنگی جهت مشارکت",
    icon: KeyRound
  },
  {
    role: "developer",
    label: "سازنده و انبوه‌ساز",
    shortDesc: "ثبت برند و شرکت ساختمانی، پیش‌فروش پروژه‌ها، رزومه ساخت و مشارکت",
    icon: HardHat
  },
  {
    role: "agent",
    label: "مشاور رسمی",
    shortDesc: "فایلینگ تخصصی، دسترسی به متقاضیان و نشست آنلاین قرارداد",
    icon: Briefcase
  },
  {
    role: "agency",
    label: "دپارتمان املاک",
    shortDesc: "پنل راهبری آژانس، مدیریت تیم مشاوران و نظارت بر قراردادها",
    icon: Building2
  }
];

export default function ClassicSignUpForm({
  onSuccess,
  className = "",
  defaultMode = "signup"
}: ClassicSignUpFormProps) {
  const { signUpClassic, signInClassic, activeProvince, activeCity, hasExplicitLocation } = useUser();
  const [mode, setMode] = useState<"signup" | "signin">(defaultMode);

  // Form Fields (auto pre-filled from guest's previously selected city)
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
  const [selectedRole, setSelectedRole] = useState<UserRole>("buyer");

  // Agency-specific fields
  const [agencyLegalName, setAgencyLegalName] = useState("");
  const [agencyRegistrationNumber, setAgencyRegistrationNumber] = useState("");
  const [agencyOwnerNationalCode, setAgencyOwnerNationalCode] = useState("");
  const [agencyLicenseNumber, setAgencyLicenseNumber] = useState("");

  // Developer / Mass Builder fields
  const [developerCompanyName, setDeveloperCompanyName] = useState("");
  const [developerLegalEntityType, setDeveloperLegalEntityType] = useState("شرکت ساختمانی و انبوه‌سازی");
  const [developerRegistrationNumber, setDeveloperRegistrationNumber] = useState("");
  const [developerConstructionLicense, setDeveloperConstructionLicense] = useState("");
  const [developerGrade, setDeveloperGrade] = useState("پایه ۱ انبوه‌سازی");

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

  const activeRoleData = useMemo(() => {
    return ROLES_CONFIG.find((r) => r.role === selectedRole) || ROLES_CONFIG[0];
  }, [selectedRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCaptchaError(false);

    if (!isCaptchaValid) {
      setCaptchaError(true);
      setErrorMsg("لطفاً کد امنیتی ضد ربات را به طور صحیح وارد فرمایید.");
      return;
    }

    if (mode === "signup") {
      if (!province || !city) {
        setErrorMsg("لطفاً ابتدا استان و شهر خود را انتخاب نمایید.");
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
      if (!firstName.trim()) {
        setErrorMsg("لطفاً نام خود را وارد کنید.");
        setLoading(false);
        return;
      }
      if (!lastName.trim()) {
        setErrorMsg("لطفاً نام خانوادگی خود را وارد کنید.");
        setLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("کلمه عبور و تکرار آن یکسان نیستند. لطفاً مجدداً بررسی فرمایید.");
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
        extraFields.developerRegistrationNumber = developerRegistrationNumber.trim();
        extraFields.developerConstructionLicense = developerConstructionLicense.trim();
        extraFields.developerGrade = developerGrade;
      } else if (selectedRole === "agency") {
        extraFields.agencyLegalName = agencyLegalName.trim();
        extraFields.agencyRegistrationNumber = agencyRegistrationNumber.trim();
        extraFields.agencyOwnerNationalCode = agencyOwnerNationalCode.trim();
        extraFields.agencyLicenseNumber = agencyLicenseNumber.trim();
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
        captchaToken: captchaPayload?.token,
        captchaAnswer: captchaPayload?.answer,
        extraFields
      });

      if (!res.success) {
        setErrorMsg(res.error || "ثبت‌نام ناموفق بود. لطفاً مجدداً تلاش فرمایید.");
        setCaptchaError(true);
        setCaptchaRefreshKey((k) => k + 1);
        setLoading(false);
        return;
      }

      setSuccessMsg(`حساب کاربری «${activeRoleData.label}» با موفقیت ایجاد شد!`);
    } else {
      const res = await signInClassic({
        contact: contact.trim(),
        password,
        captchaToken: captchaPayload?.token,
        captchaAnswer: captchaPayload?.answer
      });

      if (!res.success) {
        setErrorMsg(res.error || "ورود ناموفق بود. لطفاً اطلاعات خود را بررسی فرمایید.");
        setCaptchaError(true);
        setCaptchaRefreshKey((k) => k + 1);
        setLoading(false);
        return;
      }

      setSuccessMsg(`خوش آمدید، ${res.userName || "کاربر گرامی"}!`);
    }

    setLoading(false);
    if (onSuccess) {
      setTimeout(() => {
        onSuccess();
      }, 600);
    }
  };

  return (
    <div className={`space-y-4 ${className}`} dir="rtl">
      {/* Tab Switcher */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-inner">
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setErrorMsg(null);
            setConfirmPassword("");
          }}
          className={`py-2 rounded-xl text-xs font-black transition-all ${
            mode === "signup"
              ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
              : "text-slate-400 hover:text-white"
          }`}
        >
          ثبت‌نام کاربر جدید
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setErrorMsg(null);
            setConfirmPassword("");
          }}
          className={`py-2 rounded-xl text-xs font-black transition-all ${
            mode === "signin"
              ? "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20"
              : "text-slate-400 hover:text-white"
          }`}
        >
          ورود به حساب موجود
        </button>
      </div>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/30 text-red-300 text-xs flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === "signup" && (
          <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/25 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black text-amber-300">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>استان و شهر محل سکونت / فعالیت:</span>
            </div>
            <ProvinceCitySelect
              province={province}
              city={city}
              onChange={(p, c) => {
                setProvince(p);
                setCity(c);
              }}
              compact={true}
              showLabels={false}
              required={true}
            />
          </div>
        )}

        {mode === "signup" && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-300">
              نقش شما در سامانه:
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ROLES_CONFIG.map((opt) => {
                const Icon = opt.icon;
                const isSelected = selectedRole === opt.role;
                return (
                  <button
                    key={opt.role}
                    type="button"
                    onClick={() => setSelectedRole(opt.role)}
                    className={`p-2 rounded-xl border text-right transition-all flex items-center gap-2 ${
                      isSelected
                        ? "bg-amber-500/15 border-amber-500/80 text-white shadow-sm ring-1 ring-amber-500/40"
                        : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <div
                      className={`p-1 rounded-lg shrink-0 ${
                        isSelected ? "bg-amber-500 text-slate-950" : "bg-slate-900 text-slate-400"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span
                      className={`text-xs font-bold truncate flex-1 ${
                        isSelected ? "text-amber-300 font-black" : "text-slate-300"
                      }`}
                    >
                      {opt.label}
                    </span>
                    {isSelected && <Check className="w-3 h-3 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-400/90 px-1 pt-0.5">
              💡 {activeRoleData.shortDesc}
            </p>
          </div>
        )}

        {/* First & Last Name */}
        {mode === "signup" && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">نام</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                <input
                  type="text"
                  required
                  placeholder="علیرضا"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-semibold"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">نام خانوادگی</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                <input
                  type="text"
                  required
                  placeholder="مهرابی"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-semibold"
                />
              </div>
            </div>
          </div>
        )}

        {/* Contact Input (Mobile Phone Only) */}
        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">
            شماره تلفن همراه
          </label>
          <div className="relative">
            <Phone className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
            <input
              type="tel"
              inputMode="numeric"
              required
              dir="ltr"
              maxLength={14}
              placeholder="۰۹۱۲۳۴۵۶۷۸۹"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 text-left font-sans font-semibold"
            />
          </div>
        </div>

        {/* Role-Specific Fields for Corporate Developer / Mass Builder */}
        {mode === "signup" && selectedRole === "developer" && (
          <div className="p-3 rounded-xl bg-teal-500/5 border border-teal-500/25 space-y-2">
            <div className="text-[11px] font-black text-teal-300 flex items-center gap-1.5">
              <HardHat className="w-3.5 h-3.5" />
              مشخصات حقوقی شرکت سازنده / انبوه‌ساز (نام بالا متعلق به مدیرعامل یا نماینده است)
            </div>
            <input
              type="text"
              required
              placeholder="نام شرکت، هلدینگ یا گروه ساختمانی *"
              value={developerCompanyName}
              onChange={(e) => setDeveloperCompanyName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-teal-500 font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={developerLegalEntityType}
                onChange={(e) => setDeveloperLegalEntityType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                <option value="شرکت ساختمانی و انبوه‌سازی">شرکت سهامی / مسئولیت محدود</option>
                <option value="هلدینگ عمرانی">هلدینگ ساختمانی و عمرانی</option>
                <option value="تعاونی مسکن">تعاونی مسکن</option>
                <option value="گروه معماری و ساخت">گروه معماری و ساخت</option>
              </select>
              <select
                value={developerGrade}
                onChange={(e) => setDeveloperGrade(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                <option value="انبوه‌ساز ممتاز">انبوه‌ساز ممتاز</option>
                <option value="پایه ۱ انبوه‌سازی">پایه ۱ انبوه‌سازی</option>
                <option value="پایه ۲ انبوه‌سازی">پایه ۲ انبوه‌سازی</option>
                <option value="پایه ۳ / سازنده حرفه‌ای">پایه ۳ / سازنده حرفه‌ای</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                dir="ltr"
                placeholder="شماره ثبت / شناسه ملی"
                value={developerRegistrationNumber}
                onChange={(e) => setDeveloperRegistrationNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
              />
              <input
                type="text"
                dir="ltr"
                placeholder="شماره پروانه انبوه‌سازی"
                value={developerConstructionLicense}
                onChange={(e) => setDeveloperConstructionLicense(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
              />
            </div>
          </div>
        )}

        {/* Role-Specific Fields for Agency */}
        {mode === "signup" && selectedRole === "agency" && (
          <div className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/25 space-y-2">
            <div className="text-[11px] font-black text-purple-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              مشخصات حقوقی املاک (نام بالا متعلق به صاحب املاک است)
            </div>
            <input
              type="text"
              required
              placeholder="نام حقوقی / رسمی املاک"
              value={agencyLegalName}
              onChange={(e) => setAgencyLegalName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                dir="ltr"
                placeholder="کد ملی صاحب املاک"
                value={agencyOwnerNationalCode}
                onChange={(e) => setAgencyOwnerNationalCode(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 text-left font-sans"
              />
              <input
                type="text"
                dir="ltr"
                placeholder="شماره ثبت / پروانه کسب"
                value={agencyRegistrationNumber}
                onChange={(e) => setAgencyRegistrationNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 text-left font-sans"
              />
            </div>
            <input
              type="text"
              dir="ltr"
              placeholder="شماره پروانه کسب (اختیاری)"
              value={agencyLicenseNumber}
              onChange={(e) => setAgencyLicenseNumber(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-purple-500 text-left font-sans"
            />
          </div>
        )}

        {/* Role-Specific Fields for Agent */}
        {mode === "signup" && selectedRole === "agent" && (
          <div className="p-3 rounded-xl bg-violet-500/5 border border-violet-500/25 space-y-2">
            <div className="text-[11px] font-black text-violet-300 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5" />
              نوع فعالیت مشاور
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAgentAffiliationType("independent")}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-all ${
                  agentAffiliationType === "independent"
                    ? "bg-violet-500/20 border-violet-500 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                مشاور مستقل (شخصی)
              </button>
              <button
                type="button"
                onClick={() => setAgentAffiliationType("agency")}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-all ${
                  agentAffiliationType === "agency"
                    ? "bg-violet-500/20 border-violet-500 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                از طرف آژانس املاک
              </button>
            </div>
            {agentAffiliationType === "agency" && (
              <select
                value={selectedAgencyId}
                onChange={(e) => setSelectedAgencyId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500 font-bold"
              >
                <option value="">-- انتخاب آژانس املاک --</option>
                {publicAgencies.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.legalEntityName || ag.name} ({ag.city})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Password */}
        <div>
          <label className="block text-[11px] font-bold text-slate-300 mb-1">کلمه عبور</label>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
            <input
              type={showPassword ? "text" : "password"}
              required
              dir="ltr"
              placeholder="حداقل ۶ کاراکتر"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 text-left font-sans font-semibold"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute left-2.5 top-2.5 text-slate-500 hover:text-slate-300"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Confirm Password (Signup only) */}
        {mode === "signup" && (
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">
              تکرار کلمه عبور
            </label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type={showConfirmPassword ? "text" : "password"}
                required
                dir="ltr"
                placeholder="تکرار کلمه عبور"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full bg-slate-950 border rounded-xl pr-8 pl-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none text-left font-sans font-semibold ${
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
                className="absolute left-2.5 top-2.5 text-slate-500 hover:text-slate-300"
              >
                {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        )}

        {/* Captcha */}
        <div className="pt-0.5">
          <SmartCaptcha
            onVerify={handleCaptchaVerify}
            hasError={captchaError}
            refreshTrigger={captchaRefreshKey}
          />
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-l from-amber-500 via-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-[0.99] text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading ? (
            <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <span>{mode === "signup" ? "ثبت نهایی و ایجاد حساب" : "ورود به حساب کاربری"}</span>
              <ArrowLeft className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
