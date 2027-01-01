"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  User,
  ShieldCheck,
  AlertCircle,
  Phone,
  Mail,
  Clock,
  Sparkles,
  LogOut,
  Briefcase,
  KeyRound,
  Building,
  Settings,
  X,
  AlertTriangle,
  Trash2,
  CheckCircle2,
  RefreshCw,
  Bookmark,
  HardHat,
  MapPin,
  Radio,
  LifeBuoy,
  Video
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import CityLocationModal from "@/components/CityLocationModal";
import BrandLogoUploader from "@/components/BrandLogoUploader";
import VerifiedBadge from "@/components/VerifiedBadge";
import BuyerDashboardView from "@/components/profile/BuyerDashboardView";
import AgentDashboardView from "@/components/profile/AgentDashboardView";
import AgentAffiliationSettingsCard from "@/components/profile/AgentAffiliationSettingsCard";
import PasswordSecurityCard from "@/components/profile/PasswordSecurityCard";
import PendingAgencyGateCard from "@/components/profile/PendingAgencyGateCard";
import SellerDashboardView from "@/components/profile/SellerDashboardView";
import DeveloperDashboardView from "@/components/profile/DeveloperDashboardView";
import AgencyDashboardView from "@/components/profile/AgencyDashboardView";
import AdminDashboardView from "@/components/profile/AdminDashboardView";
import NotificationBell from "@/components/NotificationBell";

type SwitchableRole = "buyer" | "seller" | "developer" | "agent" | "agency";

function toSwitchableRole(role: string): SwitchableRole {
  if (role === "buyer" || role === "seller" || role === "developer" || role === "agent" || role === "agency") {
    return role;
  }
  return "buyer";
}

const noopSubscribe = () => () => {};
function getClientRequestedTab(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("tab");
}

