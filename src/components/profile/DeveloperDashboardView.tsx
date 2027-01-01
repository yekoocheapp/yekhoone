"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { UndoDeleteToast, type PendingUndoItem } from "@/components/UndoDeleteToast";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import BrandLogoUploader from "@/components/BrandLogoUploader";
import MultiOfficePhoneInput from "@/components/MultiOfficePhoneInput";
import VerifiedBadge from "@/components/VerifiedBadge";
import DashboardSidebarShell, { type DashboardNavGroup } from "@/components/profile/DashboardSidebarShell";
import UserReportsAndAppealsPanel from "@/components/profile/UserReportsAndAppealsPanel";
import ProfileNeshasstPanel from "@/components/profile/ProfileNeshasstPanel";
import AccountManagementSections from "@/components/profile/AccountManagementSections";
import { useModules } from "@/context/ModulesContext";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import {
  HardHat,
  Building2,
  PlusCircle,
  MessageSquare,
  Radio,
  BarChart3,
  Bookmark,
  ShieldCheck,
  Briefcase,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  ExternalLink,
  Share2,
  Clock,
  MapPin,
  Maximize2,
  Award,
  Settings,
  Layers,
  Edit3,
  Video,
  LifeBuoy
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import MessengerAlertsPanel from "@/components/MessengerAlertsPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";

export type DeveloperTab =
  | "projects"
  | "portfolio"
  | "chat"
  | "alerts"
  | "analytics"
  | "favorites"
  | "legal"
  | "neshasst"
  | "support";

interface PortfolioProject {
  id: string;
  title: string;
  district: string;
  unitsCount: number;
  status: "completed" | "ongoing";
  progressPercent: number;
  deliveryYear: string;
  style: string;
}

interface DeveloperListing {
  id: number;
  title: string;
  district: string;
  type: string;
  propertyType: string;
  meters: number;
  bedrooms: number;
  createdAt?: string;
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
  images?: string[];
  viewsCount?: number;
  favoritesCount?: number;
}

interface DeveloperDashboardViewProps {
  initialTab?: DeveloperTab;
  onOpenSettings?: () => void;
}

export default function DeveloperDashboardView({
  initialTab = "projects",
  onOpenSettings
}: DeveloperDashboardViewProps = {}) {
  const { buyerProfile } = useUser();
  const { confirm } = useDialog();
  const { isModuleEnabled } = useModules();
  const neshasstEnabled = isModuleEnabled("neshasst");
  const liveChatEnabled = isModuleEnabled("liveChat");
  const favoritesEnabled = isModuleEnabled("favorites");
  const botsEnabled = isModuleEnabled("messengerBots");
  const [activeTab, setActiveTab] = useState<DeveloperTab>(initialTab);
  const effectiveTab: DeveloperTab =
    (activeTab === "chat" && !liveChatEnabled) ||
    (activeTab === "favorites" && !favoritesEnabled) ||
    (activeTab === "alerts" && !botsEnabled) ||
    (activeTab === "neshasst" && !neshasstEnabled)
      ? "projects"
      : activeTab;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingUndoDelete, setPendingUndoDelete] = useState<PendingUndoItem | null>(null);
  const [shareProperty, setShareProperty] = useState<ShareableProperty | null>(null);

  // Corporate Profile State
  const [companyName, setCompanyName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [legalEntityType, setLegalEntityType] = useState("شرکت ساختمانی و انبوه‌سازی");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [ceoName, setCeoName] = useState("");
  const [constructionLicense, setConstructionLicense] = useState("");
  const [grade, setGrade] = useState("پایه ۱ انبوه‌سازی");
  const [officePhone, setOfficePhone] = useState("");
  const [officeAddress, setOfficeAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [completedUnitsCount, setCompletedUnitsCount] = useState(0);
  const [yearsExperience, setYearsExperience] = useState(0);
  const [aboutCompany, setAboutCompany] = useState("");
  const [isVerifiedDeveloper, setIsVerifiedDeveloper] = useState(false);

  // Portfolio & Listings
  const [portfolioProjects, setPortfolioProjects] = useState<PortfolioProject[]>([]);
  const [listings, setListings] = useState<DeveloperListing[]>([]);

  // New Portfolio Project Form
  const [newProjTitle, setNewProjTitle] = useState("");
  const [newProjDistrict, setNewProjDistrict] = useState("سعادت‌آباد");
  const [newProjUnits, setNewProjUnits] = useState("24");
  const [newProjStatus, setNewProjStatus] = useState<"completed" | "ongoing">("ongoing");
  const [newProjProgress, setNewProjProgress] = useState("65");
  const [newProjYear, setNewProjYear] = useState("۱۴۰۶");
  const [newProjStyle, setNewProjStyle] = useState("مدرن / برج‌باغ");

  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const undoSeqRef = React.useRef(0);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab) setActiveTab(initialTab);
  }

  const loadDeveloperData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch("/api/profile/developer");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        const dp = data.developerProfile;
        if (dp) {
          setCompanyName(dp.companyName || "");
          setLogo(dp.logo || null);
          setLegalEntityType(dp.legalEntityType || "شرکت ساختمانی و انبوه‌سازی");
          setRegistrationNumber(dp.registrationNumber || "");
          setNationalId(dp.nationalId || "");
          setCeoName(dp.ceoName || "");
          setConstructionLicense(dp.constructionLicense || "");
          setGrade(dp.grade || "پایه ۱ انبوه‌سازی");
          setOfficePhone(dp.officePhone || "");
          setOfficeAddress(dp.officeAddress || "");
          setWebsite(dp.website || "");
          setCompletedUnitsCount(Number(dp.completedUnitsCount) || 0);
          setYearsExperience(Number(dp.yearsExperience) || 0);
          setAboutCompany(dp.aboutCompany || "");
          setIsVerifiedDeveloper(Boolean(dp.isVerifiedDeveloper));
          setPortfolioProjects(Array.isArray(dp.portfolioProjects) ? dp.portfolioProjects : []);
        }
        setListings(Array.isArray(data.properties) ? data.properties : []);
      }
    } catch {
      setErrorMsg("خطا در دریافت اطلاعات پنل سازنده و انبوه‌ساز.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDeveloperData(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDeveloperData]);

  const persistProfile = async (overridePortfolio?: PortfolioProject[]) => {
    setSaving(true);
    setErrorMsg(null);
    setSaveSuccess(null);
    try {
      const res = await fetch("/api/profile/developer", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          logo,
          legalEntityType,
          registrationNumber,
          nationalId,
          ceoName,
          constructionLicense,
          grade,
          officePhone,
          officeAddress,
          website,
          completedUnitsCount,
          yearsExperience,
          aboutCompany,
          portfolioProjects: overridePortfolio ?? portfolioProjects
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "خطا در ذخیره اطلاعات شرکت سازنده.");
        return false;
      }
      setSaveSuccess(data.message || "اطلاعات با موفقیت ذخیره شد.");
      setTimeout(() => setSaveSuccess(null), 3500);
      return true;
    } catch {
      setErrorMsg("خطا در برقراری ارتباط با سرور.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeveloperLogoChange = async (nextLogo: string | null) => {
    setLogo(nextLogo);
    const res = await fetch("/api/profile/developer", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyName: companyName || undefined, logo: nextLogo })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "خطا در ذخیره لوگوی شرکت سازنده");
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("yekhoone:brand-logo-updated", {
          detail: { role: "developer", logo: nextLogo }
        })
      );
    }
  };

  useEffect(() => {
    const onLogoUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ role?: string; logo?: string | null }>).detail;
      if (detail?.role === "developer") {
        setLogo(detail.logo ?? null);
      }
    };
    window.addEventListener("yekhoone:brand-logo-updated", onLogoUpdated);
    return () => window.removeEventListener("yekhoone:brand-logo-updated", onLogoUpdated);
  }, []);

  const handleAddPortfolioProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjTitle.trim()) return;
    const item: PortfolioProject = {
      id: `devproj_${Date.now().toString(36)}`,
      title: newProjTitle.trim(),
      district: newProjDistrict.trim() || "تهران",
      unitsCount: Math.max(1, Number(newProjUnits) || 1),
      status: newProjStatus,
      progressPercent:
        newProjStatus === "completed"
          ? 100
          : Math.min(99, Math.max(0, Number(newProjProgress) || 0)),
      deliveryYear: newProjYear.trim() || "۱۴۰۶",
      style: newProjStyle.trim() || "مدرن"
    };
    const nextList = [item, ...portfolioProjects];
    setPortfolioProjects(nextList);
    setNewProjTitle("");
    await persistProfile(nextList);
  };

  const handleDeletePortfolioProject = async (id: string) => {
    const target = portfolioProjects.find((p) => p.id === id);
    if (!target) return;
    const ok = await confirm({
      title: "حذف پروژه از رزومه",
      message: `آیا از حذف پروژه «${target.title}» از رزومه شرکت اطمینان دارید؟`,
      confirmLabel: "بله، حذف شود",
      tone: "danger",
    });
    if (!ok) return;
    const prevList = [...portfolioProjects];
    const nextList = portfolioProjects.filter((p) => p.id !== id);
    setPortfolioProjects(nextList);

    undoSeqRef.current += 1;
    setPendingUndoDelete({
      id: `dev-proj-${id}-${undoSeqRef.current}`,
      label: `حذف پروژه «${target.title}»`,
      sublabel: "تا ۵ ثانیه فرصت بازگشت دارید...",
      durationMs: 5000,
      onUndo: () => {
        setPortfolioProjects(prevList);
      },
      onCommit: async () => {
        await persistProfile(nextList);
      }
    });
  };

  if (loading) {
    return (
      <div className="p-16 text-center rounded-3xl bg-slate-900/50 border border-slate-800 space-y-3">
        <RefreshCw className="w-8 h-8 text-teal-400 animate-spin mx-auto" />
        <p className="text-xs font-bold text-slate-400">در حال بارگذاری میز کار سازنده و انبوه‌ساز...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Corporate Brand Summary Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-l from-teal-950/40 via-slate-900 to-slate-950 border border-teal-500/30 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-teal-500/15 border border-teal-500/40 text-teal-300 flex items-center justify-center shrink-0 overflow-hidden">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={companyName || "لوگوی شرکت سازنده"}
                className="w-full h-full object-cover"
              />
            ) : (
              <HardHat className="w-7 h-7" />
            )}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-white truncate">
                {companyName || "شرکت سازنده و انبوه‌ساز"}
              </h2>
              {isVerifiedDeveloper && (
                <VerifiedBadge
                  size="md"
                  title="شرکت سازنده تأییدشده رسمی توسط سوپر ادمین"
                />
              )}
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-teal-500/15 text-teal-300 border border-teal-500/35">
                {grade}
              </span>
              {isVerifiedDeveloper && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1D9BF0]/15 text-sky-300 border border-[#1D9BF0]/35">
                  <VerifiedBadge size="xs" />
                  <span>سازنده تاییدشده</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {legalEntityType}
              {ceoName ? ` • مدیرعامل: ${ceoName}` : ""}
              {registrationNumber ? ` • شماره ثبت: ${registrationNumber}` : ""}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 shrink-0">
          <div className="px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
            <div className="text-base sm:text-lg font-black text-white">
              {formatPersianNumber(listings.length)}
            </div>
            <div className="text-[10px] text-slate-400">آگهی / پروژه فعال</div>
          </div>
          <div className="px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
            <div className="text-base sm:text-lg font-black text-teal-400">
              {formatPersianNumber(portfolioProjects.length)}
            </div>
            <div className="text-[10px] text-slate-400">پروژه رزومه</div>
          </div>
          <div className="px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
            <div className="text-base sm:text-lg font-black text-amber-400">
              {formatPersianNumber(completedUnitsCount)}
            </div>
            <div className="text-[10px] text-slate-400">واحد تحویل‌شده</div>
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {saveSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Left-Side Sidebar Navigation + Main Canvas */}
      <DashboardSidebarShell
        groups={(
          [
            {
              id: "workspace",
              title: "میز کار سازنده",
              items: [
                { id: "projects", label: "پروژه‌ها و فایل‌های فروش", icon: Building2 },
                { id: "portfolio", label: "پورتفولیو و رزومه ساخت", icon: Layers },
                ...(favoritesEnabled
                  ? [
                      {
                        id: "favorites",
                        label: "نشان‌شده‌ها",
                        icon: Bookmark,
                        badge: buyerProfile.favoritePropertyIds.length,
                        iconClassName: "text-amber-400",
                      },
                    ]
                  : []),
                { id: "analytics", label: "آمار بازدید", icon: BarChart3 },
              ],
            },
            {
              id: "comms",
              title: "ارتباطات و نشست",
              items: [
                ...(liveChatEnabled ? [{ id: "chat", label: "گفتگوها و چت", icon: MessageSquare }] : []),
                ...(neshasstEnabled
                  ? [
                      {
                        id: "neshasst",
                        label: "اتاق نشست",
                        icon: Video,
                        iconClassName: "text-amber-400",
                      },
                    ]
                  : []),
                ...(botsEnabled
                  ? [
                      {
                        id: "alerts",
                        label: "ربات‌های پیام‌رسان",
                        icon: Radio,
                        iconClassName: "text-[#38bdf8]",
                      },
                    ]
                  : []),
              ],
            },
            {
              id: "account",
              title: "حساب کاربری و پشتیبانی",
              items: [
                { id: "legal", label: "تنظیمات و هویت", icon: Settings },
                {
                  id: "support",
                  label: "پشتیبانی و رسیدگی به شکایات",
                  icon: LifeBuoy,
                  iconClassName: "text-[#38bdf8]",
                },
              ],
            },
          ] as DashboardNavGroup[]
        )}
        activeId={effectiveTab}
        onSelect={(id) => setActiveTab(id as DeveloperTab)}
        accent="teal"
      >

      {/* TAB 1: Active Projects & Listings */}
      {activeTab === "projects" && (
        <div className="space-y-5 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-white">پروژه‌های پیش‌فروش، فروش و مشارکت فعال</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                فایل‌هایی که با برند حقوقی «{companyName || "شرکت شما"}» در سامانه یه خونه منتشر شده‌اند.
              </p>
            </div>
            <Link
              href="/submit-property"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-l from-teal-500 to-emerald-500 hover:from-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-teal-500/20 self-start sm:self-auto"
            >
              <PlusCircle className="w-4 h-4" />
              <span>ثبت پروژه یا واحد جدید</span>
            </Link>
          </div>

          {listings.length === 0 ? (
            <div className="text-center py-14 px-6 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-3">
              <Building2 className="w-10 h-10 text-teal-400/70 mx-auto" />
              <h4 className="text-sm font-black text-white">هنوز پروژه یا واحدی ثبت نکرده‌اید</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                اولین پروژه پیش‌فروش، واحد آماده تحویل یا پیشنهاد مشارکت در ساخت خود را ثبت کنید تا با بج اختصاصی «سازنده و انبوه‌ساز» نمایش داده شود.
              </p>
              <Link
                href="/submit-property"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs"
              >
                <PlusCircle className="w-4 h-4" />
                <span>ثبت اولین پروژه</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map((prop) => {
                const cover = prop.images?.[0] || "/property-default-cover.svg";
                return (
                  <div
                    key={prop.id}
                    className="rounded-3xl bg-slate-900/70 border border-slate-800 hover:border-teal-500/40 overflow-hidden flex flex-col justify-between transition-all group"
                  >
                    <div className="relative h-44 w-full bg-slate-950 overflow-hidden">
                      <Image
                        src={cover}
                        alt={prop.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 pointer-events-none">
                        <span className="px-2.5 py-1 rounded-xl bg-slate-950/85 text-[11px] font-bold text-teal-300 border border-teal-500/30 truncate">
                          {prop.district}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-teal-500 text-slate-950 text-[10px] font-black shrink-0">
                          {prop.type === "partnership"
                            ? "مشارکت"
                            : prop.type === "barter"
                            ? "تهاتر"
                            : prop.type === "rent"
                            ? "رهن و اجاره"
                            : "فروش / پیش‌فروش"}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-teal-300 transition-colors">
                          {prop.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-1.5">
                          <span className="flex items-center gap-1">
                            <Maximize2 className="w-3.5 h-3.5 text-teal-400" />
                            <span>{formatPersianNumber(prop.meters)} متر</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-500" />
                            <span>{prop.district}</span>
                          </span>
                          <span className="flex items-center gap-1 text-slate-500">
                            <Clock className="w-3 h-3" />
                            <span>{formatRelativePostedTime(prop.createdAt)}</span>
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-amber-400 truncate">
                          {prop.totalPrice
                            ? `${formatPersianNumber(prop.totalPrice)} تومان`
                            : "توافقی"}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setShareProperty({
                                id: prop.id,
                                title: prop.title,
                                district: prop.district,
                                priceLabel: prop.totalPrice
                                  ? `${formatPersianNumber(prop.totalPrice)} تومان`
                                  : "توافقی"
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 text-[11px] font-bold transition-colors cursor-pointer"
                            title="اشتراک‌گذاری آگهی"
                          >
                            <Share2 className="w-3 h-3" />
                            <span>اشتراک</span>
                          </button>
                          <Link
                            href={`/property/${prop.id}/edit`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[11px] font-bold transition-colors"
                            title="ویرایش کامل آگهی"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>ویرایش</span>
                          </Link>
                          <Link
                            href={`/property/${prop.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-teal-500 hover:text-slate-950 text-slate-200 text-[11px] font-bold transition-colors"
                          >
                            <span>مشاهده</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Construction Portfolio & Resume */}
      {activeTab === "portfolio" && (
        <div className="space-y-6 animate-fadeIn">
          <form
            onSubmit={handleAddPortfolioProject}
            className="p-5 sm:p-6 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-4"
          >
            <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-teal-400" />
              <span>افزودن پروژه به پورتفولیو و رزومه ساخت</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="نام پروژه (مثلاً: برج‌باغ رز نیاوران)"
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
              <input
                type="text"
                placeholder="محله / منطقه"
                value={newProjDistrict}
                onChange={(e) => setNewProjDistrict(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
              <input
                type="number"
                min="1"
                placeholder="تعداد کل واحدها"
                value={newProjUnits}
                onChange={(e) => setNewProjUnits(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
              <select
                value={newProjStatus}
                onChange={(e) => setNewProjStatus(e.target.value as "completed" | "ongoing")}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              >
                <option value="ongoing">در حال ساخت (پیش‌فروش)</option>
                <option value="completed">تکمیل و تحویل‌شده</option>
              </select>
              {newProjStatus === "ongoing" && (
                <input
                  type="number"
                  min="0"
                  max="99"
                  placeholder="درصد پیشرفت فیزیکی (۰ تا ۹۹)"
                  value={newProjProgress}
                  onChange={(e) => setNewProjProgress(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
                />
              )}
              <input
                type="text"
                placeholder="سال تحویل (مثلاً ۱۴۰۶)"
                value={newProjYear}
                onChange={(e) => setNewProjYear(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
              <input
                type="text"
                placeholder="سبک معماری (مدرن، کلاسیک، نئوکلاسیک)"
                value={newProjStyle}
                onChange={(e) => setNewProjStyle(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>افزودن به رزومه شرکت</span>
            </button>
          </form>

          {portfolioProjects.length === 0 ? (
            <div className="p-10 text-center rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-400">
              هنوز پروژه‌ای در رزومه ساخت ثبت نشده است. ثبت پروژه‌های قبلی و در حال ساخت اعتماد مالکین کلنگی و خریداران پیش‌فروش را چند برابر می‌کند.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {portfolioProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-white truncate">{proj.title}</h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {proj.district} • {proj.style}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeletePortfolioProject(proj.id)}
                      className="p-1.5 rounded-lg bg-slate-950 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-slate-800 cursor-pointer shrink-0"
                      title="حذف پروژه"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        {proj.status === "completed" ? "تحویل‌شده" : "پیشرفت فیزیکی"}
                      </span>
                      <span className="font-black text-teal-400">
                        {formatPersianNumber(proj.progressPercent)}٪
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                      <div
                        className="h-full bg-gradient-to-l from-teal-400 to-emerald-500 rounded-full"
                        style={{ width: `${proj.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800/80">
                    <span>تعداد واحد: {formatPersianNumber(proj.unitsCount)}</span>
                    <span>تحویل: {proj.deliveryYear}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Chat Inbox */}
      {effectiveTab === "chat" && liveChatEnabled && <ChatInboxPanel />}

      {/* TAB: Messenger Bots & Alerts */}
      {activeTab === "alerts" && <MessengerAlertsPanel />}

      {/* TAB 4: Views Analytics */}
      {activeTab === "analytics" && <ViewsAnalyticsPanel />}

      {/* TAB 5: Bookmarks */}
      {activeTab === "favorites" && <BookmarkedPropertiesPanel />}

      {/* TAB: Neshasst Sessions */}
      {effectiveTab === "neshasst" && neshasstEnabled && <ProfileNeshasstPanel />}

      {/* TAB: Support & Appeals */}
      {activeTab === "support" && <UserReportsAndAppealsPanel />}

      {/* TAB 6: Corporate Legal Identity & License */}
      {activeTab === "legal" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await persistProfile();
          }}
          className="p-5 sm:p-7 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-5 animate-fadeIn"
        >
          <div className="border-b border-slate-800 pb-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-teal-400" />
              <span>اطلاعات حقوقی، پروانه انبوه‌سازی و معرفی برند سازنده</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              این اطلاعات جهت احراز هویت شرکتی و نمایش اعتبار حرفه‌ای شما به خریداران و مالکین کلنگی استفاده می‌شود.
            </p>
          </div>

          <BrandLogoUploader
            value={logo}
            onChange={handleDeveloperLogoChange}
            label="لوگوی رسمی شرکت سازنده / هلدینگ انبوه‌سازی"
            helperText="لوگوی شرکت در کارت برند و پروفایل سازمانی نمایش داده می‌شود؛ پس از انتخاب امکان برش مربعی و بهینه‌سازی هوشمند دارد."
            accent="teal"
            fallbackIcon="developer"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">نام شرکت / گروه ساختمانی *</label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">نوع شخصیت حقوقی</label>
              <select
                value={legalEntityType}
                onChange={(e) => setLegalEntityType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              >
                <option value="شرکت ساختمانی و انبوه‌سازی">شرکت سهامی / مسئولیت محدود</option>
                <option value="هلدینگ عمرانی">هلدینگ ساختمانی و عمرانی</option>
                <option value="تعاونی مسکن">تعاونی مسکن</option>
                <option value="گروه معماری و ساخت">گروه معماری و ساخت</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رتبه / پایه انبوه‌سازی</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              >
                <option value="انبوه‌ساز ممتاز">انبوه‌ساز ممتاز</option>
                <option value="پایه ۱ انبوه‌سازی">پایه ۱ انبوه‌سازی</option>
                <option value="پایه ۲ انبوه‌سازی">پایه ۲ انبوه‌سازی</option>
                <option value="پایه ۳ / سازنده حرفه‌ای">پایه ۳ / سازنده حرفه‌ای</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">نام مدیرعامل / سازنده اصلی</label>
              <input
                type="text"
                value={ceoName}
                onChange={(e) => setCeoName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">شماره ثبت شرکت</label>
              <input
                type="text"
                dir="ltr"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white text-left focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">شناسه ملی شرکت / کد ملی مدیرعامل</label>
              <input
                type="text"
                dir="ltr"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white text-left focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">شماره پروانه انبوه‌سازی / نظام مهندسی</label>
              <input
                type="text"
                dir="ltr"
                value={constructionLicense}
                onChange={(e) => setConstructionLicense(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white text-left focus:border-teal-500 outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <MultiOfficePhoneInput
                accent="teal"
                label="شماره‌های تلفن ثابت دفتر فروش مرکزی"
                value={officePhone}
                onChange={setOfficePhone}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تعداد واحدهای تحویل‌شده</label>
              <input
                type="number"
                min="0"
                value={completedUnitsCount}
                onChange={(e) => setCompletedUnitsCount(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">سابقه فعالیت (سال)</label>
              <input
                type="number"
                min="0"
                value={yearsExperience}
                onChange={(e) => setYearsExperience(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">آدرس دفتر مرکزی / دفتر فروش</label>
              <input
                type="text"
                value={officeAddress}
                onChange={(e) => setOfficeAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">معرفی برند و استانداردهای ساخت شرکت</label>
            <textarea
              rows={3}
              value={aboutCompany}
              onChange={(e) => setAboutCompany(e.target.value)}
              placeholder="توضیحات درباره سوابق ساخت، متریال مصرفی، گارانتی سازه و شرایط پیش‌فروش یا مشارکت..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-teal-500 outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-l from-teal-500 to-emerald-500 hover:from-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-teal-500/20 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "در حال ذخیره..." : "ذخیره اطلاعات حقوقی سازنده"}</span>
            </button>
          </div>
        </form>
      )}
      {activeTab === "legal" && (
        <div className="max-w-3xl">
          <AccountManagementSections />
        </div>
      )}
      </DashboardSidebarShell>

      <UndoDeleteToast
        item={pendingUndoDelete}
        onClear={() => setPendingUndoDelete(null)}
      />

      <PropertyShareModal
        property={shareProperty}
        onClose={() => setShareProperty(null)}
      />
    </div>
  );
}
