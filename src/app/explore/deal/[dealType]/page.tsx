import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getModuleStates } from "@/lib/modules/moduleService";
import { getExploreScopeData } from "@/lib/seo/marketPulse";
import { buildExploreCollectionJsonLd } from "@/lib/seo/jsonLd";
import {
  DEAL_SEO_META,
  type DealSeoSlug,
  VALID_DEAL_SEO_SLUGS,
  buildExploreCityUrl,
  buildExploreDealUrl,
  buildExploreOgImageUrl,
  isValidDealSeoSlug,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import MarketPulseSection from "@/components/seo/MarketPulseSection";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";
import RelatedGuidesStrip from "@/components/seo/RelatedGuidesStrip";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ dealType: string }>;
}): Promise<Metadata> {
  const { dealType } = await params;
  if (!isValidDealSeoSlug(dealType)) {
    return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }
  const meta = DEAL_SEO_META[dealType];
  return {
    title: `${meta.titlePrefix} در ایران | یه خونه`,
    description: meta.descriptionTemplate("سراسر ایران"),
    alternates: { canonical: buildExploreDealUrl(dealType) },
    openGraph: {
      title: `${meta.titlePrefix} در ایران | یه خونه`,
      description: meta.descriptionTemplate("سراسر ایران"),
      images: [buildExploreOgImageUrl({ deal: dealType })],
    },
  };
}

export default async function ExploreDealPage({
  params,
  searchParams,
}: {
  params: Promise<{ dealType: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { dealType } = await params;
  const sp = await searchParams;
  if (!isValidDealSeoSlug(dealType)) {
    notFound();
  }

  const moduleSnapshot = await getModuleStates().catch(() => null);
  const disabledDeals: DealSeoSlug[] = [];
  if (moduleSnapshot?.states.barter?.status === "disabled") disabledDeals.push("barter");
  if (moduleSnapshot?.states.partnership?.status === "disabled") {
    disabledDeals.push("partnership");
  }

  if (disabledDeals.includes(dealType)) {
    return (
      <SeoPageShell activeNav="explore">
        <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-8 sm:p-12 text-center space-y-3">
          <h1 className="text-xl font-black text-white">
            بخش {DEAL_SEO_META[dealType].labelFa} موقتاً غیرفعال است
          </h1>
          <p className="text-sm text-slate-400">
            این ماژول توسط مدیریت سامانه به‌صورت موقت متوقف شده است. می‌توانید سایر دسته‌بندی‌های ملکی را بررسی کنید.
          </p>
          <Link
            href="/explore"
            className="inline-flex px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
          >
            بازگشت به کاوش املاک
          </Link>
        </div>
      </SeoPageShell>
    );
  }

  const meta = DEAL_SEO_META[dealType];
  const page = Math.max(1, Number(sp.page) || 1);
  const scope = await getExploreScopeData({ deal: dealType, page, pageSize: 24, disabledDeals });

  const canonicalPath = buildExploreDealUrl(dealType);
  const jsonLd = buildExploreCollectionJsonLd({
    title: `${meta.titlePrefix} در ایران`,
    description: meta.descriptionTemplate("سراسر ایران"),
    canonicalPath,
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "کاوش املاک", url: "/explore" },
      { name: meta.labelFa, url: canonicalPath },
    ],
    properties: scope.properties.map((p) => ({ id: p.id, title: p.title })),
    faqs: scope.faqs,
  });

  const activeDeals = VALID_DEAL_SEO_SLUGS.filter((d) => !disabledDeals.includes(d));

  return (
    <SeoPageShell activeNav="explore">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-indigo-950/70 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-4">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <Link href="/" className="hover:text-amber-300">یه خونه</Link>
          <span>/</span>
          <Link href="/explore" className="hover:text-amber-300">کاوش املاک</Link>
          <span>/</span>
          <span className="text-amber-300 font-bold">{meta.labelFa}</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-black text-white">{meta.titlePrefix} در سراسر ایران</h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">{meta.heroSubtitle}</p>

        <div className="flex flex-wrap gap-2 pt-1">
          {activeDeals.map((d) => (
            <Link
              key={d}
              href={buildExploreDealUrl(d)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                d === dealType
                  ? DEAL_SEO_META[d].badgeClass
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              {DEAL_SEO_META[d].labelFa} ({toFaDigits(scope.countsByDeal[d])})
            </Link>
          ))}
        </div>
      </section>

      {scope.activeCities.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400" />
            <span>{meta.titlePrefix} بر اساس شهر</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {scope.activeCities.map((c) => (
              <Link
                key={`${c.province}-${c.city}`}
                href={buildExploreCityUrl(c.province, c.city, { deal: dealType })}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-xs font-bold text-slate-200 transition-colors"
              >
                {c.city} ({toFaDigits(c.count)})
              </Link>
            ))}
          </div>
        </section>
      )}

      <ExploreListingGrid properties={scope.properties} />

      {scope.totalPages > 1 && (
        <nav aria-label="صفحه‌بندی نتایج" className="flex items-center justify-center gap-2 pt-2">
          {page > 1 && (
            <Link
              href={`${canonicalPath}?page=${page - 1}`}
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-xs font-bold"
            >
              صفحه قبل
            </Link>
          )}
          <span className="text-xs text-slate-400 font-bold px-2">
            صفحه {toFaDigits(page)} از {toFaDigits(scope.totalPages)}
          </span>
          {page < scope.totalPages && (
            <Link
              href={`${canonicalPath}?page=${page + 1}`}
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-xs font-bold"
            >
              صفحه بعد
            </Link>
          )}
        </nav>
      )}

      <MarketPulseSection
        scopeLabel="سراسر ایران"
        totalCount={scope.totalCount}
        countsByDeal={scope.countsByDeal}
        avgPricePerMeter={scope.avgPricePerMeter}
        minTotalPrice={scope.minTotalPrice}
        maxTotalPrice={scope.maxTotalPrice}
        avgMeters={scope.avgMeters}
        faqs={scope.faqs}
      />

      <RelatedGuidesStrip deal={dealType} />
    </SeoPageShell>
  );
}