export default function ProfilePage() {
  const router = useRouter();
  const { currentRole, setCurrentRole, baseUser, activeProvince, activeCity, locationReady, buyerProfile, logout } = useUser();
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const requestedTab = useSyncExternalStore<string | null>(noopSubscribe, getClientRequestedTab, () => null);
  const [notifTabOverride, setNotifTabOverride] = useState<string | null>(null);
  const effectiveTab = notifTabOverride || requestedTab;
  const [roleSwitching, setRoleSwitching] = useState(false);

  useEffect(() => {
    const onOpenChatFromNotif = () => {
      setNotifTabOverride("chat");
    };
    window.addEventListener("yekhoone:open-chat-from-notif", onOpenChatFromNotif);
    return () => window.removeEventListener("yekhoone:open-chat-from-notif", onOpenChatFromNotif);
  }, []);

  useEffect(() => {
    if (locationReady && (!baseUser || currentRole === "guest")) {
      router.replace("/");
    }
  }, [locationReady, baseUser, currentRole, router]);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [selectedNewRole, setSelectedNewRole] = useState<SwitchableRole>(toSwitchableRole(currentRole));
  const [upgradeNationalCode, setUpgradeNationalCode] = useState("");
  const [upgradeLicenseCode, setUpgradeLicenseCode] = useState("");
  const [upgradeAgencyName, setUpgradeAgencyName] = useState("");
  const [upgradeNotes, setUpgradeNotes] = useState("");
  const [roleSuccessMsg, setRoleSuccessMsg] = useState<string | null>(null);
  const [roleErrorMsg, setRoleErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [settingsBrandLogo, setSettingsBrandLogo] = useState<string | null>(null);
  const [settingsBrandName, setSettingsBrandName] = useState<string>("");
  const [brandVerified, setBrandVerified] = useState<boolean>(false);

  useEffect(() => {
    if (currentRole !== "agency" && currentRole !== "developer") return;
    let active = true;
    const endpoint =
      currentRole === "agency" ? "/api/profile/agency" : "/api/profile/developer";
    fetch(endpoint, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        if (currentRole === "agency") {
          setSettingsBrandLogo(data.agency?.logo || null);
          setSettingsBrandName(data.agency?.name || "");
          setBrandVerified(Boolean(data.agency?.isVerified));
        } else {
          setSettingsBrandLogo(data.developerProfile?.logo || null);
          setSettingsBrandName(data.developerProfile?.companyName || "");
          setBrandVerified(Boolean(data.developerProfile?.isVerifiedDeveloper));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [settingsModalOpen, currentRole]);

  useEffect(() => {
    const onLogoUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ role?: string; logo?: string | null }>).detail;
      if (detail?.role === currentRole) {
        setSettingsBrandLogo(detail.logo ?? null);
      }
    };
    window.addEventListener("yekhoone:brand-logo-updated", onLogoUpdated);
    return () => window.removeEventListener("yekhoone:brand-logo-updated", onLogoUpdated);
  }, [currentRole]);

  const hasCustomHeaderLogo = Boolean(
    (currentRole === "agency" || currentRole === "developer") &&
      settingsBrandLogo &&
      settingsBrandLogo.trim() &&
      !(currentRole === "agency" && settingsBrandLogo === "/logo.jpg")
  );
  const isPendingAgencyAgent = Boolean(
    currentRole === "agent" && baseUser?.isRestrictedAsGuest
  );
  const isOfficiallyVerified = Boolean(
    baseUser?.isVerified || brandVerified || currentRole === "admin"
  );

  const handleSettingsLogoChange = async (nextLogo: string | null) => {
    setSettingsBrandLogo(nextLogo);
    const endpoint =
      currentRole === "agency" ? "/api/profile/agency" : "/api/profile/developer";
    const payload =
      currentRole === "agency"
        ? { logo: nextLogo }
        : { companyName: settingsBrandName || undefined, logo: nextLogo };
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "خطا در ذخیره لوگو");
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("yekhoone:brand-logo-updated", {
          detail: { role: currentRole, logo: nextLogo }
        })
      );
    }
  };

  const handleSwitchRole = async (newRole: "buyer" | "seller" | "developer" | "agent" | "agency") => {
    if (newRole === currentRole) return;
    setRoleSwitching(true);
    setRoleErrorMsg(null);
    setRoleSuccessMsg(null);
    try {
      const res = await fetch("/api/profile/role", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: newRole,
          nationalCode: upgradeNationalCode,
          licenseCode: upgradeLicenseCode,
          agencyName: upgradeAgencyName,
          notes: upgradeNotes
        })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.pendingApproval) {
          setRoleSuccessMsg(
            data.message || "درخواست ارتقای رسته کاربری شما ثبت شد و پس از بررسی و تأیید مدیریت فعال خواهد شد."
          );
        } else {
          setCurrentRole(newRole);
          if (baseUser) {
            const updated = { ...baseUser, selectedCategory: newRole };
            localStorage.setItem("yekhoone_base_user", JSON.stringify(updated));
          }
          localStorage.setItem("yekhoone_user_role", newRole);
          setRoleSuccessMsg(`رسته کاربری شما با موفقیت به «${ROLE_PRESENTATION[newRole]?.title || newRole}» تغییر یافت.`);
        }
      } else {
        setRoleErrorMsg(data.error || "خطا در تغییر رسته کاربری.");
      }
    } catch (e) {
      setRoleErrorMsg("خطا در برقراری ارتباط با سرور.");
    } finally {
      setRoleSwitching(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch("/api/auth/delete-account", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-Confirm-Delete": "true"
        },
        body: JSON.stringify({ confirmDelete: "DELETE_MY_ACCOUNT" })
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
        alert("حساب کاربری شما با موفقیت حذف گردید.");
        window.location.href = "/";
      } else {
        const data = await res.json();
        alert(data.error || "خطا در حذف حساب کاربری.");
      }
    } catch (e) {
      alert("خطا در برقراری ارتباط با سرور.");
    } finally {
      setIsDeleting(false);
    }
  };

  const ROLE_PRESENTATION: Record<string, { title: string; dashboardTitle: string; badgeColor: string; icon: React.ComponentType<{ className?: string }> }> = {
    agent: {
      title: "مشاور رسمی املاک",
      dashboardTitle: "میز کار مشاور املاک",
      badgeColor: "bg-blue-500/10 text-blue-400 border-blue-500/30",
      icon: Briefcase
    },
    seller: {
      title: "مالک شخصی",
      dashboardTitle: "میز کار مالک شخصی",
      badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
      icon: KeyRound
    },
    developer: {
      title: "سازنده و انبوه‌ساز شرکتی",
      dashboardTitle: "میز کار سازنده و انبوه‌ساز",
      badgeColor: "bg-teal-500/10 text-teal-300 border-teal-500/30",
      icon: HardHat
    },
    agency: {
      title: "دفتر و مدیریت آژانس",
      dashboardTitle: "میز کار مدیریت دپارتمان",
      badgeColor: "bg-purple-500/10 text-purple-400 border-purple-500/30",
      icon: Building
    },
    admin: {
      title: "مدیریت ارشد پلتفرم",
      dashboardTitle: "میز کنترل و راهبری یک‌خونه",
      badgeColor: "bg-rose-500/10 text-rose-400 border-rose-500/30",
      icon: ShieldCheck
    },
    buyer: {
      title: "متقاضی و خریدار مسکن",
      dashboardTitle: "میز کار متقاضی مسکن",
      badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/30",
      icon: Sparkles
    }
  };

  const currentRoleInfo = ROLE_PRESENTATION[currentRole] || ROLE_PRESENTATION.buyer;
  const RoleIcon = currentRoleInfo.icon;

  // Redirect unauthenticated guests straight to homepage without rendering a guest screen
  if (!baseUser || currentRole === "guest") {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-amber-500/30">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 hover:text-white transition-all group"
            >
              <ArrowRight className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform" />
              <span>بازگشت به سایت</span>
            </Link>

            <Link href="/" className="flex items-center gap-2.5">
              <div className="relative w-8 h-8 rounded-xl overflow-hidden border border-amber-500/30">
                <Image src="/logo.jpg" alt="یه خونه" fill className="object-cover" />
              </div>
              <span className="text-base font-extrabold bg-gradient-to-l from-amber-400 to-white bg-clip-text text-transparent">
                {currentRoleInfo.dashboardTitle}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell align="left" />
            <Link
              href="/neshasst"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-bold text-amber-200 hover:text-white transition-all shadow-sm whitespace-nowrap"
              title="ورود به اتاق نشست آنلاین قرارداد"
            >
              <Video className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="hidden sm:inline">اتاق نشست</span>
            </Link>
            <a
              href="#messenger-bots-panel"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/40 text-xs font-semibold text-slate-300 hover:text-sky-300 transition-all shadow-sm"
              title="اتصال ربات تلگرام، بله، روبیکا و ایتا"
            >
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden md:inline">ربات‌های پیام‌رسان</span>
            </a>
            {currentRole !== "admin" && (
              <>
                <Link
                  href="/support"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/40 text-xs font-semibold text-slate-300 hover:text-sky-300 transition-all shadow-sm"
                  title="پشتیبانی، اعتراض به تعلیق و گزارش‌های من"
                >
                  <LifeBuoy className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden lg:inline">پشتیبانی و اعتراض</span>
                </Link>
                <Link
                  href="/profile/favorites"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-all shadow-sm"
                  title="مشاهده آگهی‌های نشان‌شده"
                >
                  <Bookmark className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">نشان‌شده‌ها</span>
                  {buyerProfile.favoritePropertyIds.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black">
                      {buyerProfile.favoritePropertyIds.length.toLocaleString("fa-IR")}
                    </span>
                  )}
                </Link>
              </>
            )}
            {/* Admin password, role changes, and deletion are strictly CLI-only (`npm run admin:manage`) */}
            {currentRole === "admin" && (
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs font-semibold text-slate-300 hover:text-amber-300 transition-all shadow-sm cursor-pointer"
                title="تنظیمات نشست مدیریت"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">تنظیمات</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm("آیا مایل به خروج از حساب کاربری خود هستید؟")) return;
                await logout();
              }}
              title="خروج از حساب کاربری"
              aria-label="خروج از حساب کاربری"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 hover:border-rose-400/50 text-xs font-bold text-rose-300 hover:text-rose-200 transition-all shadow-sm cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* User Identity Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 border border-slate-800 p-5 sm:p-7 shadow-xl">
          <div className="absolute top-0 left-0 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            {/* User / Brand Info */}
            <div className="flex items-start sm:items-center gap-4">
              <div
                className={`relative w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 shadow-lg border-2 ${
                  hasCustomHeaderLogo
                    ? "bg-slate-950 border-sky-400/35 shadow-sky-500/10"
                    : "bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black text-2xl shadow-amber-500/20 border-amber-400/30"
                }`}
              >
                {hasCustomHeaderLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={settingsBrandLogo!}
                    alt={settingsBrandName || baseUser?.fullName || "لوگو"}
                    className="w-full h-full object-cover"
                  />
                ) : baseUser?.fullName ? (
                  baseUser.fullName.charAt(0)
                ) : (
                  "م"
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-1.5">
                    <h1 className="text-lg sm:text-2xl font-black text-white">
                      {baseUser?.fullName || "کاربر گرامی"}
                    </h1>
                    {isOfficiallyVerified && (
                      <VerifiedBadge
                        size="lg"
                        title={
                          currentRole === "admin"
                            ? "حساب رسمی مدیریت سامانه یه خونه"
                            : currentRole === "agency"
                            ? "این دپارتمان املاک توسط سوپر ادمین سامانه یه خونه تأیید رسمی شده است"
                            : currentRole === "developer"
                            ? "این شرکت سازنده توسط سوپر ادمین سامانه یه خونه تأیید رسمی شده است"
                            : "حساب کاربری تأییدشده توسط سامانه یه خونه"
                        }
                      />
                    )}
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-black border ${currentRoleInfo.badgeColor}`}>
                    <RoleIcon className="w-3.5 h-3.5" />
                    {currentRoleInfo.title}
                  </span>

                  {/* True Database Verification Status */}
                  {isPendingAgencyAgent ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/35">
                      <AlertCircle className="w-3 h-3" />
                      {baseUser?.agencyApprovalState === "rejected"
                        ? "درخواست املاک تأیید نشد (حالت مهمان)"
                        : "در انتظار تأیید املاک (حالت مهمان)"}
                    </span>
                  ) : isOfficiallyVerified ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1D9BF0]/15 text-sky-300 border border-[#1D9BF0]/35">
                      <VerifiedBadge size="xs" />
                      <span>
                        {currentRole === "admin"
                          ? "حساب رسمی مدیریت"
                          : currentRole === "agency"
                          ? "دپارتمان تأییدشده"
                          : currentRole === "developer"
                          ? "سازنده تأییدشده"
                          : "تأییدشده رسمی"}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <AlertCircle className="w-3 h-3" />
                      در انتظار تأیید هویت
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                  {baseUser?.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span dir="ltr">{baseUser.phone}</span>
                    </span>
                  )}
                  {baseUser?.email && (
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-500" />
                      <span dir="ltr">{baseUser.email}</span>
                    </span>
                  )}
                  {!baseUser?.phone && !baseUser?.email && baseUser?.contact && (
                    <span className="flex items-center gap-1.5">
                      {baseUser.contact.includes("@") ? (
                        <Mail className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <Phone className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span dir="ltr">{baseUser.contact}</span>
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>عضویت در سامانه یه خونه</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Active Province & City Switcher (Triggers Mandatory Warning Before Changing) */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="px-3.5 py-2 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center gap-2 text-xs">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-slate-400">شهر فعال:</span>
                <strong className="text-white font-black">
                  {activeProvince}، {activeCity}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setCityModalOpen(true)}
                className="px-3.5 py-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
              >
                تغییر استان / شهر
              </button>
            </div>
          </div>
        </section>

        {/* Role Dashboard Views */}
        {currentRole === "admin" ? (
          <AdminDashboardView
            initialTab={
              effectiveTab === "chat"
                ? "chat"
                : effectiveTab === "alerts"
                ? "alerts"
                : effectiveTab === "evidence"
                ? "evidence"
                : effectiveTab === "finance"
                ? "finance"
                : undefined
            }
          />
        ) : currentRole === "agent" ? (
          isPendingAgencyAgent ? (
            <PendingAgencyGateCard />
          ) : (
            <AgentDashboardView
              initialTab={
                effectiveTab === "chat"
                  ? "chat"
                  : effectiveTab === "alerts"
                  ? "alerts"
                  : undefined
              }
              onOpenSettings={() => {
                setSelectedNewRole(toSwitchableRole(currentRole));
                setRoleErrorMsg(null);
                setRoleSuccessMsg(null);
                setConfirmDelete(false);
                setSettingsModalOpen(true);
              }}
            />
          )
        ) : currentRole === "seller" ? (
          <SellerDashboardView
            initialTab={
              effectiveTab === "chat"
                ? "chat"
                : effectiveTab === "alerts"
                ? "alerts"
                : undefined
            }
            onOpenSettings={() => {
              setSelectedNewRole(toSwitchableRole(currentRole));
              setRoleErrorMsg(null);
              setRoleSuccessMsg(null);
              setConfirmDelete(false);
              setSettingsModalOpen(true);
            }}
          />
        ) : currentRole === "developer" ? (
          <DeveloperDashboardView
            initialTab={
              effectiveTab === "chat"
                ? "chat"
                : effectiveTab === "alerts"
                ? "alerts"
                : undefined
            }
            onOpenSettings={() => {
              setSelectedNewRole(toSwitchableRole(currentRole));
              setRoleErrorMsg(null);
              setRoleSuccessMsg(null);
              setConfirmDelete(false);
              setSettingsModalOpen(true);
            }}
          />
        ) : currentRole === "agency" ? (
          <AgencyDashboardView
            initialTab={
              effectiveTab === "agents"
                ? "agents"
                : effectiveTab === "chat"
                ? "chat"
                : effectiveTab === "alerts"
                ? "alerts"
                : undefined
            }
            onOpenSettings={() => {
              setSelectedNewRole(toSwitchableRole(currentRole));
              setRoleErrorMsg(null);
              setRoleSuccessMsg(null);
              setConfirmDelete(false);
              setSettingsModalOpen(true);
            }}
          />
        ) : (
          <BuyerDashboardView
            initialTab={
              effectiveTab === "chat"
                ? "chat"
                : effectiveTab === "alerts"
                ? "alerts"
                : undefined
            }
          />
        )}
      </main>

      {/* ==================== SETTINGS MODAL: ROLE CHANGE & DANGER ZONE ==================== */}
      {settingsModalOpen && currentRole !== "admin" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="fixed inset-0" onClick={() => setSettingsModalOpen(false)} />

          <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] z-10 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">تنظیمات پیشرفته حساب کاربری</h3>
                  <p className="text-[11px] text-slate-400">تغییر رسته کاربری و مدیریت وضعیت حساب</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                title="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs sm:text-sm">
              
              {/* Alert Messages */}
              {roleSuccessMsg && (
                <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{roleSuccessMsg}</span>
                </div>
              )}

              {roleErrorMsg && (
                <div className="p-3.5 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{roleErrorMsg}</span>
                </div>
              )}

              {/* SECTION 0: BRAND LOGO MANAGEMENT FOR AGENCIES & DEVELOPERS */}
              {(currentRole === "agency" || currentRole === "developer") && (
                <BrandLogoUploader
                  value={settingsBrandLogo}
                  onChange={handleSettingsLogoChange}
                  label={
                    currentRole === "agency"
                      ? "لوگوی رسمی دپارتمان / آژانس املاک"
                      : "لوگوی رسمی شرکت سازنده / انبوه‌ساز"
                  }
                  helperText={
                    currentRole === "agency"
                      ? "می‌توانید لوگوی دپارتمان املاک را انتخاب، برش، جایگزین یا حذف کنید؛ فشرده‌سازی هوشمند به‌صورت خودکار انجام می‌شود."
                      : "می‌توانید لوگوی شرکت ساختمانی را انتخاب، برش، جایگزین یا حذف کنید؛ فشرده‌سازی هوشمند به‌صورت خودکار انجام می‌شود."
                  }
                  accent={currentRole === "agency" ? "purple" : "teal"}
                  fallbackIcon={currentRole === "agency" ? "agency" : "developer"}
                  defaultPlaceholderUrl={currentRole === "agency" ? "/logo.jpg" : undefined}
                />
              )}

              {/* SECTION 0.5: AGENT ↔ AGENCY AFFILIATION MANAGEMENT (Settings Tab) */}
              {currentRole === "agent" && <AgentAffiliationSettingsCard />}

              {/* SECTION 1: CHANGE USER CATEGORY (تغییر رسته کاربری) */}
              <div className="p-5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-white text-xs sm:text-sm">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>تغییر رسته کاربری</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    رسته فعال کنونی: <strong className="text-amber-400">{currentRoleInfo.title}</strong>
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  رسته کاربری شما نوع دسترسی‌ها، امکانات اختصاصی و میز کار فعال شما را در سامانه یه خونه مشخص می‌نماید. در صورت لزوم می‌توانید رسته خود را از میان گزینه‌های زیر تغییر دهید:
                </p>

                {/* 5 Role Selector Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {[
                    {
                      role: "buyer" as const,
                      title: "متقاضی و خریدار مسکن",
                      desc: "جستجو، ذخیره علاقه‌مندی‌ها، تهاتر دارایی و شرکت در نشست آنلاین",
                      icon: Sparkles
                    },
                    {
                      role: "seller" as const,
                      title: "مالک شخصی",
                      desc: "ثبت مستقیم ملک شخصی برای فروش، اجاره، تهاتر یا مشارکت در ساخت",
                      icon: KeyRound
                    },
                    {
                      role: "developer" as const,
                      title: "سازنده و انبوه‌ساز شرکتی",
                      desc: "مدیریت پروژه‌های ساختمانی، پیش‌فروش واحدها، رزومه و هویت حقوقی شرکت",
                      icon: HardHat
                    },
                    {
                      role: "agent" as const,
                      title: "مشاور رسمی املاک",
                      desc: "فایلینگ تخصصی، همراهی مشتریان، اتاق نشست رسمی و تضمین کمیسیون",
                      icon: Briefcase
                    },
                    {
                      role: "agency" as const,
                      title: "دفتر و مدیریت آژانس",
                      desc: "پنل سازمانی دپارتمان، مدیریت مشاوران، فایلینگ و نظارت بر قراردادها",
                      icon: Building
                    }
                  ].map((r) => {
                    const isSelected = selectedNewRole === r.role;
                    const Icon = r.icon;
                    return (
                      <div
                        key={r.role}
                        onClick={() => setSelectedNewRole(r.role)}
                        className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 select-none ${
                          isSelected
                            ? "bg-amber-500/15 border-amber-500 text-white shadow-md shadow-amber-500/10 ring-1 ring-amber-500/60"
                            : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <div className={`p-2 rounded-xl shrink-0 ${
                          isSelected ? "bg-amber-500 text-slate-950 font-bold" : "bg-slate-950 text-amber-400"
                        }`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className={`font-bold text-xs ${isSelected ? "text-amber-300" : "text-white"}`}>
                              {r.title}
                            </span>
                            {(r.role === "developer" || r.role === "agent" || r.role === "agency") && currentRole !== r.role && (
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

                {(selectedNewRole === "developer" || selectedNewRole === "agent" || selectedNewRole === "agency") && selectedNewRole !== currentRole && (
                  <div className="p-4 rounded-2xl bg-slate-900 border border-violet-500/30 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-black text-violet-300">
                      <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0" />
                      <span>مدارک احراز هویت برای درخواست ارتقا به نقش حرفه‌ای</span>
                    </div>
                    <div className={`grid grid-cols-1 ${selectedNewRole === "agent" ? "" : "sm:grid-cols-2"} gap-3`}>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-300">کد ملی ۱۰ رقمی <span className="text-rose-400">*</span></label>
                        <input
                          type="text"
                          dir="ltr"
                          maxLength={10}
                          value={upgradeNationalCode}
                          onChange={(e) => setUpgradeNationalCode(e.target.value)}
                          placeholder="0012345678"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                        />
                      </div>
                      {selectedNewRole !== "agent" && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-300">
                            {selectedNewRole === "developer" ? "شماره پروانه انبوه‌سازی / صلاحیت ساخت" : "شماره پروانه کسب / جواز املاک"}
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={upgradeLicenseCode}
                            onChange={(e) => setUpgradeLicenseCode(e.target.value)}
                            placeholder="مثال: 1403-8842"
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                          />
                        </div>
                      )}
                    </div>
                    {(selectedNewRole === "agency" || selectedNewRole === "developer") && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-300">
                          {selectedNewRole === "developer" ? "نام شرکت یا گروه ساختمانی" : "نام دفتر یا دپارتمان املاک"} <span className="text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          value={upgradeAgencyName}
                          onChange={(e) => setUpgradeAgencyName(e.target.value)}
                          placeholder={selectedNewRole === "developer" ? "مثال: گروه ساختمانی و انبوه‌سازی آریا سازه" : "مثال: دپارتمان املاک پایتخت سعادت‌آباد"}
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-300">توضیحات تکمیلی (اختیاری)</label>
                      <input
                        type="text"
                        value={upgradeNotes}
                        onChange={(e) => setUpgradeNotes(e.target.value)}
                        placeholder="سوابق فعالیت یا توضیحات برای مدیریت"
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-violet-500"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end">
                  <button
                    type="button"
                    disabled={roleSwitching || selectedNewRole === currentRole}
                    onClick={() => handleSwitchRole(selectedNewRole)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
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
                          {(selectedNewRole === "developer" || selectedNewRole === "agent" || selectedNewRole === "agency") && selectedNewRole !== currentRole
                            ? "ارسال درخواست ارتقا برای تأیید مدیریت"
                            : "تغییر و ذخیره رسته کاربری"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* SECTION 1.5: PASSWORD & WEB SIGN-IN SECURITY */}
              <PasswordSecurityCard />

              {/* SECTION 1.8: SESSION LOGOUT */}
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-white text-xs sm:text-sm">خروج از حساب کاربری</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    نشست فعال شما روی این مرورگر باطل خواهد شد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/40 border border-slate-700 hover:border-rose-800/60 text-xs font-bold text-slate-200 hover:text-rose-300 transition-all cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج از حساب</span>
                </button>
              </div>

              {/* SECTION 2: DANGER ZONE (حذف حساب کاربری) */}
              <div className="p-5 rounded-2xl bg-rose-950/20 border border-rose-500/30 space-y-3.5">
                <div className="flex items-center gap-2 font-bold text-rose-400 text-xs sm:text-sm">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>منطقه حساس: حذف کامل حساب کاربری</span>
                </div>

                <p className="text-xs text-rose-200/80 leading-relaxed">
                  با حذف حساب کاربری، تمام سوابق، فایل‌های ملکی ثبت‌شده، فایل‌های نشان‌شده و دسترسی‌های شما به طور برگشت‌ناپذیر از پایگاه داده سامانه یه خونه پاک خواهد شد.
                </p>

                {confirmDelete ? (
                  <div className="p-4 rounded-xl bg-slate-950 border border-rose-500/40 space-y-3 animate-in fade-in">
                    <p className="text-xs font-bold text-rose-300">
                      آیا از حذف دائمی حساب خود و تمامی داده‌های مربوطه اطمینان کامل دارید؟
                    </p>
                    <div className="flex items-center gap-2.5 justify-end">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={handleDeleteAccount}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all disabled:opacity-50"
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
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 hover:text-rose-200 text-xs font-bold transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      <span>حذف حساب کاربری</span>
                    </button>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}
      {/* Minimal Admin Settings Modal (strictly session logout only; admin management is CLI-only) */}
      {settingsModalOpen && currentRole === "admin" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="fixed inset-0" onClick={() => setSettingsModalOpen(false)} />
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">تنظیمات نشست مدیریت</h3>
                  <p className="text-[11px] text-slate-400">مدیریت حساب ارشد فقط از طریق CLI انجام می‌شود</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                title="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                تغییر رمز عبور، نقش یا حذف حساب مدیریت ارشد به دلایل امنیتی فقط از طریق دستور{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-amber-300 text-[11px]">
                  npm run admin:manage
                </code>{" "}
                در سرور امکان‌پذیر است.
              </p>
              <button
                type="button"
                onClick={() => logout()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 hover:text-rose-200 text-xs font-bold transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>خروج از حساب مدیریت</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CityLocationModal
        isOpen={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
      />
    </div>
  );
}
