import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Clock, Tag } from "lucide-react";
import { listPublishedGuides } from "@/lib/seo/guideService";
import { buildExploreCollectionJsonLd } from "@/lib/seo/jsonLd";
import {
  GUIDE_CATEGORY_META,
  type GuideCategory,
  VALID_GUIDE_CATEGORIES,
  buildGuideUrl,
  parseJsonStringArray,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "مجله و راهنمای هوشمند مسکن | خرید، تهاتر، مشارکت و سند • یه خونه",
  description:
    "مقالات تخصصی، چک‌لیست‌های حقوقی، راهنمای تهاتر ملک، مشارکت در ساخت و نکات خرید و اجاره امن در مجله تخصصی سامانه یه خونه.",
  alternates: { canonical: "/guide" },
};

export default async function GuideIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const sp = await searchParams;
  const activeCategory =
    sp.category && (VALID_GUIDE_CATEGORIES as readonly string[]).includes(sp.category)
      ? (sp.category as GuideCategory)
      : undefined;

  const articles = await listPublishedGuides({ category: activeCategory }).catch(() => []);

  const jsonLd = buildExploreCollectionJsonLd({
    title: "مجله و راهنمای هوشمند مسکن | یه خونه",
    description:
      "مجموعه مقالات تخصصی خرید آپارتمان، تهاتر، مشارکت در ساخت، رهن و اجاره و استعلام سند.",
    canonicalPath: "/guide",
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "مجله و راهنمای مسکن", url: "/guide" },
    ],
    properties: [],
  });

  return (
    <SeoPageShell activeNav="guide">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-sky-950/60 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-300 text-xs font-bold">
          <BookOpen className="w-3.5 h-3.5" />
          <span>دانشنامه معاملات هوشمند مسکن</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          مجله و راهنمای مسکن یه خونه
        </h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
          راهنماهای کاربردی برای خرید امن، محاسبه سرک تهاتر، تنظیم قرارداد مشارکت در ساخت، استعلام سند و تحلیل هوشمند بازار محله‌ها.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href="/guide"
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              !activeCategory
                ? "bg-white text-slate-950 border-white"
                : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
            }`}
          >
            همه موضوعات
          </Link>
          {VALID_GUIDE_CATEGORIES.map((cat) => (
            <Link
              key={cat}
              href={`/guide?category=${encodeURIComponent(cat)}`}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                activeCategory === cat
                  ? GUIDE_CATEGORY_META[cat].badgeClass
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              {GUIDE_CATEGORY_META[cat].labelFa}
            </Link>
          ))}
        </div>
      </section>

      {articles.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-10 text-center space-y-2">
          <h2 className="text-base font-black text-white">مقاله‌ای در این دسته‌بندی منتشر نشده است</h2>
          <Link
            href="/guide"
            className="inline-flex px-4 py-2 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold mt-2"
          >
            مشاهده همه مقالات
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {articles.map((article) => {
            const catMeta =
              GUIDE_CATEGORY_META[article.category as GuideCategory] ||
              GUIDE_CATEGORY_META.buying_guide;
            const tags = parseJsonStringArray(article.tags).slice(0, 3);
            return (
              <Link
                key={article.id}
                href={buildGuideUrl(article.slug)}
                className="group rounded-3xl overflow-hidden bg-slate-900/75 border border-slate-800 hover:border-sky-500/45 transition-all flex flex-col"
              >
                {article.coverImageUrl && (
                  <div className="relative h-44 w-full overflow-hidden bg-slate-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={article.coverImageUrl}
                      alt={article.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                )}
                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${catMeta.badgeClass}`}
                      >
                        {catMeta.labelFa}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        {toFaDigits(article.readingMinutes)} دقیقه مطالعه
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-black text-white group-hover:text-sky-300 transition-colors leading-snug">
                      {article.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-3">
                      {article.excerpt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                        >
                          <Tag className="w-3 h-3 text-slate-500" />
                          {t}
                        </span>
                      ))}
                    </div>
                    <span className="text-xs font-bold text-sky-300 shrink-0">
                      مطالعه ←
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </SeoPageShell>
  );
}
