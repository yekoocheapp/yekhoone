"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Bot,
  Building2,
  Compass,
  Link2,
  LogOut,
  MapPin,
  PlusCircle,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  User,
  Video,
} from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
import CityLocationModal from "@/components/CityLocationModal";
import GlobalAnnouncementBar from "@/components/cms/GlobalAnnouncementBar";
import { useUser } from "@/context/UserContext";
import { useModules } from "@/context/ModulesContext";
import { useCmsConfig } from "@/context/CmsConfigContext";
import type {
  HeaderNavAccent,
  HeaderNavIcon,
  HeaderNavVisibility,
} from "@/lib/cms/siteConfigSchema";

export type UnifiedHeaderVariant = "home" | "public" | "workspace" | "detail";

export interface UnifiedHeaderProps {
  variant?: UnifiedHeaderVariant;
  workspaceTitle?: string;
  activeNav?: "explore" | "price-index" | "compare" | "agencies" | "guide";
  onOpenCityModal?: () => void;
  onOpenAdminSettings?: () => void;
  isScrolled?: boolean;
}

function renderCmsNavIcon(icon: HeaderNavIcon, accent: HeaderNavAccent) {
  const colorClass =
    accent === "emerald"
      ? "text-emerald-400"
      : accent === "sky"
      ? "text-sky-400"
      : accent === "amber"
      ? "text-amber-400"
      : accent === "violet"
      ? "text-violet-400"
      : "";
  const cls = `w-3.5 h-3.5 shrink-0 ${colorClass}`;
  switch (icon) {
    case "smartphone":
      return <Smartphone className={cls} />;
    case "bot":
      return <Bot className={cls} />;
    case "map":
      return <Compass className={cls} />;
    case "sparkles":
      return <Sparkles className={cls} />;
    case "building":
      return <Building2 className={cls} />;
    case "shield":
      return <ShieldCheck className={cls} />;
    default:
      return <Link2 className={cls} />;
  }
}

function getVisibilityClass(vis: HeaderNavVisibility): string {
  if (vis === "all") return "inline-flex";
  if (vis === "desktop_lg") return "hidden xl:inline-flex";
  return "hidden lg:inline-flex";
}

const ROLE_LABELS: Record<string, string> = {
  buyer: "متقاضی",
  seller: "مالک",
  developer: "سازنده",
  agent: "مشاور",
  agency: "آژانس",
  admin: "مدیریت",
};

