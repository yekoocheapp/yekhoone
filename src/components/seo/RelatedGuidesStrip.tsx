import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Clock } from "lucide-react";
import prisma from "@/lib/prisma";
import { ensureStarterGuides } from "@/lib/seo/guideService";
import {
  type DealSeoSlug,
  GUIDE_CATEGORY_META,
  type GuideCategory,
  buildGuideUrl,
  toFaDigits,
} from "@/lib/seo/seoConfig";

function mapDealToGuideCategory(deal?: DealSeoSlug): GuideCategory | undefined {
  switch (deal) {
    case "barter":
      return "barter";
    case "partnership":
      return "partnership";
    case "rent":
      return "rent";
    case "sale":
      return "buying_guide";
    default:
      return undefined;
  }
}

export default async function RelatedGuidesStrip({
  city,
  deal,
  title = "راهنماها و مقالات مرتبط در مجله یه خونه",
  limit = 3,
}: {
  city?: string;
  deal?: DealSeoSlug;
  title?: string;
  limit?: number;
}) {
  await ensureStarterGuides().catch(() => {});
  const preferredCategory = mapDealToGuideCategory(deal);

  const allPublished = await prisma.guideArticle
    .findMany({
      where: { status: "published" },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        category: true,
        relatedCity: true,
        readingMinutes: true,
        publishedAt: true,
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 24,
    })
    .catch(() => []);

  if (allPublished.length === 0) return null;

  // Score by category & city relevance while keeping freshness order
  const scored = [...allPublished].sort((a, b) => {
    const scoreA =
      (preferredCategory && a.category === preferredCategory ? 2 : 0) +
      (city && a.relatedCity === city ? 1 : 0);
    const scoreB =
      (preferredCategory && b.category === preferredCategory ? 2 : 0) +
      (city && b.relatedCity === city ? 1 : 0);
    return scoreB - scoreA;
  });

  const picked = scored.slice(0, limit);

  return (
    <section
      aria-label={title}
      className="rounded-3xl bg-slate-900/55 border border-slate-800/90 p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-sky-400" />
          <span>{title}</span>
        </h2>
        <Link
          href="/guide"
          className="inline-flex items-center gap-1 text-xs font-bold text-sky-300 hover:text-sky-200 transition-colors"
        >
          <span>همه مقالات مجله</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {picked.map((article) => {
          const catMeta =
            GUIDE_CATEGORY_META[article.category as GuideCategory] ||
            GUIDE_CATEGORY_META.buying_guide;
          return (
            <Link
              key={article.id}
              href={buildGuideUrl(article.slug)}
              className="group p-4 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-sky-500/45 transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold border ${catMeta.badgeClass}`}
                  >
                    {catMeta.labelFa}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Clock className="w-3 h-3" />
                    {toFaDigits(article.readingMinutes)} دقیقه
                  </span>
                </div>
                <h3 className="text-xs sm:text-sm font-black text-white group-hover:text-sky-300 transition-colors line-clamp-2 leading-snug">
                  {article.title}
                </h3>
                <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                  {article.excerpt}
                </p>
              </div>
              <span className="text-[11px] font-bold text-sky-300 group-hover:text-sky-200">
                مطالعه راهنما ←
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
