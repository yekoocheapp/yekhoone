"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Building,
  CheckCircle2,
  HardHat,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import PasswordSecurityCard from "@/components/profile/PasswordSecurityCard";

type SwitchableRole = "buyer" | "seller" | "developer" | "agent" | "agency";

function toSwitchableRole(role: string): SwitchableRole {
  if (
    role === "buyer" ||
    role === "seller" ||
    role === "developer" ||
    role === "agent" ||
    role === "agency"
  ) {
    return role;
  }
  return "seller";
}

const ROLE_LABELS: Record<SwitchableRole, string> = {
  buyer: "متقاضی و خریدار مسکن",
  seller: "مالک شخصی",
  developer: "سازنده و انبوه‌ساز شرکتی",
  agent: "مشاور رسمی املاک",
  agency: "دفتر و مدیریت آژانس",
};

const ROLE_OPTIONS: Array<{
  role: SwitchableRole;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: "buyer",
    title: "متقاضی و خریدار مسکن",
    desc: "جستجو، ذخیره علاقه‌مندی‌ها، تهاتر دارایی و شرکت در نشست آنلاین",
    icon: Sparkles,
  },
  {
    role: "seller",
    title: "مالک شخصی",
    desc: "ثبت مستقیم ملک شخصی برای فروش، اجاره، تهاتر یا مشارکت در ساخت",
    icon: KeyRound,
  },
  {
    role: "developer",
    title: "سازنده و انبوه‌ساز شرکتی",
    desc: "مدیریت پروژه‌های ساختمانی، پیش‌فروش واحدها، رزومه و هویت حقوقی شرکت",
    icon: HardHat,
  },
  {
    role: "agent",
    title: "مشاور رسمی املاک",
    desc: "فایلینگ تخصصی، همراهی مشتریان، اتاق نشست رسمی و تضمین کمیسیون",
    icon: Briefcase,
  },
  {
    role: "agency",
    title: "دفتر و مدیریت آژانس",
    desc: "پنل سازمانی دپارتمان، مدیریت مشاوران، فایلینگ و نظارت بر قراردادها",
    icon: Building,
  },
];

