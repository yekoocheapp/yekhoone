"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useDialog } from "@/context/DialogContext";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
  Edit3,
} from "lucide-react";
import {
  GUIDE_CATEGORY_META,
  type GuideCategory,
  VALID_GUIDE_CATEGORIES,
  buildGuideUrl,
  parseJsonStringArray,
  toFaDigits,
} from "@/lib/seo/seoConfig";

interface SeoHealthPayload {
  siteUrl: string;
  allowIndexing: boolean;
  googleSiteVerificationConfigured: boolean;
  indexNowConfigured: boolean;
  sitemapUrl: string;
  robotsUrl: string;
  counts: {
    approvedProperties: number;
    activeProvinces: number;
    activeCities: number;
    activeDistricts: number;
    verifiedAgencies: number;
    publishedGuides: number;
    draftGuides: number;
    missingImages: number;
    thinDescriptions: number;
  };
  warnings: Array<{
    id: number;
    title: string;
    location: string;
    issue: string;
  }>;
}

interface GuideArticleItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  coverImageUrl: string | null;
  tags: string;
  relatedCity: string | null;
  relatedDistrict: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  readingMinutes: number;
  status: string;
  authorName: string;
  publishedAt: string | null;
  updatedAt: string;
}

interface GuideFormState {
  id?: string;
  title: string;
  slug: string;
  category: GuideCategory;
  status: "draft" | "published";
  excerpt: string;
  content: string;
  tags: string;
  relatedCity: string;
  relatedDistrict: string;
  coverImageUrl: string;
  seoTitle: string;
  seoDescription: string;
}

const EMPTY_FORM: GuideFormState = {
  title: "",
  slug: "",
  category: "buying_guide",
  status: "draft",
  excerpt: "",
  content: "",
  tags: "",
  relatedCity: "تهران",
  relatedDistrict: "",
  coverImageUrl: "",
  seoTitle: "",
  seoDescription: "",
};

