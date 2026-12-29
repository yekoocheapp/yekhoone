import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Compass, MapPin, TrendingUp } from "lucide-react";
import { getModuleStates } from "@/lib/modules/moduleService";
import { getExploreScopeData } from "@/lib/seo/marketPulse";
import { buildExploreCollectionJsonLd } from "@/lib/seo/jsonLd";
import {
  DEAL_SEO_META,
  type DealSeoSlug,
  ORDERED_CITY_INTENTS,
  VALID_DEAL_SEO_SLUGS,
  VALID_PROPERTY_TYPES_SEO,
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  buildExploreIntentUrl,
  buildExploreOgImageUrl,
  buildExploreProvinceUrl,
  buildPriceIndexUrl,
  isValidDealSeoSlug,
  resolveCityFromParam,
  resolveProvinceFromParam,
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
  searchParams,
}: {
  params: Promise<{ province: string; city: string }>;
  searchParams: Promise<{ deal?: string; propertyType?: string; page?: string }>;
}): Promise<Metadata> {
  const { province, city } = await params;
  const sp = await searchParams;
  const provData = resolveProvinceFromParam(province);
  if (!provData) {
    return { title: "شهر یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }
  const cityName = resolveCityFromParam(provData, city);
  if (!cityName) {
    return { title: "شهر یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }

  const deal = sp.deal && isValidDealSeoSlug(sp.deal) ? sp.deal : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const titleBase = deal
    ? `${DEAL_SEO_META[deal].titlePrefix} در ${cityName} | یه خونه`
    : `خرید، رهن و اجاره، تهاتر و مشارکت در ${cityName} | یه خونه`;
  const description = deal
    ? DEAL_SEO_META[deal].descriptionTemplate(cityName)
    : `جدیدترین آگهی‌های املاک تأییدشده در ${cityName} (استان ${provData.name}) همراه با میانگین قیمت هر متر و فیلتر محله در سامانه یه خونه.`;

  return {
    title: titleBase,
    description,
    alternates: { canonical: buildExploreCityUrl(provData.name, cityName) },
    robots:
      page > 1 || sp.propertyType
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: {
      title: titleBase,
      description,
      images: [
        buildExploreOgImageUrl({
          province: provData.name,
          city: cityName,
          deal,
        }),
      ],
    },
  };
}

export default async function ExploreCityPage({
  params,
  searchParams,
}: {
  params: Promise<{ province: string; city: string }>;
  searchParams: Promise<{ deal?: string; propertyType?: string; page?: string }>;
}) {
  const { province, city } = await params;
  const sp = await searchParams;
  const provData = resolveProvinceFromParam(province);
  if (!provData) notFound();
  const cityName = resolveCityFromParam(provData, city);
  if (!cityName) notFound();

  const moduleSnapshot = await getModuleStates().catch(() => null);
  const disabledDeals: DealSeoSlug[] = [];
  if (moduleSnapshot?.states.barter?.status === "disabled") disabledDeals.push("barter");
  if (moduleSnapshot?.states.partnership?.status === "disabled") {
    disabledDeals.push("partnership");
  }

  const deal =
    sp.deal && isValidDealSeoSlug(sp.deal) && !disabledDeals.includes(sp.deal)
      ? sp.deal
      : undefined;
  const propertyType =
    sp.propertyType && VALID_PROPERTY_TYPES_SEO.includes(sp.propertyType.trim())
      ? sp.propertyType.trim()
      : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const scope = await getExploreScopeData({
    province: provData.name,
    city: cityName,
    deal,
    propertyType,
    page,
    pageSize: 24,
    disabledDeals,
  });

  const canonicalPath = buildExploreCityUrl(provData.name, cityName);
  const heading = deal
    ? `${DEAL_SEO_META[deal].titlePrefix} در ${cityName}`
    : `املاک و مسکن در ${cityName}`;

  const jsonLd = buildExploreCollectionJsonLd({
    title: heading,
    description: deal
      ? DEAL_SEO_META[deal].descriptionTemplate(cityName)
      : `فایل‌های تأییدشده املاک و میانگین قیمت هر متر در ${cityName}.`,
    canonicalPath,
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "کاوش املاک", url: "/explore" },
      { name: `استان ${provData.name}`, url: buildExploreProvinceUrl(provData.name) },
      { name: cityName, url: canonicalPath },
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
          <Link href={buildExploreProvinceUrl(provData.name)} className="hover:text-amber-300">
            {provData.name}
          </Link>
          <span>/</span>
          <span className="text-amber-300 font-bold">{cityName}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black text-white">{heading}</h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              {deal
                ? DEAL_SEO_META[deal].heroSubtitle
                : `مجموعه فایل‌های تأییدشده خرید، رهن و اجاره، تهاتر و مشارکت در ساخت در ${cityName} (استان ${provData.name}).`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href={buildPriceIndexUrl(cityName)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              <span>شاخص قیمت {cityName}</span>
            </Link>
            <Link
              href="/map"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>مشاهده روی نقشه</span>
            </Link>
          </div>
        </div>

        {/* High-Intent Clean Long-Tail Shortcuts */}
        <div className="flex flex-wrap gap-1.5">
          {ORDERED_CITY_INTENTS.filter((i) => !disabledDeals.includes(i.deal)).map((intent) => (
            <Link
              key={intent.slug}
              href={buildExploreIntentUrl(provData.name, cityName, intent.slug)}
              className="px-3 py-1.5 rounded-xl bg-slate-950/85 border border-slate-800 hover:border-amber-500/40 text-xs font-bold text-amber-200 hover:text-amber-300 transition-colors"
            >
              {intent.labelFa} در {cityName}
            </Link>
          ))}
        </div>

        {/* Deal Filter Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href={buildExploreCityUrl(provData.name, cityName)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              !deal
                ? "bg-white text-slate-950 border-white"
                : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
            }`}
          >
            همه ({toFaDigits(scope.countsByDeal.sale + scope.countsByDeal.rent + scope.countsByDeal.barter + scope.countsByDeal.partnership)})
          </Link>
          {activeDeals.map((d) => (
            <Link
              key={d}
              href={buildExploreCityUrl(provData.name, cityName, { deal: d })}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                deal === d
                  ? DEAL_SEO_META[d].badgeClass
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
              }`}
            >
              {DEAL_SEO_META[d].shortLabelFa} ({toFaDigits(scope.countsByDeal[d])})
            </Link>
          ))}
        </div>

        {/* Property Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 font-bold ml-1">نوع ملک:</span>
          {VALID_PROPERTY_TYPES_SEO.map((pt) => (
            <Link
              key={pt}
              href={buildExploreCityUrl(provData.name, cityName, {
                deal,
                propertyType: propertyType === pt ? undefined : pt,
              })}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                propertyType === pt
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              {pt}
            </Link>
          ))}
        </div>
      </section>

      {scope.activeDistricts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-sky-400" />
            <span>محله‌های فعال {cityName}</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {scope.activeDistricts.map((d) => (
              <Link
                key={d.district}
                href={buildExploreDistrictUrl(provData.name, cityName, d.district, { deal })}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-xs font-bold text-slate-200 hover:text-sky-300 transition-colors"
              >
                {d.district} <span className="text-slate-500">({toFaDigits(d.count)})</span>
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
              href={buildExploreCityUrl(provData.name, cityName, {
                deal,
                propertyType,
                page: page - 1,
              })}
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
              href={buildExploreCityUrl(provData.name, cityName, {
                deal,
                propertyType,
                page: page + 1,
              })}
              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-xs font-bold"
            >
              صفحه بعد
            </Link>
          )}
        </nav>
      )}

      <MarketPulseSection
        scopeLabel={cityName}
        totalCount={scope.totalCount}
        countsByDeal={scope.countsByDeal}
        avgPricePerMeter={scope.avgPricePerMeter}
        minTotalPrice={scope.minTotalPrice}
        maxTotalPrice={scope.maxTotalPrice}
        avgMeters={scope.avgMeters}
        faqs={scope.faqs}
      />

      <RelatedGuidesStrip city={cityName} deal={deal} />
    </SeoPageShell>
  );
}
