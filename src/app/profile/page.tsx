"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  AlertCircle,
  Phone,
  Mail,
  Sparkles,
  LogOut,
  Briefcase,
  KeyRound,
  Building,
  Settings,
  X,
  HardHat,
  MapPin
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import CityLocationModal from "@/components/CityLocationModal";
import VerifiedBadge from "@/components/VerifiedBadge";
import BuyerDashboardView, { type BuyerTab } from "@/components/profile/BuyerDashboardView";
import AgentDashboardView, { type AgentTab } from "@/components/profile/AgentDashboardView";
import PendingAgencyGateCard from "@/components/profile/PendingAgencyGateCard";
import SellerDashboardView, { type SellerTab } from "@/components/profile/SellerDashboardView";
import DeveloperDashboardView, { type DeveloperTab } from "@/components/profile/DeveloperDashboardView";
import AgencyDashboardView from "@/components/profile/AgencyDashboardView";
import AdminDashboardView, { type AdminDashboardTab } from "@/components/profile/AdminDashboardView";
import ProfileNavbar from "@/components/profile/ProfileNavbar";
import { getAgencyTypeLabel } from "@/lib/authValidation";

const ADMIN_TABS: readonly AdminDashboardTab[] = [
  "overview", "finance", "cms", "modules", "scale_radar", "seo_guides",
  "users", "role_requests", "agencies", "properties", "reports",
  "evidence", "audit_logs", "chat", "alerts", "neshasst"
];
const AGENT_TABS: readonly AgentTab[] = [
  "listings", "chat", "alerts", "analytics", "favorites",
  "affiliation", "leads", "neshasst", "license", "support"
];
const SELLER_TABS: readonly SellerTab[] = [
  "properties", "chat", "alerts", "analytics", "favorites",
  "proposals", "neshasst", "resume", "settings", "support"
];
const DEVELOPER_TABS: readonly DeveloperTab[] = [
  "projects", "portfolio", "chat", "alerts", "analytics",
  "favorites", "legal", "neshasst", "support"
];
const AGENCY_TABS = [
  "listings", "agents", "neshasst", "barter_jv", "chat",
  "alerts", "analytics", "favorites", "legal_settings", "support"
] as const;
type AgencyTab = (typeof AGENCY_TABS)[number];
const BUYER_TABS: readonly BuyerTab[] = [
  "overview", "analytics", "chat", "alerts", "favorites",
  "saved_searches", "barter", "neshasst", "settings", "support"
];

function pickTab<T extends string>(raw: string | null, allowed: readonly T[]): T | undefined {
  if (!raw) return undefined;
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : undefined;
}

const noopSubscribe = () => () => {};
function getClientRequestedTab(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("tab");
}

const ROLE_PRESENTATION: Record<
  string,
  {
    title: string;
    dashboardTitle: string;
    badgeColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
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

export default function ProfilePage() {
  const router = useRouter();
  const { currentRole, baseUser, activeProvince, activeCity, locationReady, logout } = useUser();
  const { confirm } = useDialog();
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const requestedTab = useSyncExternalStore<string | null>(noopSubscribe, getClientRequestedTab, () => null);
  const [notifTabOverride, setNotifTabOverride] = useState<string | null>(null);
  const effectiveTab = notifTabOverride || requestedTab;

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsBrandLogo, setSettingsBrandLogo] = useState<string | null>(null);
  const [settingsBrandName, setSettingsBrandName] = useState<string>("");
  const [brandVerified, setBrandVerified] = useState<boolean>(false);
  const [agencyBusinessType, setAgencyBusinessType] = useState<"agency" | "department" | null>(null);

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
          setAgencyBusinessType(data.agency?.agencyType === "department" ? "department" : "agency");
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
  }, [currentRole]);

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

  useEffect(() => {
    const onAgencyTypeUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ agencyType?: "agency" | "department" }>).detail;
      if (detail?.agencyType === "department" || detail?.agencyType === "agency") {
        setAgencyBusinessType(detail.agencyType);
      }
    };
    window.addEventListener("yekhoone:agency-type-updated", onAgencyTypeUpdated);
    return () => window.removeEventListener("yekhoone:agency-type-updated", onAgencyTypeUpdated);
  }, []);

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

  const baseRoleInfo = ROLE_PRESENTATION[currentRole] || ROLE_PRESENTATION.buyer;
  const currentRoleInfo =
    currentRole === "agency"
      ? {
          ...baseRoleInfo,
          title: getAgencyTypeLabel(agencyBusinessType),
          dashboardTitle: `میز کار مدیریت ${getAgencyTypeLabel(agencyBusinessType)}`
        }
      : baseRoleInfo;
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
      {/* Unified Profile Navbar */}
      <ProfileNavbar
        backHref="/"
        backLabel="بازگشت به سایت"
        onOpenAdminSettings={() => setSettingsModalOpen(true)}
      />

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

                  {/* True Database Verification Status (Super-Admin-Only Blue Tick) */}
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

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {baseUser?.phone && (
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80 text-sm font-mono font-bold tracking-wider text-slate-100 shadow-sm">
                      <Phone className="w-4 h-4 text-amber-400 shrink-0" />
                      <span dir="ltr">{baseUser.phone}</span>
                    </span>
                  )}
                  {baseUser?.email && (
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80 text-xs sm:text-sm font-mono font-semibold text-slate-200 shadow-sm">
                      <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                      <span dir="ltr">{baseUser.email}</span>
                    </span>
                  )}
                  {!baseUser?.phone && !baseUser?.email && baseUser?.contact && (
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80 text-sm font-mono font-bold tracking-wider text-slate-100 shadow-sm">
                      {baseUser.contact.includes("@") ? (
                        <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                      ) : (
                        <Phone className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span dir="ltr">{baseUser.contact}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Active Province & City Switcher */}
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

        {/* Role Dashboard Views (all tabs & settings open inline inside /profile) */}
        {currentRole === "admin" ? (
          <AdminDashboardView
            initialTab={pickTab<AdminDashboardTab>(effectiveTab, ADMIN_TABS)}
          />
        ) : currentRole === "agent" ? (
          isPendingAgencyAgent ? (
            <PendingAgencyGateCard />
          ) : (
            <AgentDashboardView
              initialTab={pickTab<AgentTab>(effectiveTab, AGENT_TABS)}
            />
          )
        ) : currentRole === "seller" ? (
          <SellerDashboardView
            initialTab={pickTab<SellerTab>(effectiveTab, SELLER_TABS)}
          />
        ) : currentRole === "developer" ? (
          <DeveloperDashboardView
            initialTab={pickTab<DeveloperTab>(effectiveTab, DEVELOPER_TABS)}
          />
        ) : currentRole === "agency" ? (
          <AgencyDashboardView
            initialTab={pickTab<AgencyTab>(effectiveTab, AGENCY_TABS)}
          />
        ) : (
          <BuyerDashboardView
            initialTab={pickTab<BuyerTab>(effectiveTab, BUYER_TABS)}
          />
        )}
      </main>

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
                onClick={async () => {
                  const ok = await confirm({
                    title: "خروج از حساب مدیریت",
                    message: "آیا مایل به خروج از حساب کاربری مدیریت هستید؟",
                    confirmLabel: "بله، خروج از حساب",
                    cancelLabel: "انصراف",
                    tone: "danger",
                  });
                  if (!ok) return;
                  await logout();
                }}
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