export default function AdminSeoGuidesPanel({
  canEditSeo,
  canPublishSeo,
  showToast,
}: {
  canEditSeo: boolean;
  canPublishSeo: boolean;
  showToast?: (msg: string) => void;
}) {
  const { confirm } = useDialog();
  const [health, setHealth] = useState<SeoHealthPayload | null>(null);
  const [guides, setGuides] = useState<GuideArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pinging, setPinging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<GuideFormState>(EMPTY_FORM);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, gRes] = await Promise.all([
        fetch("/api/admin/seo/health", { cache: "no-store" }),
        fetch("/api/admin/guides", { cache: "no-store" }),
      ]);
      const hJson = await hRes.json();
      const gJson = await gRes.json();
      if (!hRes.ok) throw new Error(hJson?.error || "خطا در دریافت وضعیت سئو");
      if (!gRes.ok) throw new Error(gJson?.error || "خطا در دریافت مقالات");
      setHealth(hJson.health || null);
      setGuides(Array.isArray(gJson.guides) ? gJson.guides : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بارگذاری اطلاعات سئو و مجله");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handlePingIndexNow = async () => {
    setPinging(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/seo/health", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "خطا در ارسال سیگنال ایندکس");
      showToast?.(data.message || "نقشه سایت با موفقیت بروزرسانی شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در بروزرسانی نقشه سایت");
    } finally {
      setPinging(false);
    }
  };

  const openCreateModal = () => {
    setForm({ ...EMPTY_FORM, status: canPublishSeo ? "published" : "draft" });
    setModalOpen(true);
  };

  const openEditModal = (guide: GuideArticleItem) => {
    setForm({
      id: guide.id,
      title: guide.title,
      slug: guide.slug,
      category: (VALID_GUIDE_CATEGORIES.includes(guide.category as GuideCategory)
        ? guide.category
        : "buying_guide") as GuideCategory,
      status: guide.status === "published" ? "published" : "draft",
      excerpt: guide.excerpt,
      content: guide.content,
      tags: parseJsonStringArray(guide.tags).join("، "),
      relatedCity: guide.relatedCity || "",
      relatedDistrict: guide.relatedDistrict || "",
      coverImageUrl: guide.coverImageUrl || "",
      seoTitle: guide.seoTitle || "",
      seoDescription: guide.seoDescription || "",
    });
    setModalOpen(true);
  };

  const handleSaveGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/admin/guides/${form.id}` : "/api/admin/guides";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "خطا در ذخیره مقاله");
      showToast?.(isEdit ? "مقاله با موفقیت ویرایش شد." : "مقاله جدید با موفقیت ثبت شد.");
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ذخیره مقاله");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGuide = async (guide: GuideArticleItem) => {
    const ok = await confirm({
      title: "حذف دائمی مقاله",
      message: `آیا از حذف دائمی مقاله «${guide.title}» مطمئن هستید؟`,
      confirmLabel: "حذف مقاله",
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/guides/${guide.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "خطا در حذف مقاله");
      showToast?.("مقاله حذف شد.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف مقاله");
    }
  };

  const filteredGuides = guides.filter((g) => {
    if (statusFilter !== "all" && g.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      return (
        g.title.toLowerCase().includes(q) ||
        g.excerpt.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const checklist = health
    ? [
        { label: "نقشه سایت پویا (Sitemap.xml)", ok: true },
        { label: "فایل خزش هوشمند (Robots.txt)", ok: health.allowIndexing },
        { label: "داده‌های ساختاریافته JSON-LD", ok: true },
      {
        label: "تأیید مالکیت Search Console",
        ok: health.googleSiteVerificationConfigured,
      },
      { label: "کلید IndexNow (ارسال فوری)", ok: health.indexNowConfigured },
      { label: "فایل llms.txt (هوش مصنوعی / GEO)", ok: true },
      { label: "شاخص زنده قیمت مسکن", ok: true },
      ]
    : [];

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Section 1: SEO Health & Indexation Cockpit */}
      <section className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400" />
              <span>سلامت سئو، ایندکس گوگل و نقشه سایت</span>
            </h2>
            <p className="text-xs text-slate-400">
              پایش زنده صفحات فرود شهر/محله، وضعیت تأیید گوگل، فایل‌های XML و ارسال فوری به IndexNow
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>تازه‌سازی</span>
            </button>
            {canEditSeo && (
              <button
                type="button"
                onClick={() => void handlePingIndexNow()}
                disabled={pinging}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50"
              >
                <Sparkles className={`w-3.5 h-3.5 ${pinging ? "animate-pulse" : ""}`} />
                <span>
                  {pinging ? "در حال ارسال..." : "بروزرسانی Sitemap و پینگ IndexNow"}
                </span>
              </button>
            )}
          </div>
        </div>

        {health && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                { label: "آگهی‌های قابل ایندکس", value: health.counts.approvedProperties, cls: "text-amber-300" },
                { label: "استان‌های فعال", value: health.counts.activeProvinces, cls: "text-sky-300" },
                { label: "شهرهای فعال", value: health.counts.activeCities, cls: "text-indigo-300" },
                { label: "محله‌های دارای فایل", value: health.counts.activeDistricts, cls: "text-emerald-300" },
                { label: "دپارتمان‌های احرازشده", value: health.counts.verifiedAgencies, cls: "text-teal-300" },
                { label: "مقالات منتشرشده", value: health.counts.publishedGuides, cls: "text-violet-300" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800"
                >
                  <div className="text-[11px] text-slate-400 font-medium">{stat.label}</div>
                  <div className={`text-xl font-black mt-1 ${stat.cls}`}>
                    {toFaDigits(stat.value)}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {checklist.map((item) => (
                <span
                  key={item.label}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    item.ok
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                  }`}
                >
                  {item.ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>{item.label}</span>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80 text-xs">
              <span className="text-slate-400 font-bold ml-1">لینک‌های مستقیم بررسی:</span>
              {[
                { label: "sitemap.xml", href: "/sitemap.xml" },
                { label: "robots.txt", href: "/robots.txt" },
                { label: "llms.txt", href: "/llms.txt" },
                { label: "شاخص قیمت مسکن", href: "/price-index" },
                { label: "مقایسه محله‌ها", href: "/compare" },
                { label: "هاب کاوش شهرها", href: "/explore" },
                { label: "ویترین دپارتمان‌ها", href: "/agencies" },
                { label: "مجله مسکن", href: "/guide" },
              ].map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-500/40 text-slate-300 hover:text-amber-300 font-bold transition-colors"
                >
                  <span>{l.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>

            {(health.counts.thinDescriptions > 0 || health.counts.missingImages > 0) && (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2.5">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>
                    هشدار کیفیت سئو: {toFaDigits(health.counts.thinDescriptions)} آگهی با توضیحات کوتاه و{" "}
                    {toFaDigits(health.counts.missingImages)} آگهی بدون تصویر شناسایی شد.
                  </span>
                </div>
                {health.warnings.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {health.warnings.slice(0, 8).map((w) => (
                      <Link
                        key={w.id}
                        href={`/property/${w.id}`}
                        target="_blank"
                        className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-amber-500/25 text-[11px] text-slate-200 hover:text-amber-300 transition-colors"
                      >
                        #{toFaDigits(w.id)} {w.title} ({w.location})
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* Section 2: Housing Guide / Magazine CRUD */}
      <section className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-sky-400" />
              <span>مدیریت مجله و راهنمای مسکن</span>
            </h2>
            <p className="text-xs text-slate-400">
              انتشار مقالات آموزشی برای جذب جستجوهای ارزشمند خرید، تهاتر، مشارکت در ساخت و استعلام سند
            </p>
          </div>
          {canEditSeo && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>نوشتن مقاله جدید</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="جستجو در عنوان یا نامک مقالات..."
              className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(["all", "published", "draft"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  statusFilter === st
                    ? "bg-white text-slate-950 border-white"
                    : "bg-slate-950 border-slate-800 text-slate-300"
                }`}
              >
                {st === "all" ? "همه" : st === "published" ? "منتشرشده" : "پیش‌نویس"}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredGuides.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-400">
              مقاله‌ای مطابق فیلتر فعلی یافت نشد.
            </div>
          ) : (
            filteredGuides.map((g) => {
              const catMeta =
                GUIDE_CATEGORY_META[g.category as GuideCategory] ||
                GUIDE_CATEGORY_META.buying_guide;
              return (
                <div
                  key={g.id}
                  className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${catMeta.badgeClass}`}
                      >
                        {catMeta.labelFa}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          g.status === "published"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                            : "bg-slate-800 text-slate-300 border-slate-700"
                        }`}
                      >
                        {g.status === "published" ? "منتشرشده" : "پیش‌نویس"}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {toFaDigits(g.readingMinutes)} دقیقه مطالعه
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-white truncate">{g.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-1">{g.excerpt}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {g.status === "published" && (
                      <Link
                        href={buildGuideUrl(g.slug)}
                        target="_blank"
                        className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-sky-300"
                        title="مشاهده مقاله در سایت"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    )}
                    {canEditSeo && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(g)}
                          className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-amber-300 cursor-pointer"
                          title="ویرایش مقاله"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteGuide(g)}
                          className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-500/40 text-rose-300 cursor-pointer"
                          title="حذف مقاله"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Modal: Create / Edit Guide Article */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto yk-scroll-right bg-black/80 backdrop-blur-sm">
          <div
            dir="rtl"
            className="min-h-full flex items-start sm:items-center justify-center p-4"
            onClick={() => setModalOpen(false)}
          >
          <div
            className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden max-w-3xl w-full p-5 sm:p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-white">
                {form.id ? "ویرایش مقاله مجله" : "ایجاد مقاله جدید در مجله مسکن"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveGuide} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">عنوان مقاله *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">نامک (Slug اختیاری)</label>
                  <input
                    value={form.slug}
                    onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                    placeholder="تولید خودکار از روی عنوان"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">دسته‌بندی</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value as GuideCategory }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    {VALID_GUIDE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {GUIDE_CATEGORY_META[c].labelFa}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">وضعیت انتشار</label>
                  <select
                    value={form.status}
                    disabled={!canPublishSeo && form.status !== "published"}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        status: e.target.value === "published" ? "published" : "draft",
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="draft">پیش‌نویس</option>
                    {canPublishSeo && <option value="published">منتشرشده (قابل ایندکس)</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">خلاصه کوتاه (Excerpt) *</label>
                <textarea
                  required
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  متن اصلی مقاله *{" "}
                  <span className="text-slate-500 font-normal">
                    (برای تیتر از <code dir="ltr">## </code> و برای لیست از <code dir="ltr">- </code> استفاده کنید)
                  </span>
                </label>
                <textarea
                  required
                  rows={9}
                  value={form.content}
                  onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">برچسب‌ها (با ویرگول)</label>
                  <input
                    value={form.tags}
                    onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
                    placeholder="تهاتر، سند، تهران"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">شهر مرتبط</label>
                  <input
                    value={form.relatedCity}
                    onChange={(e) => setForm((p) => ({ ...p, relatedCity: e.target.value }))}
                    placeholder="تهران"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">محله مرتبط (اختیاری)</label>
                  <input
                    value={form.relatedDistrict}
                    onChange={(e) => setForm((p) => ({ ...p, relatedDistrict: e.target.value }))}
                    placeholder="سعادت‌آباد"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">عنوان سئو (اختیاری)</label>
                  <input
                    value={form.seoTitle}
                    onChange={(e) => setForm((p) => ({ ...p, seoTitle: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">تصویر کاور (URL داخلی یا https)</label>
                  <input
                    dir="ltr"
                    value={form.coverImageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                    placeholder="/tehran-night-hero.jpg"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">توضیحات متا سئو (اختیاری)</label>
                <textarea
                  rows={2}
                  value={form.seoDescription}
                  onChange={(e) => setForm((p) => ({ ...p, seoDescription: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer disabled:opacity-50"
                >
                  {saving ? "در حال ذخیره..." : "ذخیره مقاله"}
                </button>
              </div>
            </form>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
