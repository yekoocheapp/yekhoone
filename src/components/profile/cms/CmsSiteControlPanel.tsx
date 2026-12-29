"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  History,
  ImagePlus,
  Layers,
  Lock,
  Megaphone,
  Menu,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { IRAN_PROVINCES, getProvinceHeroImage } from "@/data/iranLocations";
import { useCmsConfig } from "@/context/CmsConfigContext";
import {
  ADMIN_ROLE_META,
  type AdminPermission,
  type AdminRole,
  type CmsConfigSectionKey,
  canEditCmsSection,
  canPublishCmsSections,
} from "@/lib/cms/permissions";
import {
  type AnnouncementTheme,
  CMS_SECTION_LABELS,
  type CmsFooterLinkItem,
  type CmsHeaderNavItem,
  DEFAULT_SITE_CONFIG,
  FEATURE_FLAG_DESCRIPTORS,
  type FooterLinkAccent,
  type HeaderNavAccent,
  type HeaderNavIcon,
  type HeaderNavVisibility,
  type SiteConfigData,
  computeChangedSections,
} from "@/lib/cms/siteConfigSchema";
import CmsLivePreviewModal from "./CmsLivePreviewModal";

type CmsSubTab =
  | "hero"
  | "navigation"
  | "announcement"
  | "flags"
  | "maintenance"
  | "seo"
  | "history";

interface CmsVersionSummary {
  id: string;
  versionNumber: number;
  status: string;
  changeNote: string | null;
  changedSections: CmsConfigSectionKey[];
  authorId: string | null;
  authorName: string;
  authorAdminRole: string;
  scheduledFor: string | null;
  publishedAt: string | null;
  createdAt: string;
  data: SiteConfigData;
}

interface CmsMediaAssetItem {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  altText: string | null;
  category: string;
  uploadedByName: string;
  createdAt: string;
}

interface CmsAdminStatePayload {
  caller?: {
    id: string;
    fullName: string;
    adminRole: AdminRole;
    permissions: AdminPermission[];
  };
  publishedVersion: CmsVersionSummary | null;
  draftVersion: CmsVersionSummary | null;
  scheduledVersion: CmsVersionSummary | null;
  scheduledPublishAt: string | null;
  publishedConfig: SiteConfigData;
  draftConfig: SiteConfigData;
  versions: CmsVersionSummary[];
  mediaAssets: CmsMediaAssetItem[];
}

function deepClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function formatDateFa(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function CmsSiteControlPanel({
  onNavigateToModules,
}: {
  onNavigateToModules?: () => void;
} = {}) {
  const { refreshConfig } = useCmsConfig();
  const [subTab, setSubTab] = useState<CmsSubTab>("hero");
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [callerRole, setCallerRole] = useState<AdminRole>("super_admin");
  const [callerPermissions, setCallerPermissions] = useState<AdminPermission[]>([]);
  const [publishedConfig, setPublishedConfig] = useState<SiteConfigData>(DEFAULT_SITE_CONFIG);
  const [workingConfig, setWorkingConfig] = useState<SiteConfigData>(DEFAULT_SITE_CONFIG);
  const [publishedVersion, setPublishedVersion] = useState<CmsVersionSummary | null>(null);
  const [draftVersion, setDraftVersion] = useState<CmsVersionSummary | null>(null);
  const [scheduledVersion, setScheduledVersion] = useState<CmsVersionSummary | null>(null);
  const [scheduledPublishAt, setScheduledPublishAt] = useState<string | null>(null);
  const [versions, setVersions] = useState<CmsVersionSummary[]>([]);
  const [mediaAssets, setMediaAssets] = useState<CmsMediaAssetItem[]>([]);

  const [changeNote, setChangeNote] = useState("");
  const [selectedProvince, setSelectedProvince] = useState<string>("تهران");
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Modals
  const [previewOpen, setPreviewOpen] = useState(false);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleInputValue, setScheduleInputValue] = useState("");
  const [inspectVersion, setInspectVersion] = useState<CmsVersionSummary | null>(null);
  const [confirmCriticalPublish, setConfirmCriticalPublish] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  const applyAdminState = useCallback((state: CmsAdminStatePayload, syncWorking = true) => {
    if (state.caller) {
      setCallerRole(state.caller.adminRole);
      setCallerPermissions(state.caller.permissions || []);
    }
    setPublishedVersion(state.publishedVersion);
    setDraftVersion(state.draftVersion);
    setScheduledVersion(state.scheduledVersion);
    setScheduledPublishAt(state.scheduledPublishAt);
    setPublishedConfig(state.publishedConfig || DEFAULT_SITE_CONFIG);
    if (syncWorking) {
      setWorkingConfig(deepClone(state.draftConfig || state.publishedConfig || DEFAULT_SITE_CONFIG));
    }
    setVersions(Array.isArray(state.versions) ? state.versions : []);
    setMediaAssets(Array.isArray(state.mediaAssets) ? state.mediaAssets : []);
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await fetch("/api/admin/cms/site-config", { cache: "no-store" });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || "خطا در دریافت اطلاعات CMS");
        applyAdminState(data, true);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "خطا در ارتباط با سرور CMS");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [applyAdminState]);

  const changedVsPublished = useMemo(
    () => computeChangedSections(publishedConfig, workingConfig),
    [publishedConfig, workingConfig]
  );

  const baselineDraftConfig = useMemo(
    () => draftVersion?.data || scheduledVersion?.data || publishedConfig,
    [draftVersion, scheduledVersion, publishedConfig]
  );

  const hasUnsavedChanges = useMemo(
    () => computeChangedSections(baselineDraftConfig, workingConfig).length > 0,
    [baselineDraftConfig, workingConfig]
  );

  const canEditHero = canEditCmsSection(callerRole, "hero");
  const canEditHeader = canEditCmsSection(callerRole, "header");
  const canEditAnnouncement = canEditCmsSection(callerRole, "announcementBar");
  const canEditFooter = canEditCmsSection(callerRole, "footer");
  const canEditFlags = canEditCmsSection(callerRole, "featureFlags");
  const canEditMaintenance = canEditCmsSection(callerRole, "maintenance");
  const canEditSeo = canEditCmsSection(callerRole, "seo");
  const canUploadMedia = callerPermissions.includes("cms:upload_media");
  const canPublishCurrentDiff = canPublishCmsSections(callerRole, changedVsPublished);

  // ==================== ACTIONS ====================

  const handleSaveDraft = async (): Promise<boolean> => {
    setBusyAction("save");
    setError(null);
    try {
      const res = await fetch("/api/admin/cms/site-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: workingConfig,
          changeNote: changeNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ذخیره پیش‌نویس");
      if (data.state) applyAdminState(data.state, true);
      notify(data.message || "پیش‌نویس با موفقیت ذخیره شد.");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره پیش‌نویس");
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenLivePreview = async () => {
    if (hasUnsavedChanges) {
      const saved = await handleSaveDraft();
      if (!saved) return;
    }
    setPreviewOpen(true);
  };

  const executePublish = async (mode: "now" | "schedule", targetIso?: string) => {
    setBusyAction(mode === "schedule" ? "schedule" : "publish");
    setError(null);
    try {
      const res = await fetch("/api/admin/cms/site-config/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          scheduledPublishAt: targetIso,
          config: workingConfig,
          changeNote: changeNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در انتشار تنظیمات");
      if (data.state) applyAdminState(data.state, true);
      setChangeNote("");
      setScheduleModalOpen(false);
      setConfirmCriticalPublish(false);
      await refreshConfig();
      notify(data.message || "تنظیمات با موفقیت منتشر شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در انتشار تنظیمات");
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishNowClick = () => {
    const touchesCritical =
      changedVsPublished.includes("maintenance") ||
      changedVsPublished.includes("featureFlags");
    if (touchesCritical) {
      setConfirmCriticalPublish(true);
      return;
    }
    executePublish("now");
  };

  const handleCancelSchedule = async () => {
    setBusyAction("cancel_schedule");
    setError(null);
    try {
      const res = await fetch("/api/admin/cms/site-config/publish", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در لغو زمان‌بندی");
      if (data.state) applyAdminState(data.state, false);
      notify(data.message || "زمان‌بندی انتشار لغو شد.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در لغو زمان‌بندی");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRollback = async (version: CmsVersionSummary) => {
    setBusyAction(`rollback:${version.id}`);
    setError(null);
    try {
      const res = await fetch("/api/admin/cms/site-config/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId: version.id,
          changeNote: `بازگردانی ۱ کلیکی به نسخه v${version.versionNumber}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در بازگردانی نسخه");
      if (data.state) applyAdminState(data.state, true);
      await refreshConfig();
      notify(data.message || `بازگردانی به نسخه v${version.versionNumber} انجام شد.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بازگردانی نسخه");
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadImage = async (
    file: File,
    category: "hero" | "og" | "brand" | "general",
    onSuccess: (url: string) => void
  ) => {
    setUploadingKey(category);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);
      const res = await fetch("/api/admin/cms/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در آپلود تصویر CMS");
      if (data.url) {
        onSuccess(data.url);
        if (data.asset) {
          setMediaAssets((prev) => [data.asset, ...prev]);
        }
        notify("تصویر با موفقیت آپلود و در کتابخانه رسانه CMS ثبت شد.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در آپلود تصویر");
    } finally {
      setUploadingKey(null);
    }
  };

  // ==================== MUTATION HELPERS ====================

  const moveNavItem = (index: number, delta: -1 | 1) => {
    const items = [...workingConfig.header.navItems];
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    setWorkingConfig((prev) => ({ ...prev, header: { ...prev.header, navItems: items } }));
  };

  const updateNavItem = (index: number, patch: Partial<CmsHeaderNavItem>) => {
    setWorkingConfig((prev) => ({
      ...prev,
      header: {
        ...prev.header,
        navItems: prev.header.navItems.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      },
    }));
  };

  const addNavItem = () => {
    if (workingConfig.header.navItems.length >= 8) return;
    const next: CmsHeaderNavItem = {
      id: `nav-${Date.now()}`,
      label: "لینک جدید",
      href: "/",
      title: "",
      icon: "link",
      accent: "amber",
      enabled: true,
      visibility: "desktop_md",
      openInNewTab: false,
    };
    setWorkingConfig((prev) => ({
      ...prev,
      header: { ...prev.header, navItems: [...prev.header.navItems, next] },
    }));
  };

  const removeNavItem = (index: number) => {
    setWorkingConfig((prev) => ({
      ...prev,
      header: {
        ...prev.header,
        navItems: prev.header.navItems.filter((_, i) => i !== index),
      },
    }));
  };

  const moveFooterLink = (index: number, delta: -1 | 1) => {
    const items = [...workingConfig.footer.links];
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    setWorkingConfig((prev) => ({ ...prev, footer: { ...prev.footer, links: items } }));
  };

  const updateFooterLink = (index: number, patch: Partial<CmsFooterLinkItem>) => {
    setWorkingConfig((prev) => ({
      ...prev,
      footer: {
        ...prev.footer,
        links: prev.footer.links.map((item, i) => (i === index ? { ...item, ...patch } : item)),
      },
    }));
  };

  const addFooterLink = () => {
    if (workingConfig.footer.links.length >= 12) return;
    const next: CmsFooterLinkItem = {
      id: `ft-${Date.now()}`,
      label: "پیوند جدید",
      href: "/",
      accent: "default",
      enabled: true,
      openInNewTab: false,
    };
    setWorkingConfig((prev) => ({
      ...prev,
      footer: { ...prev.footer, links: [...prev.footer.links, next] },
    }));
  };

  const removeFooterLink = (index: number) => {
    setWorkingConfig((prev) => ({
      ...prev,
      footer: {
        ...prev.footer,
        links: prev.footer.links.filter((_, i) => i !== index),
      },
    }));
  };

  if (loading) {
    return (
      <div className="p-12 rounded-3xl bg-slate-900/50 border border-slate-800 text-center text-slate-400 space-y-3">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-amber-400" />
        <p className="text-xs sm:text-sm">در حال بارگذاری استودیوی مدیریت محتوا (CMS)...</p>
      </div>
    );
  }

  const roleMeta = ADMIN_ROLE_META[callerRole];
  const baseProvinceArt = getProvinceHeroImage(selectedProvince);
  const currentProvinceOverride = workingConfig.hero.provinceArtworkOverrides[selectedProvince];
  const activePreviewVersionNumber =
    draftVersion?.versionNumber || publishedVersion?.versionNumber || 1;

  return (
    <div className="space-y-6">
      {/* Live Split-Screen Preview Modal */}
      <CmsLivePreviewModal
        open={previewOpen}
        versionNumber={activePreviewVersionNumber}
        onClose={() => setPreviewOpen(false)}
      />

      {/* Schedule Publish Modal */}
      {scheduleModalOpen && (
        <div className="fixed inset-0 z-[75] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-sky-500/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-sky-400" />
                <span>زمان‌بندی انتشار خودکار تنظیمات سایت</span>
              </h3>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-300 leading-relaxed">
                تاریخ و ساعت دقیق فعال‌سازی این نسخه را مشخص کنید. سامانه رأس زمان تعیین‌شده به‌صورت خودکار و اتمی نسخه جدید را منتشر و کش صفحات را به‌روزرسانی می‌کند.
              </p>

              <div>
                <label className="block text-slate-400 font-bold mb-1.5">
                  تاریخ و ساعت انتشار (زمان محلی سیستم):
                </label>
                <input
                  type="datetime-local"
                  dir="ltr"
                  value={scheduleInputValue}
                  onChange={(e) => setScheduleInputValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-xs focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScheduleModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  disabled={!scheduleInputValue || busyAction === "schedule"}
                  onClick={() => {
                    const iso = new Date(scheduleInputValue).toISOString();
                    executePublish("schedule", iso);
                  }}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <CalendarClock className="w-4 h-4" />
                  <span>{busyAction === "schedule" ? "در حال ثبت..." : "ثبت زمان‌بندی انتشار"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Critical Change Confirmation Modal (Maintenance / Feature Flags) */}
      {confirmCriticalPublish && (
        <div className="fixed inset-0 z-[75] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-amber-500/50 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-300">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-sm font-black text-white">تأیید انتشار تغییرات حساس سامانه</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              تغییرات شما شامل بخش‌های حیاتی زیر است که بلافاصله روی کل کاربران سایت اعمال می‌شود:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {changedVsPublished.map((sec) => (
                <span
                  key={sec}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-bold"
                >
                  {CMS_SECTION_LABELS[sec]}
                </span>
              ))}
            </div>
            {workingConfig.maintenance.enabled && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-200 text-xs leading-relaxed">
                <strong>توجه:</strong> حالت تعمیرات روشن است؛ بازدیدکنندگان عمومی صفحه تعمیرات را خواهند دید ولی دسترسی مدیران و صفحات ورود همواره باز می‌ماند.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmCriticalPublish(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                بازگشت
              </button>
              <button
                type="button"
                disabled={busyAction === "publish"}
                onClick={() => executePublish("now")}
                className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Rocket className="w-4 h-4" />
                <span>{busyAction === "publish" ? "در حال انتشار..." : "تأیید و انتشار زنده"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version JSON Snapshot Inspector Modal */}
      {inspectVersion && (
        <div className="fixed inset-0 z-[75] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-2xl w-full rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">
                اسنپ‌شات نسخه v{inspectVersion.versionNumber} • {inspectVersion.authorName}
              </h3>
              <button
                type="button"
                onClick={() => setInspectVersion(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300 overflow-auto max-h-[60vh]"
            >
              {JSON.stringify(inspectVersion.data, null, 2)}
            </pre>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setWorkingConfig(deepClone(inspectVersion.data));
                  setInspectVersion(null);
                  notify(`مقادیر نسخه v${inspectVersion.versionNumber} در ویرایشگر بارگذاری شد (هنوز منتشر نشده).`);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold cursor-pointer"
              >
                بارگذاری در ویرایشگر به عنوان پیش‌نویس
              </button>
              <button
                type="button"
                onClick={() => setInspectVersion(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Banners */}
      {toast && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== STICKY CMS PUBLISHING COMMAND BAR ==================== */}
      <div className="rounded-3xl bg-gradient-to-l from-slate-900 via-slate-900/95 to-indigo-950/50 border border-amber-500/30 p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[11px] font-black">
                <Sparkles className="w-3.5 h-3.5" />
                <span>مرکز کنترل زنده سایت (CMS)</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold ${roleMeta.badgeClass}`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{roleMeta.shortLabel}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-bold font-mono">
                نسخه زنده: v{publishedVersion?.versionNumber ?? 1}
              </span>
              {draftVersion && (
                <span className="px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-300 text-[11px] font-bold font-mono">
                  پیش‌نویس: v{draftVersion.versionNumber}
                </span>
              )}
              {hasUnsavedChanges && (
                <span className="px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 text-[11px] font-bold">
                  تغییرات ذخیره‌نشده
                </span>
              )}
            </div>

            {changedVsPublished.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                <span>بخش‌های دارای تغییر نسبت به نسخه زنده:</span>
                {changedVsPublished.map((sec) => (
                  <span
                    key={sec}
                    className="px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 font-bold"
                  >
                    {CMS_SECTION_LABELS[sec]}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4 text-sky-400" />
              <span>{busyAction === "save" ? "در حال ذخیره..." : "ذخیره پیش‌نویس"}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleOpenLivePreview}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-indigo-300" />
              <span>پیش‌نمایش زنده (Draft)</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null || !canPublishCurrentDiff}
              onClick={() => {
                const defaultDate = new Date(Date.now() + 30 * 60 * 1000);
                const pad = (n: number) => String(n).padStart(2, "0");
                const localIso = `${defaultDate.getFullYear()}-${pad(defaultDate.getMonth() + 1)}-${pad(defaultDate.getDate())}T${pad(defaultDate.getHours())}:${pad(defaultDate.getMinutes())}`;
                setScheduleInputValue(localIso);
                setScheduleModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 font-bold transition-all disabled:opacity-40 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4" />
              <span>زمان‌بندی انتشار</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null || !canPublishCurrentDiff}
              onClick={handlePublishNowClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black shadow-lg shadow-amber-500/20 transition-all disabled:opacity-40 cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              <span>{busyAction === "publish" ? "در حال انتشار..." : "انتشار فوری روی سایت"}</span>
            </button>
          </div>
        </div>

        {/* Change Note + Active Scheduled Banner */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 pt-2 border-t border-slate-800/80">
          <input
            type="text"
            value={changeNote}
            onChange={(e) => setChangeNote(e.target.value)}
            placeholder="یادداشت تغییر (اختیاری — در تاریخچه نسخه‌ها و AuditLog ثبت می‌شود، مثلاً: کمپین نوروزی و نوار اعلان)"
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/70"
          />

          {scheduledVersion && scheduledPublishAt && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-sky-500/10 border border-sky-500/35 text-xs text-sky-200 shrink-0">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  زمان‌بندی فعال: <strong>v{scheduledVersion.versionNumber}</strong> برای{" "}
                  <strong className="text-white">{formatDateFa(scheduledPublishAt)}</strong>
                </span>
              </div>
              <button
                type="button"
                disabled={busyAction === "cancel_schedule"}
                onClick={handleCancelSchedule}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 font-bold text-[11px] cursor-pointer"
              >
                لغو
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ==================== CMS SUB-TABS ==================== */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "hero", label: "هیرو و استان‌ها", icon: Sparkles, locked: !canEditHero },
            { id: "navigation", label: "هدر، منو و فوتر", icon: Menu, locked: !canEditHeader && !canEditFooter },
            { id: "announcement", label: "نوار اعلان سراسری", icon: Megaphone, locked: !canEditAnnouncement },
            { id: "flags", label: "کلیدهای قابلیت", icon: Sliders, locked: !canEditFlags },
            { id: "maintenance", label: "حالت تعمیرات", icon: Wrench, locked: !canEditMaintenance },
            { id: "seo", label: "سئو و متادیتا", icon: Globe, locked: !canEditSeo },
            { id: "history", label: `تاریخچه نسخه‌ها (${versions.length})`, icon: History, locked: false },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow-sm"
                  : "bg-slate-900/70 text-slate-400 hover:text-white border border-slate-800"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.locked && <Lock className="w-3 h-3 text-slate-500" />}
            </button>
          );
        })}
      </div>

      {/* ==================== SUB-TAB 1: HERO & PROVINCES ==================== */}
      {subTab === "hero" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>متون هیرو و تیتر خوشنویسی زنده صفحه اصلی</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  نشان بالای هیرو (می‌توانید از متغیرهای <code className="text-amber-300">{"{city}"}</code> و <code className="text-amber-300">{"{province}"}</code> استفاده کنید):
                </label>
                <input
                  type="text"
                  disabled={!canEditHero}
                  value={workingConfig.hero.badgeTemplate}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, badgeTemplate: e.target.value },
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 disabled:opacity-50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">
                    تیتر خوشنویسی — خط اول:
                  </label>
                  <input
                    type="text"
                    disabled={!canEditHero}
                    value={workingConfig.hero.headlineLine1}
                    onChange={(e) =>
                      setWorkingConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, headlineLine1: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">
                    تیتر خوشنویسی — خط دوم:
                  </label>
                  <input
                    type="text"
                    disabled={!canEditHero}
                    value={workingConfig.hero.headlineLine2}
                    onChange={(e) =>
                      setWorkingConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, headlineLine2: e.target.value },
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  توضیح زیر تیتر هیرو (پشتیبانی از <code className="text-amber-300">{"{city}"}</code>):
                </label>
                <textarea
                  rows={3}
                  disabled={!canEditHero}
                  value={workingConfig.hero.subtitleTemplate}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, subtitleTemplate: e.target.value },
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500 disabled:opacity-50"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="font-bold text-slate-200">نمایش کارت شیشه‌ای اطلس نقشه در هیرو</span>
                  <input
                    type="checkbox"
                    disabled={!canEditHero}
                    checked={workingConfig.hero.showMapCta}
                    onChange={(e) =>
                      setWorkingConfig((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, showMapCta: e.target.checked },
                      }))
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">عنوان کارت نقشه:</label>
                    <input
                      type="text"
                      disabled={!canEditHero}
                      value={workingConfig.hero.mapCtaTitleTemplate}
                      onChange={(e) =>
                        setWorkingConfig((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, mapCtaTitleTemplate: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">زیرنویس کارت نقشه:</label>
                    <input
                      type="text"
                      disabled={!canEditHero}
                      value={workingConfig.hero.mapCtaSubtitle}
                      onChange={(e) =>
                        setWorkingConfig((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, mapCtaSubtitle: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">مسیر داخلی کارت:</label>
                    <input
                      type="text"
                      dir="ltr"
                      disabled={!canEditHero}
                      value={workingConfig.hero.mapCtaHref}
                      onChange={(e) =>
                        setWorkingConfig((prev) => ({
                          ...prev,
                          hero: { ...prev.hero, mapCtaHref: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Province Hero Artwork Customizer */}
          <div className="lg:col-span-5 rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <ImagePlus className="w-4 h-4 text-emerald-400" />
              <span>تصویر پس‌زمینه اختصاصی ۳۱ استان</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">انتخاب استان:</label>
                <select
                  value={selectedProvince}
                  onChange={(e) => setSelectedProvince(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white focus:outline-none focus:border-amber-500"
                >
                  {IRAN_PROVINCES.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                      {workingConfig.hero.provinceArtworkOverrides[p.name] ? " (سفارشی‌شده ★)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative h-40 rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
                <Image
                  src={currentProvinceOverride?.src || baseProvinceArt.src}
                  alt={currentProvinceOverride?.alt || baseProvinceArt.alt}
                  fill
                  className="object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent text-[11px] flex items-center justify-between">
                  <span className="text-white font-bold truncate">
                    {currentProvinceOverride?.landmark || baseProvinceArt.landmark}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold ${
                      currentProvinceOverride
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {currentProvinceOverride ? "تصویر سفارشی CMS" : "پیش‌فرض سامانه"}
                  </span>
                </div>
              </div>

              {canUploadMedia && canEditHero && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingKey === "hero" ? "در حال آپلود..." : "آپلود تصویر جدید این استان"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        handleUploadImage(file, "hero", (url) => {
                          setWorkingConfig((prev) => ({
                            ...prev,
                            hero: {
                              ...prev.hero,
                              provinceArtworkOverrides: {
                                ...prev.hero.provinceArtworkOverrides,
                                [selectedProvince]: {
                                  src: url,
                                  alt:
                                    prev.hero.provinceArtworkOverrides[selectedProvince]?.alt ||
                                    baseProvinceArt.alt,
                                  landmark:
                                    prev.hero.provinceArtworkOverrides[selectedProvince]?.landmark ||
                                    baseProvinceArt.landmark,
                                },
                              },
                            },
                          }));
                        });
                        e.target.value = "";
                      }}
                    />
                  </label>

                  {currentProvinceOverride && (
                    <button
                      type="button"
                      onClick={() =>
                        setWorkingConfig((prev) => {
                          const nextOverrides = { ...prev.hero.provinceArtworkOverrides };
                          delete nextOverrides[selectedProvince];
                          return {
                            ...prev,
                            hero: { ...prev.hero, provinceArtworkOverrides: nextOverrides },
                          };
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>بازگشت به تصویر پیش‌فرض</span>
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  نام نماد/جاذبه نمایش‌داده‌شده زیر کارت نقشه:
                </label>
                <input
                  type="text"
                  disabled={!canEditHero}
                  value={currentProvinceOverride?.landmark ?? baseProvinceArt.landmark}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        provinceArtworkOverrides: {
                          ...prev.hero.provinceArtworkOverrides,
                          [selectedProvince]: {
                            src:
                              prev.hero.provinceArtworkOverrides[selectedProvince]?.src ||
                              baseProvinceArt.src,
                            alt:
                              prev.hero.provinceArtworkOverrides[selectedProvince]?.alt ||
                              baseProvinceArt.alt,
                            landmark: e.target.value,
                          },
                        },
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>

              {mediaAssets.length > 0 && canEditHero && (
                <div className="pt-2 border-t border-slate-800">
                  <p className="text-[11px] text-slate-400 font-bold mb-2">
                    انتخاب سریع از کتابخانه رسانه CMS:
                  </p>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {mediaAssets.slice(0, 8).map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          setWorkingConfig((prev) => ({
                            ...prev,
                            hero: {
                              ...prev.hero,
                              provinceArtworkOverrides: {
                                ...prev.hero.provinceArtworkOverrides,
                                [selectedProvince]: {
                                  src: asset.url,
                                  alt: asset.altText || baseProvinceArt.alt,
                                  landmark:
                                    prev.hero.provinceArtworkOverrides[selectedProvince]?.landmark ||
                                    baseProvinceArt.landmark,
                                },
                              },
                            },
                          }))
                        }
                        className="relative w-16 h-12 rounded-lg overflow-hidden border border-slate-700 hover:border-amber-400 shrink-0 cursor-pointer"
                        title={asset.filename}
                      >
                        <Image src={asset.url} alt={asset.filename} fill className="object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: HEADER, MENUS & FOOTER ==================== */}
      {subTab === "navigation" && (
        <div className="space-y-6">
          {/* Header Controls */}
          <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Menu className="w-4 h-4 text-amber-400" />
                <span>تنظیمات هدر و منوهای ناوبری بالا</span>
              </h3>
              {!canEditHeader && (
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>فقط‌خواندنی برای نقش شما</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">نام برند:</label>
                <input
                  type="text"
                  disabled={!canEditHeader}
                  value={workingConfig.header.brandName}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      header: { ...prev.header, brandName: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">شعار زیر برند:</label>
                <input
                  type="text"
                  disabled={!canEditHeader}
                  value={workingConfig.header.brandTagline}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      header: { ...prev.header, brandTagline: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">متن دکمه CTA (مالک/مشاور):</label>
                <input
                  type="text"
                  disabled={!canEditHeader}
                  value={workingConfig.header.primaryCtaLabelDefault}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      header: { ...prev.header, primaryCtaLabelDefault: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">متن دکمه CTA (متقاضی):</label>
                <input
                  type="text"
                  disabled={!canEditHeader}
                  value={workingConfig.header.primaryCtaLabelBuyer}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      header: { ...prev.header, primaryCtaLabelBuyer: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-50"
                />
              </div>
            </div>

            {/* Logo uploader */}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-amber-500/40 shrink-0">
                <Image
                  src={workingConfig.header.logoUrl || "/logo.jpg"}
                  alt="لوگو"
                  fill
                  className="object-cover"
                />
              </div>
              <input
                type="text"
                dir="ltr"
                disabled={!canEditHeader}
                value={workingConfig.header.logoUrl}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    header: { ...prev.header, logoUrl: e.target.value },
                  }))
                }
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono disabled:opacity-50"
              />
              {canEditHeader && canUploadMedia && (
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingKey === "brand" ? "در حال آپلود..." : "آپلود لوگو"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      handleUploadImage(file, "brand", (url) => {
                        setWorkingConfig((prev) => ({
                          ...prev,
                          header: { ...prev.header, logoUrl: url },
                        }));
                      });
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>

            {/* Header Nav Items */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  آیتم‌های منوی هدر ({workingConfig.header.navItems.length}/8):
                </span>
                {canEditHeader && (
                  <button
                    type="button"
                    disabled={workingConfig.header.navItems.length >= 8}
                    onClick={addNavItem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن آیتم منو</span>
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {workingConfig.header.navItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center text-xs"
                  >
                    <input
                      type="text"
                      disabled={!canEditHeader}
                      value={item.label}
                      onChange={(e) => updateNavItem(idx, { label: e.target.value })}
                      placeholder="عنوان دکمه"
                      className="md:col-span-2 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      disabled={!canEditHeader}
                      value={item.href}
                      onChange={(e) => updateNavItem(idx, { href: e.target.value })}
                      placeholder="/map یا https://..."
                      className="md:col-span-3 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                    />
                    <select
                      disabled={!canEditHeader}
                      value={item.icon}
                      onChange={(e) => updateNavItem(idx, { icon: e.target.value as HeaderNavIcon })}
                      className="md:col-span-2 px-2 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    >
                      <option value="smartphone">آیکون موبایل</option>
                      <option value="bot">آیکون ربات</option>
                      <option value="map">آیکون نقشه</option>
                      <option value="sparkles">آیکون ستاره</option>
                      <option value="building">آیکون ساختمان</option>
                      <option value="shield">آیکون سپر</option>
                      <option value="link">آیکون لینک</option>
                    </select>
                    <select
                      disabled={!canEditHeader}
                      value={item.accent}
                      onChange={(e) =>
                        updateNavItem(idx, { accent: e.target.value as HeaderNavAccent })
                      }
                      className="md:col-span-1 px-2 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    >
                      <option value="emerald">سبز</option>
                      <option value="sky">آبی</option>
                      <option value="amber">طلایی</option>
                      <option value="violet">بنفش</option>
                      <option value="slate">ساده</option>
                    </select>
                    <select
                      disabled={!canEditHeader}
                      value={item.visibility}
                      onChange={(e) =>
                        updateNavItem(idx, { visibility: e.target.value as HeaderNavVisibility })
                      }
                      className="md:col-span-2 px-2 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    >
                      <option value="all">همه صفحه‌ها</option>
                      <option value="desktop_md">تبلت و دسکتاپ</option>
                      <option value="desktop_lg">فقط دسکتاپ</option>
                    </select>
                    <div className="md:col-span-2 flex items-center justify-end gap-1.5">
                      <label className="inline-flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEditHeader}
                          checked={item.enabled}
                          onChange={(e) => updateNavItem(idx, { enabled: e.target.checked })}
                          className="accent-emerald-500"
                        />
                        <span>فعال</span>
                      </label>
                      {canEditHeader && (
                        <>
                          <button
                            type="button"
                            onClick={() => moveNavItem(idx, -1)}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                            title="جابه‌جایی به بالا"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveNavItem(idx, 1)}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                            title="جابه‌جایی به پایین"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeNavItem(idx)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Controls */}
          <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-5">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              <span>تنظیمات فوتر، اطلاعات تماس و شبکه‌های اجتماعی</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">عنوان برند در فوتر:</label>
                <input
                  type="text"
                  disabled={!canEditFooter}
                  value={workingConfig.footer.brandTitle}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, brandTitle: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">توضیح کوتاه فوتر:</label>
                <input
                  type="text"
                  disabled={!canEditFooter}
                  value={workingConfig.footer.brandSubtitle}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, brandSubtitle: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">متن کپی‌رایت:</label>
                <input
                  type="text"
                  disabled={!canEditFooter}
                  value={workingConfig.footer.copyrightText}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, copyrightText: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">تلفن پشتیبانی (اختیاری):</label>
                <input
                  type="text"
                  dir="ltr"
                  disabled={!canEditFooter}
                  placeholder="021-88000000"
                  value={workingConfig.footer.supportPhone}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, supportPhone: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">ایمیل پشتیبانی (اختیاری):</label>
                <input
                  type="email"
                  dir="ltr"
                  disabled={!canEditFooter}
                  placeholder="support@yekhoone.ir"
                  value={workingConfig.footer.supportEmail}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, supportEmail: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">نشانی دفتر (اختیاری):</label>
                <input
                  type="text"
                  disabled={!canEditFooter}
                  placeholder="تهران، ..."
                  value={workingConfig.footer.officeAddress}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, officeAddress: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
            </div>

            {/* Social Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs pt-2 border-t border-slate-800">
              {(
                [
                  { k: "telegram", label: "تلگرام", ph: "https://t.me/..." },
                  { k: "instagram", label: "اینستاگرام", ph: "https://instagram.com/..." },
                  { k: "eitaa", label: "ایتا", ph: "https://eitaa.com/..." },
                  { k: "bale", label: "بله", ph: "https://ble.ir/..." },
                  { k: "whatsapp", label: "واتساپ", ph: "https://wa.me/..." },
                ] as const
              ).map((s) => (
                <div key={s.k}>
                  <label className="block text-slate-400 font-bold mb-1">{s.label}:</label>
                  <input
                    type="text"
                    dir="ltr"
                    disabled={!canEditFooter}
                    placeholder={s.ph}
                    value={workingConfig.footer.socialLinks[s.k]}
                    onChange={(e) =>
                      setWorkingConfig((prev) => ({
                        ...prev,
                        footer: {
                          ...prev.footer,
                          socialLinks: { ...prev.footer.socialLinks, [s.k]: e.target.value },
                        },
                      }))
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono text-[11px]"
                  />
                </div>
              ))}
            </div>

            {/* Footer Links */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  پیوندهای فوتر ({workingConfig.footer.links.length}/12):
                </span>
                {canEditFooter && (
                  <button
                    type="button"
                    disabled={workingConfig.footer.links.length >= 12}
                    onClick={addFooterLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن پیوند فوتر</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {workingConfig.footer.links.map((link, idx) => (
                  <div
                    key={link.id}
                    className="p-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2 items-center text-xs"
                  >
                    <input
                      type="text"
                      disabled={!canEditFooter}
                      value={link.label}
                      onChange={(e) => updateFooterLink(idx, { label: e.target.value })}
                      className="md:col-span-3 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      disabled={!canEditFooter}
                      value={link.href}
                      onChange={(e) => updateFooterLink(idx, { href: e.target.value })}
                      className="md:col-span-4 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                    />
                    <select
                      disabled={!canEditFooter}
                      value={link.accent}
                      onChange={(e) =>
                        updateFooterLink(idx, { accent: e.target.value as FooterLinkAccent })
                      }
                      className="md:col-span-2 px-2 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    >
                      <option value="default">سفید</option>
                      <option value="emerald">سبز</option>
                      <option value="sky">آبی</option>
                      <option value="amber">طلایی</option>
                    </select>
                    <div className="md:col-span-3 flex items-center justify-end gap-1.5">
                      <label className="inline-flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEditFooter}
                          checked={link.enabled}
                          onChange={(e) => updateFooterLink(idx, { enabled: e.target.checked })}
                          className="accent-emerald-500"
                        />
                        <span>فعال</span>
                      </label>
                      {canEditFooter && (
                        <>
                          <button
                            type="button"
                            onClick={() => moveFooterLink(idx, -1)}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFooterLink(idx, 1)}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFooterLink(idx)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: ANNOUNCEMENT BAR ==================== */}
      {subTab === "announcement" && (
        <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-400" />
              <span>نوار اعلان سراسری بالای سایت</span>
            </h3>

            <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditAnnouncement}
                checked={workingConfig.announcementBar.enabled}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    announcementBar: { ...prev.announcementBar, enabled: e.target.checked },
                  }))
                }
                className="w-4 h-4 accent-amber-500"
              />
              <span className="font-bold text-white">
                {workingConfig.announcementBar.enabled ? "نوار اعلان فعال است" : "نوار اعلان غیرفعال است"}
              </span>
            </label>
          </div>

          {/* Inline Live Preview Strip */}
          <div className="rounded-2xl overflow-hidden border border-slate-700">
            <div
              className={`px-4 py-2.5 flex items-center justify-between gap-3 font-bold ${
                workingConfig.announcementBar.theme === "emerald"
                  ? "bg-gradient-to-l from-emerald-600 to-teal-500 text-slate-950"
                  : workingConfig.announcementBar.theme === "sky"
                  ? "bg-gradient-to-l from-sky-600 to-indigo-500 text-white"
                  : workingConfig.announcementBar.theme === "rose"
                  ? "bg-gradient-to-l from-rose-600 to-pink-600 text-white"
                  : "bg-gradient-to-l from-amber-500 to-orange-400 text-slate-950"
              }`}
            >
              <div className="flex items-center gap-2">
                {workingConfig.announcementBar.badgeText && (
                  <span className="px-2 py-0.5 rounded-full bg-black/15 text-[10px] font-black">
                    {workingConfig.announcementBar.badgeText}
                  </span>
                )}
                <span>
                  {workingConfig.announcementBar.text || "پیش‌نمایش متن اعلان سراسری اینجا نمایش داده می‌شود..."}
                </span>
                {workingConfig.announcementBar.linkLabel && (
                  <span className="px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px]">
                    {workingConfig.announcementBar.linkLabel}
                  </span>
                )}
              </div>
              {workingConfig.announcementBar.dismissible && <X className="w-3.5 h-3.5 opacity-70" />}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1">برچسب کوتاه (Badge):</label>
              <input
                type="text"
                disabled={!canEditAnnouncement}
                value={workingConfig.announcementBar.badgeText}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    announcementBar: { ...prev.announcementBar, badgeText: e.target.value },
                  }))
                }
                placeholder="جدید / اطلاعیه / ویژه"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-bold mb-1">تم رنگی:</label>
              <select
                disabled={!canEditAnnouncement}
                value={workingConfig.announcementBar.theme}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    announcementBar: {
                      ...prev.announcementBar,
                      theme: e.target.value as AnnouncementTheme,
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              >
                <option value="amber">طلایی / کهربایی (استاندارد برند)</option>
                <option value="emerald">سبز زمردی (اطلاع‌رسانی مثبت)</option>
                <option value="sky">آبی آسمانی (امکانات جدید)</option>
                <option value="rose">قرمز رز (هشدار فوری)</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 w-full cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEditAnnouncement}
                  checked={workingConfig.announcementBar.dismissible}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      announcementBar: { ...prev.announcementBar, dismissible: e.target.checked },
                    }))
                  }
                  className="accent-amber-500"
                />
                <span className="text-slate-200 font-bold">امکان بستن توسط کاربر</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1">متن اصلی اعلان:</label>
            <input
              type="text"
              disabled={!canEditAnnouncement}
              value={workingConfig.announcementBar.text}
              onChange={(e) =>
                setWorkingConfig((prev) => ({
                  ...prev,
                  announcementBar: { ...prev.announcementBar, text: e.target.value },
                }))
              }
              placeholder="مثال: نسخه جدید اطلس نقشه هوشمند ۳۱ استان ایران منتشر شد!"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1">عنوان دکمه لینک (اختیاری):</label>
              <input
                type="text"
                disabled={!canEditAnnouncement}
                value={workingConfig.announcementBar.linkLabel}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    announcementBar: { ...prev.announcementBar, linkLabel: e.target.value },
                  }))
                }
                placeholder="مشاهده جزئیات"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-bold mb-1">نشانی لینک (داخلی با / یا https):</label>
              <input
                type="text"
                dir="ltr"
                disabled={!canEditAnnouncement}
                value={workingConfig.announcementBar.linkHref}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    announcementBar: { ...prev.announcementBar, linkHref: e.target.value },
                  }))
                }
                placeholder="/map"
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 4: FEATURE FLAGS (REDIRECTED TO MODULES CENTER) ==================== */}
      {subTab === "flags" && (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-black text-white">
                کنترل کلیدهای قابلیت به تب مستقل «مدیریت ماژول‌ها» منتقل شده است
              </p>
              <p className="text-xs text-amber-100/85 leading-relaxed">
                برای جلوگیری از تعارض میان دو منبع تنظیمات، خاموش/روشن‌سازی آنی ماژول‌ها، حالت فقط‌خواندنی، دسترسی آزمایشی مدیر ارشد و همگام‌سازی اپلیکیشن موبایل (اندروید و iOS) به‌صورت متمرکز در تب «مدیریت ماژول‌ها» انجام می‌شود.
              </p>
            </div>
            {onNavigateToModules && (
              <button
                type="button"
                onClick={onNavigateToModules}
                className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0 transition-colors cursor-pointer"
              >
                رفتن به مدیریت ماژول‌ها
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 opacity-80">
            {FEATURE_FLAG_DESCRIPTORS.map((flag) => {
              const enabled = workingConfig.featureFlags[flag.key];
              return (
                <div
                  key={flag.key}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    enabled
                      ? "bg-slate-900/60 border-slate-800"
                      : "bg-rose-950/20 border-rose-500/35"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block truncate">{flag.label}</span>
                    <span className="text-[10px] text-slate-400">
                      نمایش فقط‌خواندنی — قابل تغییر از تب مدیریت ماژول‌ها
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                      enabled
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                    }`}
                  >
                    {enabled ? "فعال" : "غیرفعال"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 5: MAINTENANCE MODE ==================== */}
      {subTab === "maintenance" && (
        <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-5 text-xs">
          {!canEditMaintenance && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-amber-200 flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                فعال یا غیرفعال‌سازی حالت تعمیرات سامانه فقط برای <strong>مدیر ارشد کل (super_admin)</strong> مجاز است.
              </span>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-white">تضمین ضدقفل‌شدن (Zero-Lockout Guarantee)</p>
              <p className="text-emerald-200/85 leading-relaxed">
                حتی هنگام فعال بودن حالت تعمیرات، مسیرهای <code className="text-amber-300">/admin</code>، <code className="text-amber-300">/auth</code>، <code className="text-amber-300">/login</code> و تمامی APIهای احراز هویت و مدیریت باز می‌مانند و مدیران لاگین‌شده سایت را بدون محدودیت می‌بینند.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
            <div>
              <p className="text-sm font-black text-white">وضعیت حالت تعمیرات عمومی سایت</p>
              <p className="text-slate-400 mt-0.5">
                {workingConfig.maintenance.enabled
                  ? "در صورت انتشار این پیش‌نویس، عموم بازدیدکنندگان صفحه تعمیرات را مشاهده می‌کنند."
                  : "سایت برای تمامی بازدیدکنندگان به‌صورت عادی در دسترس است."}
              </p>
            </div>
            <button
              type="button"
              disabled={!canEditMaintenance}
              onClick={() =>
                setWorkingConfig((prev) => ({
                  ...prev,
                  maintenance: {
                    ...prev.maintenance,
                    enabled: !prev.maintenance.enabled,
                  },
                }))
              }
              className={`px-4 py-2.5 rounded-xl font-black transition-all disabled:opacity-40 cursor-pointer ${
                workingConfig.maintenance.enabled
                  ? "bg-rose-600 hover:bg-rose-500 text-white"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-300"
              }`}
            >
              {workingConfig.maintenance.enabled ? "حالت تعمیرات: روشن ●" : "حالت تعمیرات: خاموش ○"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-bold mb-1">تیتر صفحه تعمیرات:</label>
              <input
                type="text"
                disabled={!canEditMaintenance}
                value={workingConfig.maintenance.title}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    maintenance: { ...prev.maintenance, title: e.target.value },
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-slate-400 font-bold mb-1">متن توضیحی برای کاربران:</label>
              <textarea
                rows={3}
                disabled={!canEditMaintenance}
                value={workingConfig.maintenance.message}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    maintenance: { ...prev.maintenance, message: e.target.value },
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">زمان تقریبی بازگشت:</label>
              <input
                type="text"
                disabled={!canEditMaintenance}
                value={workingConfig.maintenance.estimatedReturnText}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    maintenance: { ...prev.maintenance, estimatedReturnText: e.target.value },
                  }))
                }
                placeholder="مثلاً: تا ساعت ۲۳:۰۰ امشب"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">تلفن پشتیبانی اضطراری (اختیاری):</label>
              <input
                type="text"
                dir="ltr"
                disabled={!canEditMaintenance}
                value={workingConfig.maintenance.supportPhone}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    maintenance: { ...prev.maintenance, supportPhone: e.target.value },
                  }))
                }
                placeholder="021-88000000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 6: SEO & METADATA ==================== */}
      {subTab === "seo" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-7 rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-violet-400" />
              <span>تنظیمات سئو، OpenGraph و ایندکس گوگل</span>
            </h3>

            <div>
              <div className="flex justify-between text-slate-400 font-bold mb-1">
                <span>عنوان اصلی سایت (HTML Title):</span>
                <span className="font-mono">{workingConfig.seo.siteTitle.length}/140</span>
              </div>
              <input
                type="text"
                disabled={!canEditSeo}
                value={workingConfig.seo.siteTitle}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, siteTitle: e.target.value },
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-400 font-bold mb-1">
                <span>توضیحات متا (Meta Description):</span>
                <span className="font-mono">{workingConfig.seo.metaDescription.length}/320</span>
              </div>
              <textarea
                rows={3}
                disabled={!canEditSeo}
                value={workingConfig.seo.metaDescription}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, metaDescription: e.target.value },
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">عنوان اشتراک‌گذاری (OG Title):</label>
                <input
                  type="text"
                  disabled={!canEditSeo}
                  value={workingConfig.seo.ogTitle}
                  onChange={(e) =>
                    setWorkingConfig((prev) => ({
                      ...prev,
                      seo: { ...prev.seo, ogTitle: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">تصویر اشتراک‌گذاری (OG Image):</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    disabled={!canEditSeo}
                    value={workingConfig.seo.ogImageUrl}
                    onChange={(e) =>
                      setWorkingConfig((prev) => ({
                        ...prev,
                        seo: { ...prev.seo, ogImageUrl: e.target.value },
                      }))
                    }
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                  {canEditSeo && canUploadMedia && (
                    <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-violet-300 font-bold cursor-pointer shrink-0">
                      <span>{uploadingKey === "og" ? "..." : "آپلود"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          handleUploadImage(file, "og", (url) => {
                            setWorkingConfig((prev) => ({
                              ...prev,
                              seo: { ...prev.seo, ogImageUrl: url },
                            }));
                          });
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">توضیح اشتراک‌گذاری (OG Description):</label>
              <textarea
                rows={2}
                disabled={!canEditSeo}
                value={workingConfig.seo.ogDescription}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, ogDescription: e.target.value },
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">
                کد تأیید Google Search Console (meta google-site-verification):
              </label>
              <input
                type="text"
                dir="ltr"
                disabled={!canEditSeo}
                placeholder="مثال: abc123XYZ_verification_token"
                value={workingConfig.seo.googleSiteVerification || ""}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    seo: {
                      ...prev.seo,
                      googleSiteVerification: e.target.value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120),
                    },
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono text-xs"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                فقط مقدار <code className="text-slate-300">content</code> تگ تأیید سرچ کنسول گوگل را وارد کنید (بدون کل تگ HTML).
              </p>
            </div>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer">
              <div>
                <p className="font-bold text-white">مجوز ایندکس توسط موتورهای جستجو (Robots Index)</p>
                <p className="text-[11px] text-slate-400">
                  در صورت غیرفعال‌سازی، متاتگ <code className="text-rose-300">noindex, nofollow</code> در هدر کل سایت قرار می‌گیرد.
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!canEditSeo}
                checked={workingConfig.seo.allowIndexing}
                onChange={(e) =>
                  setWorkingConfig((prev) => ({
                    ...prev,
                    seo: { ...prev.seo, allowIndexing: e.target.checked },
                  }))
                }
                className="w-4 h-4 accent-emerald-500"
              />
            </label>
          </div>

          {/* Google SERP Preview */}
          <div className="lg:col-span-5 rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
            <h4 className="text-xs font-black text-slate-300">پیش‌نمایش نمایش در نتایج گوگل (SERP)</h4>
            <div className="p-4 rounded-2xl bg-white text-slate-900 space-y-1.5 shadow-lg">
              <div className="flex items-center gap-2 text-[11px] text-slate-600" dir="ltr">
                <span>https://yekhoone.ir</span>
              </div>
              <p className="text-base font-bold text-blue-700 leading-snug line-clamp-2">
                {workingConfig.seo.siteTitle}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                {workingConfig.seo.metaDescription}
              </p>
            </div>

            <h4 className="text-xs font-black text-slate-300 pt-2">پیش‌نمایش کارت اشتراک‌گذاری (OpenGraph)</h4>
            <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
              <div className="relative h-36 w-full">
                <Image
                  src={workingConfig.seo.ogImageUrl || "/tehran-night-hero.jpg"}
                  alt={workingConfig.seo.ogTitle}
                  fill
                  className="object-cover"
                />
              </div>
              <div className="p-3.5 space-y-1">
                <p className="font-bold text-white text-xs line-clamp-1">
                  {workingConfig.seo.ogTitle || workingConfig.seo.siteTitle}
                </p>
                <p className="text-[11px] text-slate-400 line-clamp-2">
                  {workingConfig.seo.ogDescription || workingConfig.seo.metaDescription}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 7: VERSION HISTORY & 1-CLICK ROLLBACK ==================== */}
      {subTab === "history" && (
        <div className="space-y-3">
          {versions.length === 0 ? (
            <div className="p-8 rounded-3xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
              هنوز نسخه‌ای در تاریخچه ثبت نشده است.
            </div>
          ) : (
            versions.map((ver) => {
              const isLive = publishedVersion?.id === ver.id;
              const isScheduled = scheduledVersion?.id === ver.id;
              const isDraft = draftVersion?.id === ver.id;
              const authorRoleMeta =
                ADMIN_ROLE_META[ver.authorAdminRole as AdminRole] || ADMIN_ROLE_META.super_admin;

              return (
                <div
                  key={ver.id}
                  className={`p-4 sm:p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                    isLive
                      ? "bg-emerald-950/20 border-emerald-500/40"
                      : isScheduled
                      ? "bg-sky-950/20 border-sky-500/40"
                      : "bg-slate-900/60 border-slate-800"
                  }`}
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-black font-mono">
                        v{ver.versionNumber}
                      </span>
                      {isLive && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                          منتشرشده فعال (Live)
                        </span>
                      )}
                      {isScheduled && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[11px] font-bold">
                          زمان‌بندی‌شده • {formatDateFa(ver.scheduledFor)}
                        </span>
                      )}
                      {isDraft && !isLive && !isScheduled && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                          پیش‌نویس فعال
                        </span>
                      )}
                      {!isLive && !isScheduled && !isDraft && (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 text-[11px] font-bold">
                          آرشیو
                        </span>
                      )}

                      <span className="text-slate-300 font-bold">{ver.authorName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${authorRoleMeta.badgeClass}`}
                      >
                        {authorRoleMeta.shortLabel}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatDateFa(ver.publishedAt || ver.createdAt)}
                      </span>
                    </div>

                    {ver.changeNote && (
                      <p className="text-xs text-slate-200">{ver.changeNote}</p>
                    )}

                    {ver.changedSections.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ver.changedSections.map((sec) => (
                          <span
                            key={sec}
                            className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[10px] text-slate-300 font-bold"
                          >
                            {CMS_SECTION_LABELS[sec] || sec}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => setInspectVersion(ver)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                    >
                      مشاهده اسنپ‌شات
                    </button>

                    {!isLive && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleRollback(ver)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold disabled:opacity-40 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {busyAction === `rollback:${ver.id}`
                            ? "در حال بازگردانی..."
                            : "بازگردانی ۱ کلیکی"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Extensibility Footer Note */}
      <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          هسته Prisma-Native CMS فاز ۱ فعال است (نسخه‌بندی اتمی، Draft Mode، زمان‌بندی، RBAC و کتابخانه رسانه).
        </span>
        <span className="text-amber-300/80 font-bold">
          آماده اتصال به فاز ۲ (صفحه‌ساز بصری Puck) و فاز ۳ (مجله Tiptap)
        </span>
      </div>
    </div>
  );
}
