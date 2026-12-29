import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, MapPin, Tag } from "lucide-react";
import { IRAN_PROVINCES } from "@/data/iranLocations";
import { getPublishedGuideBySlug, listPublishedGuides } from "@/lib/seo/guideService";
import { buildGuideArticleJsonLd } from "@/lib/seo/jsonLd";
import {
  GUIDE_CATEGORY_META,
  type GuideCategory,
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  buildGuideUrl,
  parseJsonStringArray,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";

export const dynamic = "force-dynamic";

function resolveProvinceByCity(city?: string | null): string | null {
  if (!city) return null;
  const match = IRAN_PROVINCES.find((p) => p.cities.includes(city));
  return match ? match.name : null;
}

/**
 * Pure-React structured content renderer (headings `## `, bullets `- `, paragraphs).
 * Intentionally avoids dangerouslySetInnerHTML for strict XSS safety.
 */
function renderGuideContent(rawContent: string) {
  const blocks = String(rawContent || "")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    if (block.startsWith("## ")) {
      return (
        <h2
          key={idx}
          className="text-lg sm:text-xl font-black text-white pt-3 border-t border-slate-800/70 first:border-t-0 first:pt-0"
        >
          {block.replace(/^##\s+/, "").trim()}
        </h2>
      );
    }

    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const hasHeadingLine = lines[0]?.startsWith("## ");
    if (hasHeadingLine) {
      const heading = lines[0].replace(/^##\s+/, "").trim();
      const rest = lines.slice(1);
      const restIsList = rest.length > 0 && rest.every((l) => l.startsWith("- "));
      return (
        <div key={idx} className="space-y-3 pt-2">
          <h2 className="text-lg sm:text-xl font-black text-white">{heading}</h2>
          {restIsList ? (
            <ul className="space-y-2 pr-5 list-disc marker:text-amber-400 text-sm text-slate-300 leading-relaxed">
              {rest.map((item, i) => (
                <li key={i}>{item.replace(/^-\s+/, "").trim()}</li>
              ))}
            </ul>
          ) : (
            rest.map((line, i) => (
              <p key={i} className="text-sm sm:text-base text-slate-300 leading-8">
                {line}
              </p>
            ))
          )}
        </div>
      );
    }

    if (lines.every((l) => l.startsWith("- "))) {
      return (
        <ul
          key={idx}
          className="space-y-2 pr-5 list-disc marker:text-amber-400 text-sm sm:text-base text-slate-300 leading-relaxed"
        >
          {lines.map((item, i) => (
            <li key={i}>{item.replace(/^-\s+/, "").trim()}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={idx} className="text-sm sm:text-base text-slate-300 leading-8">
        {lines.join(" ")}
      </p>
    );
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedGuideBySlug(slug).catch(() => null);
  if (!article) {
    return { title: "مقاله یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }
  const title = article.seoTitle || `${article.title} | مجله یه خونه`;
  const description = article.seoDescription || article.excerpt;

  return {
    title,
    description,
    alternates: { canonical: buildGuideUrl(article.slug) },
    openGraph: {
      type: "article",
      locale: "fa_IR",
      title,
      description,
      images: [article.coverImageUrl || "/tehran-night-hero.jpg"],
    },
  };
}

export default async function GuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getPublishedGuideBySlug(slug).catch(() => null);
  if (!article) {
    notFound();
  }

  const relatedGuides = (await listPublishedGuides({ limit: 5 }).catch(() => [])).filter(
    (g) => g.id !== article.id
  ).slice(0, 3);

  const catMeta =
    GUIDE_CATEGORY_META[article.category as GuideCategory] ||
    GUIDE_CATEGORY_META.buying_guide;
  const tags = parseJsonStringArray(article.tags);
  const relatedProvince = resolveProvinceByCity(article.relatedCity);

  const jsonLd = buildGuideArticleJsonLd({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    coverImageUrl: article.coverImageUrl,
    authorName: article.authorName,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    categoryLabel: catMeta.labelFa,
  });

  return (
    <SeoPageShell activeNav="guide">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article className="max-w-4xl mx-auto w-full space-y-6">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <Link href="/" className="hover:text-amber-300">یه خونه</Link>
          <span>/</span>
          <Link href="/guide" className="hover:text-amber-300">مجله مسکن</Link>
          <span>/</span>
          <span className="text-sky-300 font-bold line-clamp-1">{article.title}</span>
        </nav>

        <header className="rounded-3xl bg-slate-900/75 border border-slate-800 p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span
              className={`px-2.5 py-0.5 rounded-full font-bold border ${catMeta.badgeClass}`}
            >
              {catMeta.labelFa}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              {toFaDigits(article.readingMinutes)} دقیقه مطالعه
            </span>
            <span className="text-slate-500">نویسنده: {article.authorName}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-white leading-snug">
            {article.title}
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {article.excerpt}
          </p>

          {article.coverImageUrl && (
            <div className="rounded-2xl overflow-hidden border border-slate-800 max-h-96 bg-slate-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.coverImageUrl}
                alt={article.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </header>

        <div className="rounded-3xl bg-slate-900/55 border border-slate-800 p-6 sm:p-8 space-y-4">
          {renderGuideContent(article.content)}
        </div>

        {(tags.length > 0 || (article.relatedCity && relatedProvince)) && (
          <div className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 space-y-4">
            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Tag className="w-3.5 h-3.5 text-slate-400" />
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {article.relatedCity && relatedProvince && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                <MapPin className="w-4 h-4 text-amber-400" />
                <span className="text-xs text-slate-300 font-bold">
                  جستجوی مستقیم فایل‌های مرتبط:
                </span>
                <Link
                  href={buildExploreCityUrl(relatedProvince, article.relatedCity)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold hover:bg-amber-500/25 transition-colors"
                >
                  املاک {article.relatedCity}
                </Link>
                {article.relatedDistrict && (
                  <Link
                    href={buildExploreDistrictUrl(
                      relatedProvince,
                      article.relatedCity,
                      article.relatedDistrict
                    )}
                    className="px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-300 text-xs font-bold hover:bg-sky-500/25 transition-colors"
                  >
                    محله {article.relatedDistrict}
                  </Link>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <Link
            href="/guide"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-amber-300 transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>بازگشت به فهرست مقالات مجله</span>
          </Link>
          <Link
            href="/explore"
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors"
          >
            کاوش آگهی‌های فعال
          </Link>
        </div>

        {relatedGuides.length > 0 && (
          <section className="pt-4 border-t border-slate-800 space-y-3">
            <h2 className="text-base font-black text-white">سایر مقالات راهنما</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {relatedGuides.map((rg) => (
                <Link
                  key={rg.id}
                  href={buildGuideUrl(rg.slug)}
                  className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-sky-500/40 transition-colors space-y-1.5"
                >
                  <div className="text-xs font-black text-white line-clamp-2">{rg.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {toFaDigits(rg.readingMinutes)} دقیقه مطالعه
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </SeoPageShell>
  );
}
