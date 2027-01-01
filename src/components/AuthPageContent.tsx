"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/context/UserContext";
import { useModules } from "@/context/ModulesContext";
import SmartCaptcha, { type CaptchaPayload } from "./SmartCaptcha";
import WebOtpLoginPanel from "./WebOtpLoginPanel";
import ProvinceCitySelect from "./ProvinceCitySelect";
import AgencyLocationPicker from "./AgencyLocationPicker";
import LogoCropModal, { type LogoCropResult } from "./LogoCropModal";
import MultiOfficePhoneInput from "./MultiOfficePhoneInput";
import { UserRole } from "@/data/users";
import { isValidIranProvinceCity } from "@/data/iranLocations";
import {
  formatIranMobileDisplay,
  getAgencyTypeLabel,
  toLatinDigits,
  validateAgencyBusinessType,
  validateIranLandlinePhones,
  validateIranLegalNationalId,
  validateIranMobilePhone,
  validateIranNationalCode,
  validatePersonName,
  validateSignupFormClient,
  type AgencyBusinessType,
  type AgencyOfficeType
} from "@/lib/authValidation";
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
  Store,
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
    label: "آژانس / دپارتمان املاک",
    shortDesc: "ثبت آژانس املاک یا دپارتمان سازمانی، مدیریت مشاوران و نظارت قرارداد",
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
  const { isModuleEnabled } = useModules();
  const classicAuthEnabled = isModuleEnabled("classicAuth");
  const [mode, setMode] = useState<"signup" | "signin">(
    classicAuthEnabled ? defaultMode : "signin"
  );
  const [signInMethod, setSignInMethod] = useState<"otp" | "password" | "reset">("otp");
  const effectiveMode: "signup" | "signin" = classicAuthEnabled ? mode : "signin";
  const effectiveSignInMethod: "otp" | "password" | "reset" = classicAuthEnabled
    ? signInMethod
    : "otp";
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
  const [developerLogoFile, setDeveloperLogoFile] = useState<File | null>(null);
  const [developerLogoPreview, setDeveloperLogoPreview] = useState<string | null>(null);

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
  const [agencyLogoFile, setAgencyLogoFile] = useState<File | null>(null);
  const [agencyLogoPreview, setAgencyLogoPreview] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<{ file: File; kind: "agency" | "developer" } | null>(null);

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

  const pickPendingLogo = (
    file: File | undefined,
    kind: "agency" | "developer"
  ) => {
    const fieldKey = kind === "agency" ? "agencyLogo" : "developerLogo";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) && !file.type.startsWith("image/")) {
      setSingleFieldError(fieldKey, "فقط فایل تصویری معتبر (PNG، JPG، WEBP یا GIF) مجاز است.");
      return;
    }
    clearFieldError(fieldKey);
    // Open interactive square cropper + smart adaptive compression (no pre-upload size warning)
    setCropTarget({ file, kind });
  };

  const handleSignupLogoCropped = ({ file }: LogoCropResult) => {
    if (!cropTarget) return;
    const { kind } = cropTarget;
    const previewUrl = URL.createObjectURL(file);
    if (kind === "agency") {
      if (agencyLogoPreview) URL.revokeObjectURL(agencyLogoPreview);
      setAgencyLogoFile(file);
      setAgencyLogoPreview(previewUrl);
      clearFieldError("agencyLogo");
    } else {
      if (developerLogoPreview) URL.revokeObjectURL(developerLogoPreview);
      setDeveloperLogoFile(file);
      setDeveloperLogoPreview(previewUrl);
      clearFieldError("developerLogo");
    }
    setCropTarget(null);
  };

  const clearPendingLogo = (kind: "agency" | "developer") => {
    if (kind === "agency") {
      if (agencyLogoPreview) URL.revokeObjectURL(agencyLogoPreview);
      setAgencyLogoFile(null);
      setAgencyLogoPreview(null);
      clearFieldError("agencyLogo");
    } else {
      if (developerLogoPreview) URL.revokeObjectURL(developerLogoPreview);
      setDeveloperLogoFile(null);
      setDeveloperLogoPreview(null);
      clearFieldError("developerLogo");
    }
  };

  const scrollToFirstError = useCallback(() => {
    if (typeof document === "undefined") return;
    requestAnimationFrame(() => {
      const el = document.querySelector('[data-field-error="true"]');
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }, []);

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
              ? "لطفاً ابتدا استان و شهر (یا شهرستان) خود را انتخاب نمایید."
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
              ? "نام شرکت، هلدینگ یا گروه ساختمانی باید حداقل ۲ حرف باشد."
              : null
          );
          break;
        case "developerNationalId": {
          const check = validateIranLegalNationalId(developerNationalId, false);
          setSingleFieldError("developerNationalId", check.valid ? null : check.error || null);
          break;
        }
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
      developerNationalId,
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

  const switchMode = (newMode: "signup" | "signin") => {
    setMode(newMode);
    setTwoFactorToken(null);
    setTwoFactorCode("");
    setFieldErrors({});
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

  const handleCaptchaVerifyWithClear = useCallback(
    (valid: boolean, payload?: CaptchaPayload) => {
      handleCaptchaVerify(valid, payload);
      if (valid) clearFieldError("captcha");
    },
    [handleCaptchaVerify, clearFieldError]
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
        developerNationalId,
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
        const count = Object.keys(errors).length;
        setErrorMsg(
          `لطفاً ${count.toLocaleString("fa-IR")} مورد مشخص‌شده در فرم را بررسی و اصلاح فرمایید.`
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
        extraFields.developerGrade = developerGrade;
        extraFields.developerRegistrationNumber = developerRegistrationNumber.trim();
        extraFields.developerNationalId = toLatinDigits(developerNationalId).trim();
        extraFields.developerConstructionLicense = developerConstructionLicense.trim();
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
        extraFields,
        captchaToken: captchaPayload!.token,
        captchaAnswer: captchaPayload!.answer
      });

      if (!res.success) {
        const serverErrors = res.fieldErrors || {};
        if (Object.keys(serverErrors).length > 0) {
          setFieldErrors(serverErrors);
        }
        setErrorMsg(res.error || "ثبت‌نام ناموفق بود. لطفاً خطاهای مشخص‌شده را بررسی فرمایید.");
        setCaptchaError(true);
        setCaptchaRefreshKey((k) => k + 1);
        setLoading(false);
        scrollToFirstError();
        return;
      }

      // Upload optional brand logo after session cookie is issued (keeps /api/upload strictly authenticated)
      const pendingLogo =
        selectedRole === "agency"
          ? agencyLogoFile
          : selectedRole === "developer"
          ? developerLogoFile
          : null;
      if (pendingLogo) {
        try {
          const fd = new FormData();
          fd.append("file", pendingLogo);
          const upRes = await fetch("/api/upload", { method: "POST", body: fd });
          const upJson = await upRes.json().catch(() => ({}));
          if (upRes.ok && upJson?.url) {
            const endpoint =
              selectedRole === "agency" ? "/api/profile/agency" : "/api/profile/developer";
            await fetch(endpoint, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(
                selectedRole === "agency"
                  ? { logo: upJson.url }
                  : { companyName: developerCompanyName.trim(), logo: upJson.url }
              )
            });
          }
        } catch {
          // Account creation already succeeded; logo can be re-uploaded inside dashboard settings
        }
      }

      setSuccessMsg(`حساب کاربری «${activeRoleData.label}» با موفقیت ایجاد شد! در حال انتقال...`);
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
        captchaToken: captchaPayload!.token,
        captchaAnswer: captchaPayload!.answer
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
                  : signInMethod === "otp"
                  ? "کاربران اپلیکیشن موبایل و وب می‌توانند سریع و بدون رمز عبور وارد شوند."
                  : signInMethod === "reset"
                  ? "تعیین یا بازیابی رمز عبور از طریق کد پیامکی ۵ رقمی."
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
          ) : effectiveMode === "signin" && (effectiveSignInMethod === "otp" || effectiveSignInMethod === "reset") ? (
            /* SIGNIN OTP / RESET FLOW — outside outer <form> to avoid nested <form> hydration error */
            <div className="space-y-4 py-1">
              {!classicAuthEnabled && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs text-center">
                  ورود و ثبت‌نام با رمز عبور موقتاً غیرفعال است؛ لطفاً با کد پیامکی (OTP) وارد شوید.
                </div>
              )}
              {classicAuthEnabled && effectiveSignInMethod !== "reset" && (
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-950/90 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSignInMethod("otp");
                      setErrorMsg(null);
                      setFieldErrors({});
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                      effectiveSignInMethod === "otp"
                        ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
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
                    className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer text-slate-400 hover:text-white`}
                  >
                    ورود با رمز عبور
                  </button>
                </div>
              )}

              <WebOtpLoginPanel
                initialFlow={effectiveSignInMethod === "reset" ? "reset_password" : "login"}
                defaultProvince={province}
                defaultCity={city}
                onAuthenticated={(role) => {
                  const safeNext = sanitizeNextUrl(nextUrl, "/");
                  router.replace(role === "admin" ? "/profile" : safeNext);
                }}
                onRequireTwoFactor={(tok) => {
                  setTwoFactorToken(tok);
                  setErrorMsg(null);
                }}
                onSwitchToFullSignup={(prefilledPhone) => {
                  setContact(formatIranMobileDisplay(prefilledPhone));
                  setMode("signup");
                  setErrorMsg(null);
                }}
                onBackToPassword={() => setSignInMethod("password")}
              />
            </div>
          ) : (
          <form onSubmit={handleSubmit} noValidate>
            {mode === "signup" ? (
              /* SIGNUP: STEP 1 LOCATION FIRST + 2-COLUMN BALANCED WIDESCREEN GRID */
              <div className="space-y-5">
                {/* STEP 1: Mandatory Province & City Selection FIRST */}
                <div
                  data-field-error={fieldErrors.location ? "true" : undefined}
                  className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                    fieldErrors.location
                      ? "bg-red-950/15 border-red-500/60"
                      : "bg-amber-500/5 border-amber-500/30"
                  }`}
                >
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
                      if (p && c) clearFieldError("location");
                    }}
                    required={true}
                  />
                  {fieldErrors.location && (
                    <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.location}</span>
                    </p>
                  )}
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

                  {/* Name Fields (2 Columns with independent inline errors) */}
                  <div>
                    <label className="block text-xs sm:text-sm font-black text-slate-200 mb-1.5">
                      ۳. مشخصات فردی:
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1" data-field-error={fieldErrors.firstName ? "true" : undefined}>
                        <div className="relative">
                          <User className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                          <input
                            type="text"
                            placeholder="نام"
                            value={firstName}
                            onChange={(e) => {
                              setFirstName(e.target.value);
                              if (fieldErrors.firstName) clearFieldError("firstName");
                            }}
                            onBlur={() => handleFieldBlur("firstName")}
                            aria-invalid={Boolean(fieldErrors.firstName)}
                            className={`w-full bg-slate-950/70 border rounded-2xl pr-9 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none font-semibold transition-colors ${
                              fieldErrors.firstName
                                ? "border-red-500 bg-red-950/15 focus:border-red-400"
                                : "border-slate-800 focus:border-amber-500"
                            }`}
                          />
                        </div>
                        {fieldErrors.firstName && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{fieldErrors.firstName}</span>
                          </p>
                        )}
                      </div>
                      <div className="space-y-1" data-field-error={fieldErrors.lastName ? "true" : undefined}>
                        <div className="relative">
                          <User className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                          <input
                            type="text"
                            placeholder="نام خانوادگی"
                            value={lastName}
                            onChange={(e) => {
                              setLastName(e.target.value);
                              if (fieldErrors.lastName) clearFieldError("lastName");
                            }}
                            onBlur={() => handleFieldBlur("lastName")}
                            aria-invalid={Boolean(fieldErrors.lastName)}
                            className={`w-full bg-slate-950/70 border rounded-2xl pr-9 pl-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none font-semibold transition-colors ${
                              fieldErrors.lastName
                                ? "border-red-500 bg-red-950/15 focus:border-red-400"
                                : "border-slate-800 focus:border-amber-500"
                            }`}
                          />
                        </div>
                        {fieldErrors.lastName && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{fieldErrors.lastName}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Contact Field (Strict Iranian Mobile Pattern + Operator Detection) */}
                  <div className="space-y-1" data-field-error={fieldErrors.contact ? "true" : undefined}>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs sm:text-sm font-black text-slate-200">
                        ۴. شماره تلفن همراه (فقط موبایل واقعی ایران):
                      </label>
                      {mobileLiveCheck?.valid && mobileLiveCheck.operator && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{mobileLiveCheck.operator}</span>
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
                        value={contact}
                        onChange={(e) => {
                          const raw = toLatinDigits(e.target.value);
                          setContact(raw);
                          if (fieldErrors.contact) clearFieldError("contact");
                        }}
                        onBlur={() => {
                          const normalized = validateIranMobilePhone(contact);
                          if (normalized.valid) {
                            setContact(formatIranMobileDisplay(normalized.normalized));
                          }
                          handleFieldBlur("contact");
                        }}
                        aria-invalid={Boolean(fieldErrors.contact)}
                        className={`w-full bg-slate-950/70 border rounded-2xl pr-9 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold tracking-wide transition-colors ${
                          fieldErrors.contact
                            ? "border-red-500 bg-red-950/15 focus:border-red-400"
                            : mobileLiveCheck?.valid
                            ? "border-emerald-500/70 focus:border-emerald-400"
                            : "border-slate-800 focus:border-amber-500"
                        }`}
                      />
                      {mobileLiveCheck?.valid && !fieldErrors.contact && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute left-3 top-3" />
                      )}
                    </div>
                    {fieldErrors.contact ? (
                      <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fieldErrors.contact}</span>
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-400 px-1">
                        الگو: ۱۱ رقم با پیش‌شماره اپراتور معتبر ایران (مثال: 0912 345 6789)
                      </p>
                    )}
                  </div>

                  {/* Role-Specific Fields for Developer (سازنده و انبوه‌ساز شرکتی) */}
                  {selectedRole === "developer" && (
                    <div className="p-3.5 rounded-2xl bg-teal-500/5 border border-teal-500/25 space-y-2.5">
                      <div className="text-xs font-black text-teal-300 flex items-center gap-1.5">
                        <HardHat className="w-4 h-4 shrink-0" />
                        مشخصات حقوقی شرکت سازنده / گروه انبوه‌سازی (نام بالا متعلق به مدیرعامل یا نماینده رسمی است)
                      </div>
                      <div className="space-y-1" data-field-error={fieldErrors.developerCompanyName ? "true" : undefined}>
                        <input
                          type="text"
                          placeholder="نام شرکت یا گروه ساختمانی (مثلاً: آریا سازه) *"
                          value={developerCompanyName}
                          onChange={(e) => {
                            setDeveloperCompanyName(e.target.value);
                            if (fieldErrors.developerCompanyName) clearFieldError("developerCompanyName");
                          }}
                          onBlur={() => handleFieldBlur("developerCompanyName")}
                          aria-invalid={Boolean(fieldErrors.developerCompanyName)}
                          className={`w-full bg-slate-950/70 border rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none font-semibold ${
                            fieldErrors.developerCompanyName
                              ? "border-red-500 bg-red-950/15"
                              : "border-slate-800 focus:border-teal-500"
                          }`}
                        />
                        {fieldErrors.developerCompanyName && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{fieldErrors.developerCompanyName}</span>
                          </p>
                        )}
                      </div>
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
                        <div className="space-y-1" data-field-error={fieldErrors.developerNationalId ? "true" : undefined}>
                          <input
                            type="text"
                            dir="ltr"
                            inputMode="numeric"
                            maxLength={11}
                            placeholder="شناسه ملی ۱۱ رقمی شرکت"
                            value={developerNationalId}
                            onChange={(e) => {
                              setDeveloperNationalId(toLatinDigits(e.target.value));
                              if (fieldErrors.developerNationalId) clearFieldError("developerNationalId");
                            }}
                            onBlur={() => handleFieldBlur("developerNationalId")}
                            aria-invalid={Boolean(fieldErrors.developerNationalId)}
                            className={`w-full bg-slate-950/70 border rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none text-left font-sans ${
                              fieldErrors.developerNationalId
                                ? "border-red-500 bg-red-950/15"
                                : "border-slate-800 focus:border-teal-500"
                            }`}
                          />
                          {fieldErrors.developerNationalId && (
                            <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>{fieldErrors.developerNationalId}</span>
                            </p>
                          )}
                        </div>
                      </div>
                      <div>
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شماره پروانه انبوه‌سازی"
                          value={developerConstructionLicense}
                          onChange={(e) => setDeveloperConstructionLicense(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-teal-500 text-left font-sans"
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
                      {/* Optional Developer Brand Logo Picker (uploaded right after signup auth) */}
                      <div className="pt-1 flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-950 border border-teal-500/35 overflow-hidden flex items-center justify-center shrink-0">
                          {developerLogoPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={developerLogoPreview} alt="پیش‌نمایش لوگو شرکت" className="w-full h-full object-cover" />
                          ) : (
                            <HardHat className="w-5 h-5 text-teal-400/70" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <label className="px-2.5 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 border border-teal-400/35 text-teal-200 text-[11px] font-bold cursor-pointer">
                              {developerLogoPreview ? "تغییر لوگوی شرکت" : "انتخاب لوگوی شرکت (اختیاری)"}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                className="hidden"
                                onChange={(e) => pickPendingLogo(e.target.files?.[0], "developer")}
                              />
                            </label>
                            {developerLogoPreview && (
                              <button
                                type="button"
                                onClick={() => clearPendingLogo("developer")}
                                className="text-[10px] text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                            )}
                          </div>
                          {fieldErrors.developerLogo ? (
                            <p className="text-[10px] text-red-400 font-semibold">{fieldErrors.developerLogo}</p>
                          ) : (
                            <p className="text-[10px] text-slate-400">با امکان برش دقیق مربعی و بهینه‌سازی خودکار</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Role-Specific Fields for Agency (Basic Legal Info; Map Picker spans full width below!) */}
                  {selectedRole === "agency" && (() => {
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
                    <div className="p-3.5 rounded-2xl bg-purple-500/5 border border-purple-500/25 space-y-2.5">
                      <div className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 shrink-0" />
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
                            className={`p-2.5 rounded-xl border text-right transition-all flex items-start gap-2.5 cursor-pointer ${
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
                              <div className={`text-xs font-black ${agencyType === "agency" ? "text-purple-200" : "text-slate-300"}`}>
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
                            className={`p-2.5 rounded-xl border text-right transition-all flex items-start gap-2.5 cursor-pointer ${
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
                              <div className={`text-xs font-black ${agencyType === "department" ? "text-purple-200" : "text-slate-300"}`}>
                                دپارتمان املاک
                              </div>
                              <div className="text-[10px] text-slate-400 leading-snug mt-0.5">
                                مجموعه سازمانی با تیم مشاوران و سرپرستان
                              </div>
                            </div>
                          </button>
                        </div>
                        {fieldErrors.agencyType && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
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
                          aria-invalid={Boolean(fieldErrors.agencyLegalName)}
                          className={`w-full bg-slate-950/70 border rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none font-semibold ${
                            fieldErrors.agencyLegalName
                              ? "border-red-500 bg-red-950/15"
                              : "border-slate-800 focus:border-purple-500"
                          }`}
                        />
                        {fieldErrors.agencyLegalName && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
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
                          aria-invalid={Boolean(fieldErrors.agencyOwnerNationalCode)}
                          className={`w-full bg-slate-950/70 border rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none text-left font-sans ${
                            fieldErrors.agencyOwnerNationalCode
                              ? "border-red-500 bg-red-950/15"
                              : "border-slate-800 focus:border-purple-500"
                          }`}
                        />
                        {fieldErrors.agencyOwnerNationalCode && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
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
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-purple-500 text-left font-sans"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="شماره پروانه کسب"
                          value={agencyLicenseNumber}
                          onChange={(e) => setAgencyLicenseNumber(e.target.value)}
                          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 placeholder:text-right focus:outline-none focus:border-purple-500 text-left font-sans"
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
                      {/* Optional Agency Brand Logo Picker (uploaded right after signup auth) */}
                      <div className="pt-1 flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-slate-950 border border-purple-500/35 overflow-hidden flex items-center justify-center shrink-0">
                          {agencyLogoPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={agencyLogoPreview} alt="پیش‌نمایش لوگو املاک" className="w-full h-full object-cover" />
                          ) : (
                            <Building2 className="w-5 h-5 text-purple-400/70" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <label className="px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/35 text-purple-200 text-[11px] font-bold cursor-pointer">
                              {agencyLogoPreview ? `تغییر لوگوی ${agencyTypeLabel}` : `انتخاب لوگوی ${agencyTypeLabel} (اختیاری)`}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                className="hidden"
                                onChange={(e) => pickPendingLogo(e.target.files?.[0], "agency")}
                              />
                            </label>
                            {agencyLogoPreview && (
                              <button
                                type="button"
                                onClick={() => clearPendingLogo("agency")}
                                className="text-[10px] text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                              >
                                حذف
                              </button>
                            )}
                          </div>
                          {fieldErrors.agencyLogo ? (
                            <p className="text-[10px] text-red-400 font-semibold">{fieldErrors.agencyLogo}</p>
                          ) : (
                            <p className="text-[10px] text-slate-400">با امکان برش دقیق مربعی و بهینه‌سازی خودکار</p>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })()}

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
                        <div className="space-y-1.5" data-field-error={fieldErrors.selectedAgencyId ? "true" : undefined}>
                          <select
                            value={selectedAgencyId}
                            onChange={(e) => {
                              setSelectedAgencyId(e.target.value);
                              if (fieldErrors.selectedAgencyId) clearFieldError("selectedAgencyId");
                            }}
                            onBlur={() => handleFieldBlur("selectedAgencyId")}
                            aria-invalid={Boolean(fieldErrors.selectedAgencyId)}
                            className={`w-full bg-slate-950/80 border rounded-xl px-3 py-2 text-xs text-white focus:outline-none font-bold ${
                              fieldErrors.selectedAgencyId
                                ? "border-red-500 bg-red-950/15"
                                : "border-slate-700 focus:border-violet-500"
                            }`}
                          >
                            <option value="">-- انتخاب آژانس املاک ثبت‌شده --</option>
                            {publicAgencies.map((ag) => (
                              <option key={ag.id} value={ag.id}>
                                {ag.legalEntityName || ag.name} ({ag.city})
                              </option>
                            ))}
                          </select>
                          {fieldErrors.selectedAgencyId && (
                            <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>{fieldErrors.selectedAgencyId}</span>
                            </p>
                          )}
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
                      <div className="space-y-1" data-field-error={fieldErrors.password ? "true" : undefined}>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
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
                            className={`w-full bg-slate-950/70 border rounded-2xl pr-9 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold transition-colors ${
                              fieldErrors.password
                                ? "border-red-500 bg-red-950/15"
                                : "border-slate-800 focus:border-amber-500"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        {fieldErrors.password && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{fieldErrors.password}</span>
                          </p>
                        )}
                      </div>

                      <div className="space-y-1" data-field-error={fieldErrors.confirmPassword ? "true" : undefined}>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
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
                            className={`w-full bg-slate-950/70 border rounded-2xl pr-9 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold transition-colors ${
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
                            className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        {fieldErrors.confirmPassword && (
                          <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span>{fieldErrors.confirmPassword}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Smart Captcha */}
                  <div className="space-y-1" data-field-error={fieldErrors.captcha ? "true" : undefined}>
                    <label className="block text-xs sm:text-sm font-black text-slate-200">
                      ۶. اعتبارسنجی ضد ربات:
                    </label>
                    <SmartCaptcha
                      onVerify={handleCaptchaVerifyWithClear}
                      hasError={captchaError}
                      hideLabel={true}
                      refreshTrigger={captchaRefreshKey}
                      errorMessage={fieldErrors.captcha}
                    />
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

              {/* Full-width Exact Map Location Picker for Real Estate Agencies (shop or office department) */}
              {selectedRole === "agency" && (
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
                />
              )}
              </div>
            ) : (
              /* SIGNIN: PASSWORD TAB */
              <div className="space-y-4 py-1">
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-950/90 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSignInMethod("otp");
                      setErrorMsg(null);
                      setFieldErrors({});
                    }}
                    className="py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer text-slate-400 hover:text-white"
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
                    className="py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
                  >
                    ورود با رمز عبور
                  </button>
                </div>

                <div className="space-y-4">
                <div className="space-y-1" data-field-error={fieldErrors.contact ? "true" : undefined}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs sm:text-sm font-black text-slate-200">
                      شماره تلفن همراه:
                    </label>
                    {mobileLiveCheck?.valid && mobileLiveCheck.operator && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{mobileLiveCheck.operator}</span>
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
                      value={contact}
                      onChange={(e) => {
                        setContact(toLatinDigits(e.target.value));
                        if (fieldErrors.contact) clearFieldError("contact");
                      }}
                      onBlur={() => {
                        const check = validateIranMobilePhone(contact);
                        if (check.valid) {
                          setContact(formatIranMobileDisplay(check.normalized));
                        }
                        handleFieldBlur("contact");
                      }}
                      aria-invalid={Boolean(fieldErrors.contact)}
                      className={`w-full bg-slate-950/70 border rounded-2xl pr-10 pl-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold tracking-wide transition-colors ${
                        fieldErrors.contact
                          ? "border-red-500 bg-red-950/15 focus:border-red-400"
                          : mobileLiveCheck?.valid
                          ? "border-emerald-500/70 focus:border-emerald-400"
                          : "border-slate-800 focus:border-amber-500"
                      }`}
                    />
                    {mobileLiveCheck?.valid && !fieldErrors.contact && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute left-3 top-3" />
                    )}
                  </div>
                  {fieldErrors.contact ? (
                    <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.contact}</span>
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-400 px-1">
                      فقط شماره موبایل واقعی ایران با پیش‌شماره اپراتور معتبر پذیرفته می‌شود (بدون ایمیل).
                    </p>
                  )}
                </div>

                <div className="space-y-1" data-field-error={fieldErrors.password ? "true" : undefined}>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs sm:text-sm font-black text-slate-200">کلمه عبور:</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSignInMethod("reset");
                        setErrorMsg(null);
                        setFieldErrors({});
                      }}
                      className="text-xs text-amber-400 hover:text-amber-300 cursor-pointer font-bold"
                    >
                      رمز عبور ندارید یا فراموش کرده‌اید؟
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute right-3 top-3" />
                    <input
                      type={showPassword ? "text" : "password"}
                      dir="ltr"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) clearFieldError("password");
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      className={`w-full bg-slate-950/70 border rounded-2xl pr-10 pl-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none text-left font-sans font-semibold ${
                        fieldErrors.password
                          ? "border-red-500 bg-red-950/15"
                          : "border-slate-800 focus:border-amber-500"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-3 text-slate-500 hover:text-slate-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-[11px] text-red-400 font-semibold flex items-center gap-1 px-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.password}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1" data-field-error={fieldErrors.captcha ? "true" : undefined}>
                  <label className="block text-xs sm:text-sm font-black text-slate-200">
                    کد امنیتی ضد ربات:
                  </label>
                  <SmartCaptcha
                    onVerify={handleCaptchaVerifyWithClear}
                    hasError={captchaError}
                    hideLabel={true}
                    refreshTrigger={captchaRefreshKey}
                    errorMessage={fieldErrors.captcha}
                  />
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

      <LogoCropModal
        file={cropTarget?.file ?? null}
        accent={cropTarget?.kind === "developer" ? "teal" : "purple"}
        title={
          cropTarget?.kind === "developer"
            ? "برش و بهینه‌سازی لوگوی شرکت سازنده"
            : "برش و بهینه‌سازی لوگوی دپارتمان املاک"
        }
        onCancel={() => setCropTarget(null)}
        onConfirm={handleSignupLogoCropped}
      />
    </div>
  );
}