export default function UnifiedHeader({
  variant = "public",
  workspaceTitle,
  activeNav,
  onOpenCityModal,
  onOpenAdminSettings,
  isScrolled = false,
}: UnifiedHeaderProps) {
  const router = useRouter();
  const { config: cmsConfig } = useCmsConfig();
  const { isModuleEnabled, canWriteModule } = useModules();
  const {
    currentRole,
    baseUser,
    activeProvince,
    activeCity,
    logout,
  } = useUser();

  const [internalCityOpen, setInternalCityOpen] = useState(false);

  const flags = cmsConfig.featureFlags;
  const submissionWritable = canWriteModule("propertySubmission");

  const handleOpenCity = () => {
    if (onOpenCityModal) {
      onOpenCityModal();
    } else {
      setInternalCityOpen(true);
    }
  };

  const handleLogout = async () => {
    if (!window.confirm("آیا مایل به خروج از حساب کاربری خود هستید؟")) return;
    await logout();
    router.push("/");
  };

  const isTransparentHeroHome = variant === "home" && !isScrolled;

  const pillBaseClass = isTransparentHeroHome
    ? "bg-slate-950/45 hover:bg-slate-950/70 border border-white/15 text-slate-100 hover:border-amber-300/45"
    : "border border-[var(--yk-border)] bg-[var(--yk-hover-surface)] hover:bg-[var(--yk-active-surface)] hover:border-[var(--yk-border-gold)] text-[var(--yk-ink-1)]";

  const publicNavItems = [
    { key: "explore" as const, href: "/explore", label: "کاوش", icon: MapPin },
    { key: "price-index" as const, href: "/price-index", label: "شاخص قیمت", icon: TrendingUp },
    { key: "agencies" as const, href: "/agencies", label: "دپارتمان‌ها", icon: Building2 },
    { key: "guide" as const, href: "/guide", label: "مجله", icon: BookOpen },
  ];

  const cmsNavItems = cmsConfig.header.navItems.filter((item) => {
    if (!item.enabled) return false;
    if (item.href === "/map" && !flags.enableMapAtlas) return false;
    if (item.href === "/app" && !flags.enableAppDownloadPromo) return false;
    if (item.href.includes("messenger-bots") && !flags.enableMessengerBots) return false;
    return true;
  });

  return (
    <>
      <header
        className={`w-full z-50 transition-all duration-300 ${
          variant === "home" ? "fixed top-0 inset-x-0" : "sticky top-0"
        } ${
          isTransparentHeroHome
            ? "bg-gradient-to-b from-slate-950/78 via-slate-950/38 to-transparent border-b border-white/[0.06]"
            : "yk-header-glass"
        }`}
      >
        {variant === "home" && <GlobalAnnouncementBar />}
        <div className="max-w-7xl mx-auto h-16 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
          {/* ==================== RIGHT: Brand & Primary Nav ==================== */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            {variant === "workspace" && (
              <Link
                href="/"
                className={`h-9 px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold transition-all shrink-0 ${pillBaseClass}`}
                title="بازگشت به صفحه اصلی سایت"
              >
                <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--yk-gold)" }} />
                <span className="hidden sm:inline">بازگشت</span>
              </Link>
            )}

            <Link href="/" className="flex items-center gap-2.5 group shrink-0">
              <div
                className="relative w-9 h-9 rounded-xl overflow-hidden border shadow-md shrink-0"
                style={{ borderColor: "var(--yk-border-gold)" }}
              >
                <Image
                  src={cmsConfig.header.logoUrl || "/logo.jpg"}
                  alt={cmsConfig.header.brandName || "یه خونه"}
                  fill
                  sizes="36px"
                  className="object-cover"
                />
              </div>
              <div className="hidden sm:flex flex-col leading-tight min-w-0">
                <span
                  className="text-sm font-black tracking-tight truncate text-white"
                >
                  {variant === "workspace" && workspaceTitle
                    ? workspaceTitle
                    : cmsConfig.header.brandName || "یه خونه"}
                </span>
                <span
                  className={`text-[10px] font-medium truncate ${
                    isTransparentHeroHome ? "text-amber-200/85" : ""
                  }`}
                  style={isTransparentHeroHome ? undefined : { color: "var(--yk-ink-3)" }}
                >
                  {variant === "workspace"
                    ? cmsConfig.header.brandName || "یه خونه"
                    : cmsConfig.header.brandTagline || "سامانه هوشمند مسکن"}
                </span>
              </div>
            </Link>

            {variant === "public" && (
              <nav
                aria-label="منوی بخش‌های عمومی"
                className="hidden md:flex items-center gap-1 mr-2"
              >
                {publicNavItems.map((nav) => {
                  const Icon = nav.icon;
                  const isActive = activeNav === nav.key;
                  return (
                    <Link
                      key={nav.key}
                      href={nav.href}
                      className="h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold transition-all whitespace-nowrap border"
                      style={
                        isActive
                          ? {
                              background: "var(--yk-gold-soft)",
                              borderColor: "var(--yk-border-gold)",
                              color: "var(--yk-gold)",
                            }
                          : {
                              background: "transparent",
                              borderColor: "transparent",
                              color: "var(--yk-ink-2)",
                            }
                      }
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{nav.label}</span>
                    </Link>
                  );
                })}
                {flags.enableMapAtlas && (
                  <Link
                    href="/map"
                    className="hidden lg:inline-flex h-9 px-3 rounded-xl items-center gap-1.5 text-xs font-bold transition-all whitespace-nowrap border"
                    style={{
                      background: "var(--yk-sapphire-soft)",
                      borderColor: "rgba(56, 189, 248, 0.28)",
                      color: "var(--yk-sapphire)",
                    }}
                  >
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>نقشه</span>
                  </Link>
                )}
              </nav>
            )}

            {variant === "home" && (
              <nav
                aria-label="منوی سریع"
                className="hidden lg:flex items-center gap-1.5 mr-2"
              >
                {cmsNavItems.slice(0, 3).map((navItem) => {
                  const isExternal =
                    navItem.openInNewTab || /^https?:\/\//i.test(navItem.href);
                  const cls = `${getVisibilityClass(navItem.visibility)} h-9 items-center gap-1.5 px-2.5 rounded-xl text-[11px] font-semibold transition-all whitespace-nowrap backdrop-blur-md ${pillBaseClass}`;
                  if (isExternal) {
                    return (
                      <a
                        key={navItem.id}
                        href={navItem.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={navItem.title || navItem.label}
                        className={cls}
                      >
                        {renderCmsNavIcon(navItem.icon, navItem.accent)}
                        <span>{navItem.label}</span>
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={navItem.id}
                      href={navItem.href}
                      title={navItem.title || navItem.label}
                      className={cls}
                    >
                      {renderCmsNavIcon(navItem.icon, navItem.accent)}
                      <span>{navItem.label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          {/* ==================== LEFT: Unified Actions & Logout ==================== */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Active City Selector */}
            <button
              type="button"
              onClick={handleOpenCity}
              title={`شهر فعال: ${activeProvince}، ${activeCity}`}
              className={`h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer backdrop-blur-md whitespace-nowrap ${pillBaseClass}`}
            >
              <MapPin
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: isTransparentHeroHome ? "#fbbf24" : "var(--yk-gold)" }}
              />
              <span className="max-w-[60px] sm:max-w-[110px] truncate">{activeCity}</span>
            </button>

            {/* Notification Bell (Logged in) */}
            {currentRole !== "guest" && <NotificationBell align="left" />}

            {/* Online Contract Room (Neshasst) */}
            {currentRole !== "guest" && isModuleEnabled("neshasst") && variant !== "workspace" && (
              <Link
                href="/neshasst"
                title="ورود به اتاق نشست آنلاین قرارداد"
                className="h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap border"
                style={{
                  background: "var(--yk-gold-soft)",
                  borderColor: "var(--yk-border-gold)",
                  color: isTransparentHeroHome ? "#fde68a" : "var(--yk-gold)",
                }}
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">اتاق نشست</span>
              </Link>
            )}

            {/* Profile / Login pill (or Admin Settings icon inside workspace) */}
            {variant === "workspace" ? (
              onOpenAdminSettings && (
                <button
                  type="button"
                  onClick={onOpenAdminSettings}
                  title="تنظیمات نشست مدیریت"
                  className={`h-9 px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${pillBaseClass}`}
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span className="hidden sm:inline">تنظیمات</span>
                </button>
              )
            ) : currentRole === "guest" ? (
              <Link
                href="/auth"
                title="ورود و ثبت‌نام"
                className={`h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap backdrop-blur-md ${pillBaseClass}`}
              >
                <User
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: isTransparentHeroHome ? "#fde68a" : "var(--yk-gold)" }}
                />
                <span className="sm:hidden">ورود</span>
                <span className="hidden sm:inline">ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <Link
                href="/profile"
                title="میز کار و پروفایل کاربری"
                className={`h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap backdrop-blur-md ${pillBaseClass}`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: "var(--yk-emerald)" }}
                />
                <span className="max-w-[60px] sm:max-w-[100px] truncate">
                  {baseUser?.fullName || "پروفایل"}
                </span>
                <span
                  className="hidden md:inline-block text-[10px] px-1.5 py-0.5 rounded-md font-bold"
                  style={{
                    background: "var(--yk-gold-soft)",
                    color: isTransparentHeroHome ? "#fde68a" : "var(--yk-gold)",
                  }}
                >
                  {ROLE_LABELS[currentRole] || "کاربر"}
                </span>
              </Link>
            )}

            {/* Primary Champagne Gold CTA */}
            {variant !== "workspace" && submissionWritable && (
              <Link
                href="/submit-property"
                className="yk-btn-gold h-9 inline-flex items-center gap-1.5 px-2.5 sm:px-4 rounded-xl text-[11px] sm:text-xs font-black whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {currentRole === "buyer"
                    ? cmsConfig.header.primaryCtaLabelBuyer
                    : cmsConfig.header.primaryCtaLabelDefault}
                </span>
                <span className="sm:hidden">ثبت</span>
              </Link>
            )}

            {/* Direct Logout Button in Navbar (Accessible Everywhere when Logged In) */}
            {currentRole !== "guest" && (
              <button
                type="button"
                onClick={handleLogout}
                title="خروج از حساب کاربری"
                aria-label="خروج از حساب کاربری"
                className="h-9 px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold transition-all cursor-pointer border border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 hover:border-rose-400/50 hover:text-rose-200 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {!onOpenCityModal && (
        <CityLocationModal
          isOpen={internalCityOpen}
          onClose={() => setInternalCityOpen(false)}
        />
      )}
    </>
  );
}