export default function AccountManagementSections() {
  const { currentRole, setCurrentRole, baseUser, logout } = useUser();
  const { confirm, alert: showAlert } = useDialog();

  const [selectedNewRole, setSelectedNewRole] = useState<SwitchableRole>(
    toSwitchableRole(currentRole)
  );
  const [upgradeNationalCode, setUpgradeNationalCode] = useState("");
  const [upgradeLicenseCode, setUpgradeLicenseCode] = useState("");
  const [upgradeAgencyName, setUpgradeAgencyName] = useState("");
  const [upgradeNotes, setUpgradeNotes] = useState("");
  const [roleSwitching, setRoleSwitching] = useState(false);
  const [roleSuccessMsg, setRoleSuccessMsg] = useState<string | null>(null);
  const [roleErrorMsg, setRoleErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeSwitchableRole = toSwitchableRole(currentRole);
  const requiresApproval =
    (selectedNewRole === "developer" ||
      selectedNewRole === "agent" ||
      selectedNewRole === "agency") &&
    selectedNewRole !== currentRole;

  const handleSwitchRole = async () => {
    if (selectedNewRole === currentRole) return;
    setRoleSwitching(true);
    setRoleErrorMsg(null);
    setRoleSuccessMsg(null);
    try {
      const res = await fetch("/api/profile/role", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: selectedNewRole,
          nationalCode: upgradeNationalCode,
          licenseCode: upgradeLicenseCode,
          agencyName: upgradeAgencyName,
          notes: upgradeNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRoleErrorMsg(data.error || "خطا در تغییر رسته کاربری.");
        return;
      }
      if (data.pendingApproval) {
        setRoleSuccessMsg(
          data.message ||
            "درخواست ارتقای رسته کاربری شما ثبت شد و پس از بررسی و تأیید مدیریت فعال خواهد شد."
        );
      } else {
        setCurrentRole(selectedNewRole);
        if (typeof window !== "undefined") {
          if (baseUser) {
            localStorage.setItem(
              "yekhoone_base_user",
              JSON.stringify({ ...baseUser, selectedCategory: selectedNewRole })
            );
          }
          localStorage.setItem("yekhoone_user_role", selectedNewRole);
        }
        setRoleSuccessMsg(
          `رسته کاربری شما با موفقیت به «${ROLE_LABELS[selectedNewRole]}» تغییر یافت.`
        );
      }
    } catch {
      setRoleErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setRoleSwitching(false);
    }
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: "خروج از حساب کاربری",
      message: "آیا مایل به خروج از حساب کاربری خود هستید؟",
      confirmLabel: "بله، خروج از حساب",
      cancelLabel: "انصراف",
      tone: "danger",
    });
    if (!ok) return;
    await logout();
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch("/api/auth/delete-account", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-Confirm-Delete": "true",
        },
        body: JSON.stringify({ confirmDelete: "DELETE_MY_ACCOUNT" }),
      });
      if (res.ok) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("yekhoone_base_user");
          localStorage.setItem("yekhoone_user_role", "guest");
          localStorage.removeItem("yekhoone_buyer_profile");
          localStorage.removeItem("yekhoone_seller_profile");
          localStorage.removeItem("yekhoone_agent_profile");
          localStorage.removeItem("yekhoone_agency_profile");
        }
        await showAlert({
          title: "حذف حساب کاربری",
          message: "حساب کاربری شما با موفقیت حذف گردید.",
          tone: "success",
        });
        window.location.href = "/";
      } else {
        const data = await res.json();
        await showAlert({
          title: "خطا در حذف حساب",
          message: data.error || "خطا در حذف حساب کاربری.",
          tone: "danger",
        });
      }
    } catch {
      await showAlert({
        title: "خطای ارتباط",
        message: "خطا در برقراری ارتباط با سرور.",
        tone: "danger",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Role Switcher */}
      <div className="p-5 sm:p-7 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-white text-sm">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>تغییر رسته کاربری</span>
          </div>
          <span className="text-[11px] text-slate-400">
            رسته فعال کنونی:{" "}
            <strong className="text-amber-400">
              {ROLE_LABELS[activeSwitchableRole]}
            </strong>
          </span>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          رسته کاربری شما نوع دسترسی‌ها، امکانات اختصاصی و میز کار فعال شما را در سامانه یه خونه مشخص می‌نماید.
        </p>

        {roleSuccessMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{roleSuccessMsg}</span>
          </div>
        )}

        {roleErrorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{roleErrorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {ROLE_OPTIONS.map((r) => {
            const isSelected = selectedNewRole === r.role;
            const Icon = r.icon;
            return (
              <div
                key={r.role}
                onClick={() => setSelectedNewRole(r.role)}
                className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 select-none ${
                  isSelected
                    ? "bg-amber-500/15 border-amber-500 text-white shadow-md shadow-amber-500/10 ring-1 ring-amber-500/60"
                    : "bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700"
                }`}
              >
                <div
                  className={`p-2 rounded-xl shrink-0 ${
                    isSelected
                      ? "bg-amber-500 text-slate-950 font-bold"
                      : "bg-slate-900 text-amber-400"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`font-bold text-xs ${
                        isSelected ? "text-amber-300" : "text-white"
                      }`}
                    >
                      {r.title}
                    </span>
                    {(r.role === "developer" ||
                      r.role === "agent" ||
                      r.role === "agency") &&
                      currentRole !== r.role && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 font-bold">
                          نیازمند تأیید مدیریت
                        </span>
                      )}
                  </div>
                  <span className="block text-[11px] text-slate-400 mt-1 leading-relaxed">
                    {r.desc}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {requiresApproval && (
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-violet-500/30 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-violet-300">
              <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0" />
              <span>مدارک احراز هویت برای درخواست ارتقا به نقش حرفه‌ای</span>
            </div>
            <div
              className={`grid grid-cols-1 ${
                selectedNewRole === "agent" ? "" : "sm:grid-cols-2"
              } gap-3`}
            >
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">
                  کد ملی ۱۰ رقمی <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={10}
                  value={upgradeNationalCode}
                  onChange={(e) => setUpgradeNationalCode(e.target.value)}
                  placeholder="0012345678"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              {selectedNewRole !== "agent" && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300">
                    {selectedNewRole === "developer"
                      ? "شماره پروانه انبوه‌سازی / صلاحیت ساخت"
                      : "شماره پروانه کسب / جواز املاک"}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={upgradeLicenseCode}
                    onChange={(e) => setUpgradeLicenseCode(e.target.value)}
                    placeholder="مثال: 1403-8842"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                  />
                </div>
              )}
            </div>
            {(selectedNewRole === "agency" ||
              selectedNewRole === "developer") && (
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">
                  {selectedNewRole === "developer"
                    ? "نام شرکت یا گروه ساختمانی"
                    : "نام دفتر یا دپارتمان املاک"}{" "}
                  <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={upgradeAgencyName}
                  onChange={(e) => setUpgradeAgencyName(e.target.value)}
                  placeholder={
                    selectedNewRole === "developer"
                      ? "مثال: گروه ساختمانی آریا سازه"
                      : "مثال: دپارتمان املاک پایتخت"
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-300">
                توضیحات تکمیلی (اختیاری)
              </label>
              <input
                type="text"
                value={upgradeNotes}
                onChange={(e) => setUpgradeNotes(e.target.value)}
                placeholder="سوابق فعالیت یا توضیحات برای مدیریت"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end">
          <button
            type="button"
            disabled={roleSwitching || selectedNewRole === currentRole}
            onClick={() => void handleSwitchRole()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {roleSwitching ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>در حال ثبت...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {requiresApproval
                    ? "ارسال درخواست ارتقا برای تأیید مدیریت"
                    : "تغییر و ذخیره رسته کاربری"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Password & Web Sign-In Security */}
      <PasswordSecurityCard />

      {/* 3. Session Logout */}
      <div className="p-5 rounded-3xl bg-slate-900/50 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-white text-sm">خروج از حساب کاربری</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            نشست فعال شما روی این مرورگر باطل خواهد شد.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-400/50 text-xs font-bold text-rose-300 hover:text-rose-200 transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>خروج از حساب</span>
        </button>
      </div>

      {/* 4. Danger Zone: Account Deletion */}
      <div className="p-5 rounded-3xl bg-rose-950/20 border border-rose-500/30 space-y-3.5">
        <div className="flex items-center gap-2 font-bold text-rose-400 text-sm">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>منطقه حساس: حذف کامل حساب کاربری</span>
        </div>

        <p className="text-xs text-rose-200/80 leading-relaxed">
          با حذف حساب کاربری، تمام سوابق، فایل‌های ملکی ثبت‌شده، فایل‌های نشان‌شده و دسترسی‌های شما به طور برگشت‌ناپذیر از پایگاه داده سامانه یه خونه پاک خواهد شد.
        </p>

        {confirmDelete ? (
          <div className="p-4 rounded-2xl bg-slate-950 border border-rose-500/40 space-y-3">
            <p className="text-xs font-bold text-rose-300">
              آیا از حذف دائمی حساب خود و تمامی داده‌های مربوطه اطمینان کامل دارید؟
            </p>
            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleDeleteAccount()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? "در حال حذف..." : "بله، حساب من را حذف کن"}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 hover:text-rose-200 text-xs font-bold transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
              <span>حذف حساب کاربری</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
