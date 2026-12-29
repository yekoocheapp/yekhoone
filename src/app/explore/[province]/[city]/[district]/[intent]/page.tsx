import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrendingUp } from "lucide-react";
import { getModuleStates } from "@/lib/modules/moduleService";
import { getExploreScopeData } from "@/lib/seo/marketPulse";
import { buildExploreCollectionJsonLd } from "@/lib/seo/jsonLd";
import {
  type DealSeoSlug,
  ORDERED_CITY_INTENTS,
  buildExploreCityUrl,
  buildExploreDistrictIntentUrl,
  buildExploreDistrictUrl,
  buildExploreOgImageUrl,
  buildExploreProvinceUrl,
  buildPriceIndexUrl,
  resolveCityFromParam,
  resolveCityIntentSlug,
  resolveProvinceFromParam,
  safeDecodeSegment,
  serializeJsonLd,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import MarketPulseSection from "@/components/seo/MarketPulseSection";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";

export const dynamic = "force-dynamic";

function decodeDistrictName(raw: string): string {
  return safeDecodeSegment(raw).replace(/-/g, " ").replace(/\s+/g, " ").trim();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ province: string; city: string; district: string; intent: string }>;
}): Promise<Metadata> {
  const { province, city, district, intent } = await params;
  const provData = resolveProvinceFromParam(province);
  if (!provData) return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };
  const cityName = resolveCityFromParam(provData, city);
  if (!cityName) return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };
  if (resolveCityIntentSlug(district)) {
    return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }
  const intentMeta = resolveCityIntentSlug(intent);
  if (!intentMeta) return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };

  const districtName = decodeDistrictName(district);
  const scopeLabel = `${districtName}، ${cityName}`;
  const scope = await getExploreScopeData({
    province: provData.name,
    city: cityName,
    district: districtName,
    deal: intentMeta.deal,
    propertyType: intentMeta.propertyType,
    pageSize: 6,
  });

  const canonicalPath = buildExploreDistrictIntentUrl(
    provData.name,
    cityName,
    districtName,
    intentMeta.slug
  );
  const ogImg = buildExploreOgImageUrl({
    province: provData.name,
    city: cityName,
    district: districtName,
    intent: intentMeta.slug,
  });

  return {
    title: `${intentMeta.titlePrefix} در ${scopeLabel} | یه خونه`,
    description: intentMeta.descriptionTemplate(scopeLabel),
    alternates: { canonical: canonicalPath },
    // Smart thin-content guard
    robots: scope.totalCount > 0 ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: `${intentMeta.titlePrefix} در ${scopeLabel} | یه خونه`,
      description: intentMeta.descriptionTemplate(scopeLabel),
      images: [ogImg],
    },
  };
}

export default async function ExploreDistrictIntentPage({
  params,
}: {
  params: Promise<{ province: string; city: string; district: string; intent: string }>;
}) {
  const { province, city, district, intent } = await params;
  const provData = resolveProvinceFromParam(province);
  if (!provData) notFound();
  const cityName = resolveCityFromParam(provData, city);
  if (!cityName) notFound();
  if (resolveCityIntentSlug(district)) notFound();
  const intentMeta = resolveCityIntentSlug(intent);
  if (!intentMeta) notFound();

  const districtName = decodeDistrictName(district);
  if (!districtName) notFound();

  const moduleSnapshot = await getModuleStates().catch(() => null);
  const disabledDeals: DealSeoSlug[] = [];
  if (moduleSnapshot?.states.barter?.status === "disabled") disabledDeals.push("barter");
  if (moduleSnapshot?.states.partnership?.status === "disabled") {
    disabledDeals.push("partnership");
  }

  const scope = await getExploreScopeData({
    province: provData.name,
    city: cityName,
    district: districtName,
    deal: intentMeta.deal,
    propertyType: intentMeta.propertyType,
    pageSize: 24,
    disabledDeals,
  });

  const scopeLabel = `${districtName}، ${cityName}`;
  const heading = `${intentMeta.titlePrefix} در محله ${scopeLabel}`;
  const canonicalPath = buildExploreDistrictIntentUrl(
    provData.name,
    cityName,
    districtName,
    intentMeta.slug
  );

  const jsonLd = buildExploreCollectionJsonLd({
    title: heading,
    description: intentMeta.descriptionTemplate(scopeLabel),
    canonicalPath,
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "کاوش املاک", url: "/explore" },
      { name: `استان ${provData.name}`, url: buildExploreProvinceUrl(provData.name) },
      { name: cityName, url: buildExploreCityUrl(provData.name, cityName) },
      { name: districtName, url: buildExploreDistrictUrl(provData.name, cityName, districtName) },
      { name: intentMeta.labelFa, url: canonicalPath },
    ],
    properties: scope.properties.map((p) => ({ id: p.id, title: p.title })),
    faqs: scope.faqs,
  });

  const siblingIntents = ORDERED_CITY_INTENTS.filter(
    (i) => !disabledDeals.includes(i.deal)
  );

  return (
    <SeoPageShell activeNav="explore">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-indigo-950/75 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-4">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <Link href="/" className="hover:text-amber-300">یه خونه</Link>
          <span>/</span>
          <Link href="/explore" className="hover:text-amber-300">کاوش املاک</Link>
          <span>/</span>
          <Link href={buildExploreProvinceUrl(provData.name)} className="hover:text-amber-300">
            {provData.name}
          </Link>
          <span>/</span>
          <Link href={buildExploreCityUrl(provData.name, cityName)} className="hover:text-amber-300">
            {cityName}
          </Link>
          <span>/</span>
          <Link
            href={buildExploreDistrictUrl(provData.name, cityName, districtName)}
            className="hover:text-amber-300"
          >
            {districtName}
          </Link>
          <span>/</span>
          <span className="text-amber-300 font-bold">{intentMeta.labelFa}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black text-white">{heading}</h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              {intentMeta.descriptionTemplate(scopeLabel)}
            </p>
          </div>
          <Link
            href={buildPriceIndexUrl(cityName)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold shrink-0"
          >
            <TrendingUp className="w-4 h-4" />
            <span>شاخص قیمت {cityName}</span>
          </Link>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {siblingIntents.map((item) => (
            <Link
              key={item.slug}
              href={buildExploreDistrictIntentUrl(
                provData.name,
                cityName,
                districtName,
                item.slug
              )}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                item.slug === intentMeta.slug
                  ? "bg-amber-500 text-slate-950 border-amber-400"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-amber-500/40"
              }`}
            >
              {item.labelFa}
            </Link>
          ))}
        </div>
      </section>

      <ExploreListingGrid
        properties={scope.properties}
        emptyTitle={`فعلاً فایلی برای ${intentMeta.labelFa} در ${districtName} منتشر نشده است`}
        emptyHint={`می‌توانید سایر محله‌های ${cityName} یا کل آگهی‌های ${districtName} را مشاهده کنید.`}
      />

      <MarketPulseSection
        scopeLabel={scopeLabel}
        totalCount={scope.totalCount}
        countsByDeal={scope.countsByDeal}
        avgPricePerMeter={scope.avgPricePerMeter}
        minTotalPrice={scope.minTotalPrice}
        maxTotalPrice={scope.maxTotalPrice}
        avgMeters={scope.avgMeters}
        faqs={scope.faqs}
      />
    </SeoPageShell>
  );
}
