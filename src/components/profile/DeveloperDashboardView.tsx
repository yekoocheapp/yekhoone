"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { UndoDeleteToast, type PendingUndoItem } from "@/components/UndoDeleteToast";
import PropertyShareModal, { type ShareableProperty } from "@/components/PropertyShareModal";
import BrandLogoUploader from "@/components/BrandLogoUploader";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useModules } from "@/context/ModulesContext";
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
  Edit3
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";
import ChatInboxPanel from "@/components/profile/ChatInboxPanel";
import MessengerAlertsPanel from "@/components/MessengerAlertsPanel";
import ViewsAnalyticsPanel from "@/components/profile/ViewsAnalyticsPanel";
import BookmarkedPropertiesPanel from "@/components/profile/BookmarkedPropertiesPanel";
import WorkspaceShell, { type WorkspaceIdentity, type WorkspaceNavGroup } from "@/components/ui/WorkspaceShell";
import YkStatCard from "@/components/ui/YkStatCard";
import YkWorkspaceToolbar from "@/components/ui/YkWorkspaceToolbar";
import YkManagedPropertyCard from "@/components/ui/YkManagedPropertyCard";

export type DeveloperTab =
  | "projects"
  | "portfolio"
  | "chat"
  | "alerts"
  | "analytics"
  | "favorites"
  | "legal";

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
  identity?: WorkspaceIdentity;
}

