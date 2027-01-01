"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import SmartCaptcha, { type CaptchaPayload } from "./SmartCaptcha";
import WebOtpLoginPanel from "./WebOtpLoginPanel";
import ProvinceCitySelect from "./ProvinceCitySelect";
import AgencyLocationPicker from "./AgencyLocationPicker";
import MultiOfficePhoneInput from "./MultiOfficePhoneInput";
import { UserRole } from "@/data/users";
import { isValidIranProvinceCity } from "@/data/iranLocations";
import {
  formatIranMobileDisplay,
  getAgencyTypeLabel,
  toLatinDigits,
  validateAgencyBusinessType,
  validateIranLandlinePhones,
  validateIranMobilePhone,
  validateIranNationalCode,
  validatePersonName,
  validateSignupFormClient,
  type AgencyBusinessType,
  type AgencyOfficeType
} from "@/lib/authValidation";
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
  Store,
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
    shortDesc: "جستجو، رهن، خرید و معاوضه تهاتری در سراسر ایران",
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
    label: "آژانس / دپارتمان املاک",
    shortDesc: "ثبت آژانس املاک یا دپارتمان سازمانی، مدیریت مشاوران و نظارت قرارداد",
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
  const [signInMethod, setSignInMethod] = useState<"otp" | "password" | "reset">("otp");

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
  const [agencyType, setAgencyType] = useState<AgencyBusinessType>("agency");
  const [agencyOfficeTypeTouched, setAgencyOfficeTypeTouched] = useState(false);
  const [agencyLegalName, setAgencyLegalName] = useState("");
  const [agencyRegistrationNumber, setAgencyRegistrationNumber] = useState("");
  const [agencyOwnerNationalCode, setAgencyOwnerNationalCode] = useState("");
  const [agencyLicenseNumber, setAgencyLicenseNumber] = useState("");
  const [agencyOfficePhone, setAgencyOfficePhone] = useState("");
  const [agencyOfficeType, setAgencyOfficeType] = useState<AgencyOfficeType>("street_shop");
  const [agencyCoords, setAgencyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [agencyAddress, setAgencyAddress] = useState("");
  const [agencyBuildingUnit, setAgencyBuildingUnit] = useState("");

  // Developer / Mass Builder fields
  const [developerCompanyName, setDeveloperCompanyName] = useState("");
  const [developerLegalEntityType, setDeveloperLegalEntityType] = useState("شرکت ساختمانی و انبوه‌سازی");
  const [developerRegistrationNumber, setDeveloperRegistrationNumber] = useState("");
  const [developerConstructionLicense, setDeveloperConstructionLicense] = useState("");
  const [developerGrade, setDeveloperGrade] = useState("پایه ۱ انبوه‌سازی");
  const [developerOfficePhone, setDeveloperOfficePhone] = useState("");

  // Agent-specific fields
  const [agentAffiliationType, setAgentAffiliationType] = useState<"independent" | "agency">("independent");
  const [selectedAgencyId, setSelectedAgencyId] = useState("");
  const [publicAgencies, setPublicAgencies] = useState<
    Array<{ id: string; name: string; legalEntityName?: string | null; city: string; isVerified: boolean }>
  >([]);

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

  // Field-level & feedback state
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const clearFieldError = useCallback((field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const setSingleFieldError = useCallback((field: string, msg: string | null) => {
    setFieldErrors((prev) => {
      if (!msg) {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      }
      if (prev[field] === msg) return prev;
      return { ...prev, [field]: msg };
    });
  }, []);

  const scrollToFirstError = useCallback(() => {
    if (typeof document === "undefined") return;
    requestAnimationFrame(() => {
      const el = document.querySelector('[data-field-error="true"]');
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }, []);

  const handleCaptchaVerify = useCallback(
    (valid: boolean, payload?: CaptchaPayload) => {
      setIsCaptchaValid(valid);
      setCaptchaPayload(valid ? payload : undefined);
      if (valid) {
        setCaptchaError(false);
        clearFieldError("captcha");
      }
    },
    [clearFieldError]
  );

  const activeRoleData = useMemo(() => {
    return ROLES_CONFIG.find((r) => r.role === selectedRole) || ROLES_CONFIG[0];
  }, [selectedRole]);

  const mobileLiveCheck = useMemo(() => {
    if (!contact.trim()) return null;
    return validateIranMobilePhone(contact);
  }, [contact]);

  const handleFieldBlur = useCallback(
    (field: string) => {
      if (field === "contact") {
        const check = validateIranMobilePhone(contact);
        setSingleFieldError("contact", check.valid ? null : check.error || null);
        return;
      }
      if (mode !== "signup") return;
      switch (field) {
        case "location":
          setSingleFieldError(
            "location",
            !province || !city || !isValidIranProvinceCity(province, city)
              ? "لطفاً ابتدا استان و شهر خود را انتخاب نمایید."
              : null
          );
          break;
        case "firstName":
          setSingleFieldError("firstName", validatePersonName(firstName, "نام"));
          break;
        case "lastName":
          setSingleFieldError("lastName", validatePersonName(lastName, "نام خانوادگی"));
          break;
        case "password":
          setSingleFieldError(
            "password",
            !password
              ? "وارد کردن کلمه عبور الزامی است."
              : password.length < 6
              ? "کلمه عبور باید حداقل ۶ کاراکتر باشد."
              : password.length > 72
              ? "کلمه عبور نباید بیش از ۷۲ کاراکتر باشد."
              : null
          );
          break;
        case "confirmPassword":
          setSingleFieldError(
            "confirmPassword",
            !confirmPassword
              ? "لطفاً تکرار کلمه عبور را وارد کنید."
              : confirmPassword !== password
              ? "کلمه عبور و تکرار آن یکسان نیستند."
              : null
          );
          break;
        case "developerCompanyName":
          setSingleFieldError(
            "developerCompanyName",
            developerCompanyName.trim().length < 2
              ? "نام شرکت یا گروه ساختمانی باید حداقل ۲ حرف باشد."
              : null
          );
          break;
        case "developerOfficePhone": {
          const check = validateIranLandlinePhones(developerOfficePhone, false);
          setSingleFieldError("developerOfficePhone", check.valid ? null : check.error || null);
          break;
        }
        case "agencyLegalName":
          setSingleFieldError(
            "agencyLegalName",
            agencyLegalName.trim().length < 2
              ? `نام حقوقی و رسمی ${getAgencyTypeLabel(agencyType)} باید حداقل ۲ حرف باشد.`
              : null
          );
          break;
        case "agencyOwnerNationalCode": {
          const check = validateIranNationalCode(agencyOwnerNationalCode, true);
          setSingleFieldError("agencyOwnerNationalCode", check.valid ? null : check.error || null);
          break;
        }
        case "agencyOfficePhone": {
          const check = validateIranLandlinePhones(agencyOfficePhone, false);
          setSingleFieldError("agencyOfficePhone", check.valid ? null : check.error || null);
          break;
        }
        case "agencyAddress":
          setSingleFieldError(
            "agencyAddress",
            agencyAddress.trim().length < 10
              ? "نشانی دقیق دفتر املاک را کامل وارد کنید (حداقل ۱۰ کاراکتر) یا از روی نقشه انتخاب نمایید."
              : null
          );
          break;
        case "agencyBuildingUnit":
          setSingleFieldError(
            "agencyBuildingUnit",
            agencyOfficeType === "office_department" && agencyBuildingUnit.trim().length < 2
              ? "برای دپارتمان اداری، ذکر نام ساختمان/برج، طبقه و شماره واحد الزامی است."
              : null
          );
          break;
        case "selectedAgencyId":
          setSingleFieldError(
            "selectedAgencyId",
            agentAffiliationType === "agency" && !selectedAgencyId
              ? "لطفاً آژانس املاک مورد نظر خود را انتخاب کنید."
              : null
          );
          break;
      }
    },
    [
      mode,
      province,
      city,
      firstName,
      lastName,
      contact,
      password,
      confirmPassword,
      developerCompanyName,
      developerOfficePhone,
      agencyLegalName,
      agencyOwnerNationalCode,
      agencyOfficePhone,
      agencyAddress,
      agencyOfficeType,
      agencyBuildingUnit,
      agentAffiliationType,
      selectedAgencyId,
      setSingleFieldError
    ]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCaptchaError(false);

    if (mode === "signup") {
      const errors = validateSignupFormClient({
        province,
        city,
        selectedRole,
        firstName,
        lastName,
        contact,
        password,
        confirmPassword,
        isCaptchaValid: Boolean(isCaptchaValid && captchaPayload),
        developerCompanyName,
        developerOfficePhone,
        agencyType,
        agencyLegalName,
        agencyOwnerNationalCode,
        agencyOfficePhone,
        agencyOfficeType,
        agencyCoords,
        agencyAddress,
        agencyBuildingUnit,
        agentAffiliationType,
        selectedAgencyId
      });

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        if (errors.captcha) setCaptchaError(true);
        setErrorMsg(
          `لطفاً ${Object.keys(errors).length.toLocaleString("fa-IR")} مورد مشخص‌شده در فرم را بررسی و اصلاح فرمایید.`
        );
        scrollToFirstError();
        return;
      }

      setFieldErrors({});
      setLoading(true);

      const normalizedMobile = validateIranMobilePhone(contact).normalized;
      const extraFields: Record<string, unknown> = {};
      if (selectedRole === "developer") {
        extraFields.developerCompanyName = developerCompanyName.trim();
        extraFields.developerLegalEntityType = developerLegalEntityType;
        extraFields.developerRegistrationNumber = developerRegistrationNumber.trim();
        extraFields.developerConstructionLicense = developerConstructionLicense.trim();
        extraFields.developerGrade = developerGrade;
        extraFields.developerOfficePhone = toLatinDigits(developerOfficePhone).trim();
      } else if (selectedRole === "agency") {
        extraFields.agencyType = agencyType;
        extraFields.agencyLegalName = agencyLegalName.trim();
        extraFields.agencyRegistrationNumber = agencyRegistrationNumber.trim();
        extraFields.agencyOwnerNationalCode = toLatinDigits(agencyOwnerNationalCode).trim();
        extraFields.agencyLicenseNumber = agencyLicenseNumber.trim();
        extraFields.agencyOfficePhone = toLatinDigits(agencyOfficePhone).trim();
        extraFields.agencyOfficeType = agencyOfficeType;
        extraFields.agencyAddress = agencyAddress.trim();
        extraFields.agencyBuildingUnit = agencyBuildingUnit.trim();
        extraFields.agencyLat = agencyCoords?.lat;
        extraFields.agencyLng = agencyCoords?.lng;
      } else if (selectedRole === "agent") {
        extraFields.agentAffiliationType = agentAffiliationType;
        if (agentAffiliationType === "agency") {
          extraFields.selectedAgencyId = selectedAgencyId;
        }
      }

      const res = await signUpClassic({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        contact: normalizedMobile,
        password,
        role: selectedRole,
        province,
        city,
        captchaToken: captchaPayload?.token,
        captchaAnswer: captchaPayload?.answer,
        extraFields
      });

      if (!res.success) {
        if (res.fieldErrors && Object.keys(res.fieldErrors).length > 0) {
          setFieldErrors(res.fieldErrors);
        }
        setErrorMsg(res.error || "ثبت‌نام ناموفق بود. لطفاً خطاهای مشخص‌شده را بررسی فرمایید.");
        setCaptchaError(true);
        setCaptchaRefreshKey((k) => k + 1);
        setLoading(false);
        scrollToFirstError();
        return;
      }

      setSuccessMsg(`حساب کاربری «${activeRoleData.label}» با موفقیت ایجاد شد!`);
    } else {
      const signinErrors: Record<string, string> = {};
      const phoneCheck = validateIranMobilePhone(contact);
      if (!phoneCheck.valid && phoneCheck.error) {
        signinErrors.contact = phoneCheck.error;
      }
      if (!password || password.length < 6) {
        signinErrors.password = "کلمه عبور باید حداقل ۶ کاراکتر باشد.";
      }
      if (!isCaptchaValid || !captchaPayload) {
        signinErrors.captcha = "لطفاً کد امنیتی ۵ کاراکتری ضد ربات را وارد کنید.";
      }

      if (Object.keys(signinErrors).length > 0) {
        setFieldErrors(signinErrors);
        if (signinErrors.captcha) setCaptchaError(true);
        setErrorMsg("لطفاً خطاهای مشخص‌شده در فرم ورود را اصلاح فرمایید.");
        scrollToFirstError();
        return;
      }

      setFieldErrors({});
      setLoading(true);

      const res = await signInClassic({
        contact: phoneCheck.normalized,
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
            setFieldErrors({});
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
            setFieldErrors({});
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

      {/* Summary Alerts */}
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
      {mode === "signin" && (
        <div className="space-y-3.5">
          {signInMethod !== "reset" && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-950/90 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setSignInMethod("otp");
                  setErrorMsg(null);
                  setFieldErrors({});
                }}
                className={`py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  signInMethod === "otp"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ورود با کد پیامکی (سریع)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignInMethod("password");
                  setErrorMsg(null);
                  setFieldErrors({});
                }}
                className={`py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  signInMethod === "password"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ورود با رمز عبور
              </button>
            </div>
          )}

          {(signInMethod === "otp" || signInMethod === "reset") && (
            <WebOtpLoginPanel
              initialFlow={signInMethod === "reset" ? "reset_password" : "login"}
              defaultProvince={province}
              defaultCity={city}
              compact={true}
              onAuthenticated={() => {
                if (onSuccess) onSuccess();
              }}
              onSwitchToFullSignup={(prefilledPhone) => {
                setContact(formatIranMobileDisplay(prefilledPhone));
                setMode("signup");
                setErrorMsg(null);
              }}
              onBackToPassword={() => setSignInMethod("password")}
            />
          )}
        </div>
      )}

      {(mode === "signup" || signInMethod === "password") && (
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {mode === "signup" && (
          <div
            data-field-error={fieldErrors.location ? "true" : undefined}
            className={`p-3 rounded-xl border space-y-2 transition-colors ${
              fieldErrors.location
                ? "bg-red-950/15 border-red-500/60"
                : "bg-amber-500/5 border-amber-500/25"
            }`}
          >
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
                if (p && c) clearFieldError("location");
              }}
              compact={true}
              showLabels={false}
              required={true}
            />
            {fieldErrors.location && (
              <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{fieldErrors.location}</span>
              </p>
            )}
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
            <div className="space-y-1" data-field-error={fieldErrors.firstName ? "true" : undefined}>
              <label className="block text-[11px] font-bold text-slate-300">نام</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                <input
                  type="text"
                  placeholder="علیرضا"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    if (fieldErrors.firstName) clearFieldError("firstName");
                  }}
                  onBlur={() => handleFieldBlur("firstName")}
                  aria-invalid={Boolean(fieldErrors.firstName)}
                  className={`w-full bg-slate-950 border rounded-xl pr-8 pl-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none font-semibold ${
                    fieldErrors.firstName
                      ? "border-red-500 bg-red-950/15"
                      : "border-slate-800 focus:border-amber-500"
                  }`}
                />
              </div>
              {fieldErrors.firstName && (
                <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{fieldErrors.firstName}</span>
                </p>
              )}
            </div>
            <div className="space-y-1" data-field-error={fieldErrors.lastName ? "true" : undefined}>
              <label className="block text-[11px] font-bold text-slate-300">نام خانوادگی</label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
                <input
                  type="text"
                  placeholder="مهرابی"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    if (fieldErrors.lastName) clearFieldError("lastName");
                  }}
                  onBlur={() => handleFieldBlur("lastName")}
                  aria-invalid={Boolean(fieldErrors.lastName)}
                  className={`w-full bg-slate-950 border rounded-xl pr-8 pl-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none font-semibold ${
                    fieldErrors.lastName
                      ? "border-red-500 bg-red-950/15"
                      : "border-slate-800 focus:border-amber-500"
                  }`}
                />
              </div>
              {fieldErrors.lastName && (
                <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{fieldErrors.lastName}</span>
                </p>
              )}
            </div>
          </div>
        )}

        {/* Contact Input (Strict Iranian Mobile Phone Pattern) */}
        <div className="space-y-1" data-field-error={fieldErrors.contact ? "true" : undefined}>
          <div className="flex items-center justify-between gap-2">
            <label className="block text-[11px] font-bold text-slate-300">
              شماره تلفن همراه
            </label>
            {mobileLiveCheck?.valid && mobileLiveCheck.operator && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                <span>{mobileLiveCheck.operator}</span>
              </span>
            )}
          </div>
          <div className="relative">
            <Phone className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
            <input
              type="tel"
              inputMode="numeric"
              dir="ltr"
              maxLength={14}
              placeholder="09XX XXX XXXX"
              value={contact}
              onChange={(e) => {
                setContact(toLatinDigits(e.target.value));
                if (fieldErrors.contact) clearFieldError("contact");
              }}
              onBlur={() => {
                const check = validateIranMobilePhone(contact);
                if (check.valid) setContact(formatIranMobileDisplay(check.normalized));
                handleFieldBlur("contact");
              }}
              aria-invalid={Boolean(fieldErrors.contact)}
              className={`w-full bg-slate-950 border rounded-xl pr-8 pl-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none text-left font-sans font-semibold tracking-wide ${
                fieldErrors.contact
                  ? "border-red-500 bg-red-950/15"
                  : mobileLiveCheck?.valid
                  ? "border-emerald-500/70"
                  : "border-slate-800 focus:border-amber-500"
              }`}
            />
            {mobileLiveCheck?.valid && !fieldErrors.contact && (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 absolute left-3 top-2.5" />
            )}
          </div>
          {fieldErrors.contact ? (
            <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>{fieldErrors.contact}</span>
            </p>
          ) : (
            <p className="text-[10px] text-slate-500 px-0.5">
              الگو: ۱۱ رقم واقعی اپراتورهای ایران (مثال: 09XX XXX XXXX)
            </p>
          )}
        </div>

        {/* Role-Specific Fields for Corporate Developer / Mass Builder */}
        {mode === "signup" && selectedRole === "developer" && (
          <div className="p-3 rounded-xl bg-teal-500/5 border border-teal-500/25 space-y-2">
            <div className="text-[11px] font-black text-teal-300 flex items-center gap-1.5">
              <HardHat className="w-3.5 h-3.5" />
              مشخصات حقوقی شرکت سازنده / انبوه‌ساز
            </div>
            <div className="space-y-1" data-field-error={fieldErrors.developerCompanyName ? "true" : undefined}>
              <input
                type="text"
                placeholder="نام شرکت، هلدینگ یا گروه ساختمانی *"
                value={developerCompanyName}
                onChange={(e) => {
                  setDeveloperCompanyName(e.target.value);
                  if (fieldErrors.developerCompanyName) clearFieldError("developerCompanyName");
                }}
                onBlur={() => handleFieldBlur("developerCompanyName")}
                className={`w-full bg-slate-950 border rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none font-semibold ${
                  fieldErrors.developerCompanyName
                    ? "border-red-500 bg-red-950/15"
                    : "border-slate-800 focus:border-teal-500"
                }`}
              />
              {fieldErrors.developerCompanyName && (
                <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{fieldErrors.developerCompanyName}</span>
                </p>
              )}
            </div>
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
            <MultiOfficePhoneInput
              accent="teal"
              compact
              label="تلفن ثابت دفتر (امکان ثبت چند شماره)"
              value={developerOfficePhone}
              onChange={(val) => {
                setDeveloperOfficePhone(val);
                if (fieldErrors.developerOfficePhone) clearFieldError("developerOfficePhone");
              }}
              onBlur={() => handleFieldBlur("developerOfficePhone")}
              error={fieldErrors.developerOfficePhone}
              hasFieldErrorAttr
            />
          </div>
        )}

        {/* Role-Specific Fields for Agency (Legal Info + Compact Exact Map Picker) */}
        {mode === "signup" && selectedRole === "agency" && (() => {
          const agencyTypeLabel = getAgencyTypeLabel(agencyType);
          const handleSelectAgencyType = (next: AgencyBusinessType) => {
            setAgencyType(next);
            clearFieldError("agencyType");
            if (!agencyOfficeTypeTouched) {
              setAgencyOfficeType(next === "department" ? "office_department" : "street_shop");
              if (next === "agency") clearFieldError("agencyBuildingUnit");
            }
          };
          return (
          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/25 space-y-2">
              <div className="text-[11px] font-black text-purple-300 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                مشخصات حقوقی {agencyTypeLabel} و صاحب امتیاز (نام بالا متعلق به صاحب امتیاز است)
              </div>
              <div className="space-y-1.5" data-field-error={fieldErrors.agencyType ? "true" : undefined}>
                <label className="block text-[11px] font-bold text-slate-300">
                  نوع مجموعه املاک را انتخاب کنید <span className="text-red-400">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectAgencyType("agency")}
                    className={`p-2 rounded-xl border text-right transition-all flex items-start gap-2 cursor-pointer ${
                      agencyType === "agency"
                        ? "bg-purple-500/20 border-purple-400 text-white ring-1 ring-purple-400/40"
                        : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        agencyType === "agency"
                          ? "bg-purple-500 text-white"
                          : "bg-slate-900 text-slate-400"
                      }`}
                    >
                      <Store className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-[11px] font-black ${agencyType === "agency" ? "text-purple-200" : "text-slate-300"}`}>
                        آژانس املاک
                      </div>
                      <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                        دفتر و بنگاه معاملات ملکی مستقل
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectAgencyType("department")}
                    className={`p-2 rounded-xl border text-right transition-all flex items-start gap-2 cursor-pointer ${
                      agencyType === "department"
                        ? "bg-purple-500/20 border-purple-400 text-white ring-1 ring-purple-400/40"
                        : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                        agencyType === "department"
                          ? "bg-purple-500 text-white"
                          : "bg-slate-900 text-slate-400"
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-[11px] font-black ${agencyType === "department" ? "text-purple-200" : "text-slate-300"}`}>
                        دپارتمان املاک
                      </div>
                      <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                        مجموعه سازمانی با تیم مشاوران و سرپرستان
                      </div>
                    </div>
                  </button>
                </div>
                {fieldErrors.agencyType && (
                  <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{fieldErrors.agencyType}</span>
                  </p>
                )}
              </div>
              <div className="space-y-1" data-field-error={fieldErrors.agencyLegalName ? "true" : undefined}>
                <input
                  type="text"
                  placeholder={
                    agencyType === "department"
                      ? "نام رسمی دپارتمان املاک (مثلاً: دپارتمان بزرگ نیاوران) *"
                      : "نام رسمی آژانس املاک (مثلاً: آژانس املاک نیاوران) *"
                  }
                  value={agencyLegalName}
                  onChange={(e) => {
                    setAgencyLegalName(e.target.value);
                    if (fieldErrors.agencyLegalName) clearFieldError("agencyLegalName");
                  }}
                  onBlur={() => handleFieldBlur("agencyLegalName")}
                  className={`w-full bg-slate-950 border rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none font-semibold ${
                    fieldErrors.agencyLegalName
                      ? "border-red-500 bg-red-950/15"
                      : "border-slate-800 focus:border-purple-500"
                  }`}
                />
                {fieldErrors.agencyLegalName && (
                  <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{fieldErrors.agencyLegalName}</span>
                  </p>
                )}
              </div>
              <div className="space-y-1" data-field-error={fieldErrors.agencyOwnerNationalCode ? "true" : undefined}>
                <input
                  type="text"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder={`کد ملی ۱۰ رقمی صاحب ${agencyTypeLabel} *`}
                  value={agencyOwnerNationalCode}
                  onChange={(e) => {
                    setAgencyOwnerNationalCode(toLatinDigits(e.target.value).replace(/\D/g, "").slice(0, 10));
                    if (fieldErrors.agencyOwnerNationalCode) clearFieldError("agencyOwnerNationalCode");
                  }}
                  onBlur={() => handleFieldBlur("agencyOwnerNationalCode")}
                  className={`w-full bg-slate-950 border rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 placeholder:text-right focus:outline-none text-left font-sans ${
                    fieldErrors.agencyOwnerNationalCode
                      ? "border-red-500 bg-red-950/15"
                      : "border-slate-800 focus:border-purple-500"
                  }`}
                />
                {fieldErrors.agencyOwnerNationalCode && (
                  <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{fieldErrors.agencyOwnerNationalCode}</span>
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  dir="ltr"
                  placeholder="شماره ثبت / شناسه صنفی"
                  value={agencyRegistrationNumber}
                  onChange={(e) => setAgencyRegistrationNumber(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 placeholder:text-right focus:outline-none focus:border-purple-500 text-left font-sans"
                />
                <input
                  type="text"
                  dir="ltr"
                  placeholder="شماره پروانه کسب (اختیاری)"
                  value={agencyLicenseNumber}
                  onChange={(e) => setAgencyLicenseNumber(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-600 placeholder:text-right focus:outline-none focus:border-purple-500 text-left font-sans"
                />
              </div>
              <MultiOfficePhoneInput
                accent="purple"
                compact
                label={`تلفن ثابت ${agencyTypeLabel} (امکان ثبت چند شماره)`}
                value={agencyOfficePhone}
                onChange={(val) => {
                  setAgencyOfficePhone(val);
                  if (fieldErrors.agencyOfficePhone) clearFieldError("agencyOfficePhone");
                }}
                onBlur={() => handleFieldBlur("agencyOfficePhone")}
                error={fieldErrors.agencyOfficePhone}
                hasFieldErrorAttr
              />
            </div>

            <AgencyLocationPicker
              province={province}
              city={city}
              officeType={agencyOfficeType}
              onOfficeTypeChange={(next) => {
                setAgencyOfficeTypeTouched(true);
                setAgencyOfficeType(next);
                clearFieldError("agencyOfficeType");
                if (next === "street_shop") clearFieldError("agencyBuildingUnit");
              }}
              coords={agencyCoords}
              onCoordsChange={(nextCoords) => {
                setAgencyCoords(nextCoords);
                clearFieldError("agencyLocation");
              }}
              address={agencyAddress}
              onAddressChange={(val) => {
                setAgencyAddress(val);
                if (fieldErrors.agencyAddress) clearFieldError("agencyAddress");
              }}
              buildingUnit={agencyBuildingUnit}
              onBuildingUnitChange={(val) => {
                setAgencyBuildingUnit(val);
                if (fieldErrors.agencyBuildingUnit) clearFieldError("agencyBuildingUnit");
              }}
              fieldErrors={fieldErrors}
              onFieldBlur={handleFieldBlur}
              compact={true}
            />
          </div>
          );
        })()}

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
                onClick={() => {
                  setAgentAffiliationType("independent");
                  clearFieldError("selectedAgencyId");
                }}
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
              <div className="space-y-1" data-field-error={fieldErrors.selectedAgencyId ? "true" : undefined}>
                <select
                  value={selectedAgencyId}
                  onChange={(e) => {
                    setSelectedAgencyId(e.target.value);
                    if (fieldErrors.selectedAgencyId) clearFieldError("selectedAgencyId");
                  }}
                  onBlur={() => handleFieldBlur("selectedAgencyId")}
                  className={`w-full bg-slate-950 border rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none font-bold ${
                    fieldErrors.selectedAgencyId
                      ? "border-red-500 bg-red-950/15"
                      : "border-slate-700 focus:border-violet-500"
                  }`}
                >
                  <option value="">-- انتخاب آژانس املاک --</option>
                  {publicAgencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.legalEntityName || ag.name} ({ag.city})
                    </option>
                  ))}
                </select>
                {fieldErrors.selectedAgencyId && (
                  <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{fieldErrors.selectedAgencyId}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Password */}
        <div className="space-y-1" data-field-error={fieldErrors.password ? "true" : undefined}>
          <div className="flex items-center justify-between gap-2">
            <label className="block text-[11px] font-bold text-slate-300">کلمه عبور</label>
            {mode === "signin" && (
              <button
                type="button"
                onClick={() => {
                  setSignInMethod("reset");
                  setErrorMsg(null);
                  setFieldErrors({});
                }}
                className="text-[10px] text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
              >
                رمز عبور ندارید یا فراموش کرده‌اید؟
              </button>
            )}
          </div>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
            <input
              type={showPassword ? "text" : "password"}
              dir="ltr"
              placeholder="حداقل ۶ کاراکتر"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) clearFieldError("password");
              }}
              onBlur={() => handleFieldBlur("password")}
              aria-invalid={Boolean(fieldErrors.password)}
              className={`w-full bg-slate-950 border rounded-xl pr-8 pl-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none text-left font-sans font-semibold ${
                fieldErrors.password
                  ? "border-red-500 bg-red-950/15"
                  : "border-slate-800 focus:border-amber-500"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute left-2.5 top-2.5 text-slate-500 hover:text-slate-300"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
              <AlertCircle className="w-3 h-3 shrink-0" />
              <span>{fieldErrors.password}</span>
            </p>
          )}
        </div>

        {/* Confirm Password (Signup only) */}
        {mode === "signup" && (
          <div className="space-y-1" data-field-error={fieldErrors.confirmPassword ? "true" : undefined}>
            <label className="block text-[11px] font-bold text-slate-300">
              تکرار کلمه عبور
            </label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type={showConfirmPassword ? "text" : "password"}
                dir="ltr"
                placeholder="تکرار کلمه عبور"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) clearFieldError("confirmPassword");
                }}
                onBlur={() => handleFieldBlur("confirmPassword")}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                className={`w-full bg-slate-950 border rounded-xl pr-8 pl-8 py-2 text-xs text-white placeholder-slate-600 focus:outline-none text-left font-sans font-semibold ${
                  fieldErrors.confirmPassword
                    ? "border-red-500 bg-red-950/15"
                    : confirmPassword && confirmPassword === password && password.length >= 6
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
            {fieldErrors.confirmPassword && (
              <p className="text-[10px] text-red-400 font-semibold flex items-center gap-1 px-0.5">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{fieldErrors.confirmPassword}</span>
              </p>
            )}
          </div>
        )}

        {/* Captcha */}
        <div className="pt-0.5" data-field-error={fieldErrors.captcha ? "true" : undefined}>
          <SmartCaptcha
            onVerify={handleCaptchaVerify}
            hasError={captchaError}
            refreshTrigger={captchaRefreshKey}
            errorMessage={fieldErrors.captcha}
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
      )}
    </div>
  );
}