export default function DeveloperDashboardView({
  initialTab = "projects",
  onOpenSettings,
  identity
}: DeveloperDashboardViewProps = {}) {
  const { isModuleEnabled } = useModules();
  const liveChatEnabled = isModuleEnabled("liveChat");
  const favoritesEnabled = isModuleEnabled("favorites");
  const botsEnabled = isModuleEnabled("messengerBots");
  const [activeTab, setActiveTab] = useState<DeveloperTab>(initialTab);
  const effectiveTab: DeveloperTab =
    (activeTab === "chat" && !liveChatEnabled) ||
    (activeTab === "favorites" && !favoritesEnabled) ||
    (activeTab === "alerts" && !botsEnabled)
      ? "projects"
      : activeTab;
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dealFilter, setDealFilter] = useState("all");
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

  const handleDeletePortfolioProject = (id: string) => {
    const target = portfolioProjects.find((p) => p.id === id);
    if (!target) return;
    if (!window.confirm(`آیا از حذف پروژه «${target.title}» از رزومه شرکت اطمینان دارید؟`)) return;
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

  const navGroups: WorkspaceNavGroup[] = [
    {
      id: "projects",
      title: "مدیریت پروژه‌ها",
      items: [
        { id: "projects", label: "پروژه‌ها و فایل‌ها", icon: <Building2 className="w-4 h-4" />, badge: listings.length, badgeTone: "gold" },
        { id: "portfolio", label: "رزومه و پورتفولیو", icon: <Layers className="w-4 h-4" />, badge: portfolioProjects.length, badgeTone: "emerald" },
        ...(favoritesEnabled
          ? [{ id: "favorites", label: "نشان‌شده‌ها", icon: <Bookmark className="w-4 h-4" /> }]
          : []),
      ],
    },
    {
      id: "comms",
      title: "ارتباطات",
      items: [
        ...(liveChatEnabled
          ? [{ id: "chat", label: "گفتگوها و چت", icon: <MessageSquare className="w-4 h-4" /> }]
          : []),
        ...(botsEnabled
          ? [{ id: "alerts", label: "ربات‌ها و گوش‌به‌زنگ", icon: <Radio className="w-4 h-4" /> }]
          : []),
      ],
    },
    {
      id: "insights",
      title: "تحلیل و هویت",
      items: [
        { id: "analytics", label: "آمار بازدید", icon: <BarChart3 className="w-4 h-4" /> },
        { id: "legal", label: "هویت حقوقی و پروانه", icon: <Award className="w-4 h-4" /> },
      ],
    },
  ];

  const filteredListings = listings.filter((prop) => {
    if (dealFilter !== "all" && prop.type !== dealFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        prop.title.toLowerCase().includes(q) ||
        prop.district.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <WorkspaceShell
      identity={identity}
      groups={navGroups}
      activeId={effectiveTab}
      onSelect={(id) => setActiveTab(id as DeveloperTab)}
      mobileQuickIds={["projects", "portfolio", "chat", "analytics"]}
    >
      {/* Unified 4-Card KPI Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <YkStatCard
          label="پروژه و فایل فعال"
          value={formatPersianNumber(listings.length)}
          hint={companyName || "منتشرشده با برند حقوقی"}
          icon={<Building2 className="w-4 h-4" />}
          accent="gold"
          sparkline={[2, 4, 3, 5, Math.max(listings.length, 1)]}
        />
        <YkStatCard
          label="پروژه‌های رزومه ساخت"
          value={formatPersianNumber(portfolioProjects.length)}
          hint={grade}
          icon={<Layers className="w-4 h-4" />}
          accent="emerald"
        />
        <YkStatCard
          label="واحدهای تحویل‌شده"
          value={formatPersianNumber(completedUnitsCount)}
          hint={yearsExperience > 0 ? `${formatPersianNumber(yearsExperience)} سال سابقه` : "ثبت در پرونده شرکت"}
          icon={<HardHat className="w-4 h-4" />}
          accent="sapphire"
        />
        <YkStatCard
          label="وضعیت تأیید حقوقی"
          value={isVerifiedDeveloper ? "تأیید رسمی" : "در بررسی"}
          hint={registrationNumber ? `ثبت: ${registrationNumber}` : "پروانه انبوه‌سازی"}
          icon={<ShieldCheck className="w-4 h-4" />}
          accent={isVerifiedDeveloper ? "emerald" : "gold"}
          trendLabel={isVerifiedDeveloper ? "فعال" : "تکمیل مدارک"}
          onClick={() => setActiveTab("legal")}
        />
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

      {/* TAB 1: Active Projects & Listings */}
      {effectiveTab === "projects" && (
        <div className="space-y-4 animate-fadeIn">
          <YkWorkspaceToolbar
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="جستجو در پروژه‌ها یا محله..."
            filters={[
              { id: "all", label: "همه", count: listings.length },
              { id: "sale", label: "فروش / پیش‌فروش" },
              { id: "partnership", label: "مشارکت" },
              { id: "barter", label: "تهاتر" },
            ]}
            activeFilterId={dealFilter}
            onFilterChange={setDealFilter}
            primaryAction={{
              label: "ثبت پروژه یا واحد جدید",
              href: "/submit-property",
              icon: <PlusCircle className="w-4 h-4" />,
            }}
          />

          {filteredListings.length === 0 ? (
            <div className="yk-glass-1 text-center py-14 px-6 rounded-3xl border border-dashed space-y-3" style={{ borderColor: "var(--yk-border-strong)" }}>
              <Building2 className="w-10 h-10 mx-auto" style={{ color: "var(--yk-gold)" }} />
              <h4 className="text-sm font-black" style={{ color: "var(--yk-ink-1)" }}>
                {listings.length === 0
                  ? "هنوز پروژه یا واحدی ثبت نکرده‌اید"
                  : "پروژه‌ای مطابق فیلتر انتخابی یافت نشد"}
              </h4>
              <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: "var(--yk-ink-3)" }}>
                اولین پروژه پیش‌فروش، واحد آماده تحویل یا پیشنهاد مشارکت در ساخت خود را ثبت کنید تا با نشان رسمی «سازنده و انبوه‌ساز» نمایش داده شود.
              </p>
              <Link
                href="/submit-property"
                className="yk-btn-gold inline-flex items-center gap-2 px-5 h-10 rounded-xl text-xs font-black"
              >
                <PlusCircle className="w-4 h-4" />
                <span>ثبت اولین پروژه</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredListings.map((prop) => {
                const cover = prop.images?.[0] || "/property-default-cover.svg";
                const dealTone =
                  prop.type === "partnership"
                    ? "emerald"
                    : prop.type === "barter"
                    ? "sapphire"
                    : "gold";
                const dealBadge =
                  prop.type === "partnership"
                    ? "مشارکت"
                    : prop.type === "barter"
                    ? "تهاتر"
                    : prop.type === "rent"
                    ? "رهن و اجاره"
                    : "فروش / پیش‌فروش";
                return (
                  <YkManagedPropertyCard
                    key={prop.id}
                    id={prop.id}
                    href={`/property/${prop.id}`}
                    editHref={`/property/${prop.id}/edit`}
                    title={prop.title}
                    imageSrc={cover}
                    dealBadge={dealBadge}
                    dealTone={dealTone}
                    district={prop.district}
                    metaLine={`${formatPersianNumber(prop.meters)} متر • ${formatPersianNumber(prop.bedrooms || 0)} خواب`}
                    priceLabel={
                      prop.totalPrice
                        ? formatPersianNumber(prop.totalPrice)
                        : "توافقی"
                    }
                    priceUnit={prop.totalPrice ? "تومان" : undefined}
                    postedTime={formatRelativePostedTime(prop.createdAt)}
                    onShare={() =>
                      setShareProperty({
                        id: prop.id,
                        title: prop.title,
                        district: prop.district,
                        priceLabel: prop.totalPrice
                          ? `${formatPersianNumber(prop.totalPrice)} تومان`
                          : "توافقی"
                      })
                    }
                  />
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

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تلفن دفتر فروش مرکزی</label>
              <input
                type="text"
                dir="ltr"
                value={officePhone}
                onChange={(e) => setOfficePhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white text-left focus:border-teal-500 outline-none"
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
              className="yk-btn-gold inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-xs sm:text-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "در حال ذخیره..." : "ذخیره اطلاعات حقوقی سازنده"}</span>
            </button>
          </div>
        </form>
      )}

      <UndoDeleteToast
        item={pendingUndoDelete}
        onClear={() => setPendingUndoDelete(null)}
      />

      <PropertyShareModal
        property={shareProperty}
        onClose={() => setShareProperty(null)}
      />
    </WorkspaceShell>
  );
}
