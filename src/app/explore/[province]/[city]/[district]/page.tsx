import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, TrendingUp } from "lucide-react";
import { getModuleStates } from "@/lib/modules/moduleService";
import { getExploreScopeData } from "@/lib/seo/marketPulse";
import { buildExploreCollectionJsonLd } from "@/lib/seo/jsonLd";
import {
  DEAL_SEO_META,
  type DealSeoSlug,
  ORDERED_CITY_INTENTS,
  VALID_DEAL_SEO_SLUGS,
  buildExploreCityUrl,
  buildExploreDistrictIntentUrl,
  buildExploreDistrictUrl,
  buildExploreIntentUrl,
  buildExploreOgImageUrl,
  buildExploreProvinceUrl,
  buildPriceIndexUrl,
  isValidDealSeoSlug,
  resolveCityFromParam,
  resolveCityIntentSlug,
  resolveProvinceFromParam,
  safeDecodeSegment,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import MarketPulseSection from "@/components/seo/MarketPulseSection";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";
import RelatedGuidesStrip from "@/components/seo/RelatedGuidesStrip";

export const dynamic = "force-dynamic";

function decodeDistrictName(raw: string): string {
  return safeDecodeSegment(raw).replace(/-/g, " ").replace(/\s+/g, " ").trim();
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ province: string; city: string; district: string }>;
  searchParams: Promise<{ deal?: string; page?: string }>;
}): Promise<Metadata> {
  const { province, city, district } = await params;
  const sp = await searchParams;
  const provData = resolveProvinceFromParam(province);
  if (!provData) return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };
  const cityName = resolveCityFromParam(provData, city);
  if (!cityName) return { title: "صفحه یافت نشد | یه خونه", robots: { index: false, follow: false } };

  const intentMeta = resolveCityIntentSlug(district);
  if (intentMeta) {
    const scope = await getExploreScopeData({
      province: provData.name,
      city: cityName,
      deal: intentMeta.deal,
      propertyType: intentMeta.propertyType,
      pageSize: 6,
    });
    const canonicalPath = buildExploreIntentUrl(provData.name, cityName, intentMeta.slug);
    const ogImg = buildExploreOgImageUrl({
      province: provData.name,
      city: cityName,
      intent: intentMeta.slug,
    });
    return {
      title: `${intentMeta.titlePrefix} در ${cityName} | یه خونه`,
      description: intentMeta.descriptionTemplate(cityName),
      alternates: { canonical: canonicalPath },
      // Smart thin-content guard: only index intent pages that currently have listings
      robots: scope.totalCount > 0 ? { index: true, follow: true } : { index: false, follow: true },
      openGraph: {
        title: `${intentMeta.titlePrefix} در ${cityName} | یه خونه`,
        description: intentMeta.descriptionTemplate(cityName),
        images: [ogImg],
      },
    };
  }

  const districtName = decodeDistrictName(district);
  if (!districtName) return { title: "محله یافت نشد | یه خونه", robots: { index: false, follow: false } };

  const deal = sp.deal && isValidDealSeoSlug(sp.deal) ? sp.deal : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const scopeLabel = `${districtName}، ${cityName}`;
  const districtScope = await getExploreScopeData({
    province: provData.name,
    city: cityName,
    district: districtName,
    deal,
    pageSize: 6,
  });
  const ogImg = buildExploreOgImageUrl({
    province: provData.name,
    city: cityName,
    district: districtName,
    deal,
  });

  return {
    title: deal
      ? `${DEAL_SEO_META[deal].titlePrefix} در ${scopeLabel} | یه خونه`
      : `خرید، رهن و اجاره و قیمت ملک در ${scopeLabel} | یه خونه`,
    description: deal
      ? DEAL_SEO_META[deal].descriptionTemplate(scopeLabel)
      : `جدیدترین آگهی‌های املاک، میانگین قیمت هر متر، فایل‌های تهاتر و مشارکت در محله ${districtName} (${cityName}) در سامانه یه خونه.`,
    alternates: { canonical: buildExploreDistrictUrl(provData.name, cityName, districtName) },
    robots:
      page > 1 || districtScope.totalCount === 0
        ? { index: false, follow: true }
        : { index: true, follow: true },
    openGraph: {
      title: `املاک محله ${scopeLabel} | یه خونه`,
      description: `آگهی‌های تأییدشده و میانگین قیمت هر متر در ${scopeLabel}`,
      images: [ogImg],
    },
  };
}

export default async function ExploreDistrictOrIntentPage({
  params,
  searchParams,
}: {
  params: Promise<{ province: string; city: string; district: string }>;
  searchParams: Promise<{ deal?: string; page?: string }>;
}) {
  const { province, city, district } = await params;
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

  const intentMeta = resolveCityIntentSlug(district);
  if (intentMeta) {
    if (disabledDeals.includes(intentMeta.deal)) {
      return (
        <SeoPageShell activeNav="explore">
          <div className="rounded-3xl bg-slate-900/70 border border-slate-800 p-10 text-center space-y-3">
            <h1 className="text-xl font-black text-white">بخش {intentMeta.labelFa} موقتاً غیرفعال است</h1>
            <Link
              href={buildExploreCityUrl(provData.name, cityName)}
              className="inline-flex px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs"
            >
              بازگشت به املاک {cityName}
            </Link>
          </div>
        </SeoPageShell>
      );
    }

    const scope = await getExploreScopeData({
      province: provData.name,
      city: cityName,
      deal: intentMeta.deal,
      propertyType: intentMeta.propertyType,
      pageSize: 24,
      disabledDeals,
    });

    const canonicalPath = buildExploreIntentUrl(provData.name, cityName, intentMeta.slug);
    const heading = `${intentMeta.titlePrefix} در ${cityName}`;
    const jsonLd = buildExploreCollectionJsonLd({
      title: heading,
      description: intentMeta.descriptionTemplate(cityName),
      canonicalPath,
      breadcrumbs: [
        { name: "یه خونه", url: "/" },
        { name: "کاوش املاک", url: "/explore" },
        { name: `استان ${provData.name}`, url: buildExploreProvinceUrl(provData.name) },
        { name: cityName, url: buildExploreCityUrl(provData.name, cityName) },
        { name: intentMeta.labelFa, url: canonicalPath },
      ],
      properties: scope.properties.map((p) => ({ id: p.id, title: p.title })),
      faqs: scope.faqs,
    });

    const availableIntents = ORDERED_CITY_INTENTS.filter(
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
            <span className="text-amber-300 font-bold">{intentMeta.labelFa}</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-black text-white">{heading}</h1>
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                {intentMeta.descriptionTemplate(cityName)}
              </p>
            </div>
            <Link
              href={buildPriceIndexUrl(cityName)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold shrink-0"
            >
              <TrendingUp className="w-4 h-4" />
              <span>شاخص قیمت {cityName}</span>
            </Link>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {availableIntents.map((item) => (
              <Link
                key={item.slug}
                href={buildExploreIntentUrl(provData.name, cityName, item.slug)}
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

        {scope.activeDistricts.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-400" />
              <span>{intentMeta.labelFa} بر اساس محله در {cityName}</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {scope.activeDistricts.map((d) => (
                <Link
                  key={d.district}
                  href={buildExploreDistrictIntentUrl(
                    provData.name,
                    cityName,
                    d.district,
                    intentMeta.slug
                  )}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-xs font-bold text-slate-200 hover:text-sky-300 transition-colors"
                >
                  {d.district} <span className="text-slate-500">({toFaDigits(d.count)})</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <ExploreListingGrid properties={scope.properties} />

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
      </SeoPageShell>
    );
  }

  // Standard Neighborhood page
  const districtName = decodeDistrictName(district);
  if (!districtName) notFound();

  const deal =
    sp.deal && isValidDealSeoSlug(sp.deal) && !disabledDeals.includes(sp.deal)
      ? sp.deal
      : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const scope = await getExploreScopeData({
    province: provData.name,
    city: cityName,
    district: districtName,
    deal,
    page,
    pageSize: 24,
    disabledDeals,
  });

  const canonicalPath = buildExploreDistrictUrl(provData.name, cityName, districtName);
  const scopeLabel = `${districtName}، ${cityName}`;
  const heading = deal
    ? `${DEAL_SEO_META[deal].titlePrefix} در محله ${scopeLabel}`
    : `املاک و قیمت هر متر در محله ${scopeLabel}`;

  const jsonLd = buildExploreCollectionJsonLd({
    title: heading,
    description: `آگهی‌های تأییدشده املاک و آمار زنده قیمت هر متر در محله ${scopeLabel}.`,
    canonicalPath,
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "کاوش املاک", url: "/explore" },
      { name: `استان ${provData.name}`, url: buildExploreProvinceUrl(provData.name) },
      { name: cityName, url: buildExploreCityUrl(provData.name, cityName) },
      { name: districtName, url: canonicalPath },
    ],
    properties: scope.properties.map((p) => ({ id: p.id, title: p.title })),
    faqs: scope.faqs,
  });

  const activeDeals = VALID_DEAL_SEO_SLUGS.filter((d) => !disabledDeals.includes(d));
  const siblingDistricts = scope.activeDistricts.filter((d) => d.district !== districtName);
  const districtIntents = ORDERED_CITY_INTENTS.filter(
    (i) => !disabledDeals.includes(i.deal)
  ).slice(0, 6);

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
          <Link href={buildExploreCityUrl(provData.name, cityName)} className="hover:text-amber-300">
            {cityName}
          </Link>
          <span>/</span>
          <span className="text-amber-300 font-bold">{districtName}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black text-white">{heading}</h1>
            <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
              فایل‌های تأییدشده و آمار زنده بازار مسکن در محله {districtName} واقع در شهر {cityName} (استان {provData.name}).
            </p>
          </div>
          <Link
            href={buildPriceIndexUrl(cityName)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold shrink-0"
          >
            <TrendingUp className="w-4 h-4" />
            <span>شاخص قیمت {cityName}</span>
          </Link>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            href={buildExploreDistrictUrl(provData.name, cityName, districtName)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              !deal
                ? "bg-white text-slate-950 border-white"
                : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
            }`}
          >
            همه
          </Link>
          {activeDeals.map((d) => (
            <Link
              key={d}
              href={buildExploreDistrictUrl(provData.name, cityName, districtName, { deal: d })}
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

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 font-bold ml-1">جستجوی دقیق در {districtName}:</span>
          {districtIntents.map((intent) => (
            <Link
              key={intent.slug}
              href={buildExploreDistrictIntentUrl(
                provData.name,
                cityName,
                districtName,
                intent.slug
              )}
              className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800 hover:border-amber-500/40 text-[11px] font-bold text-slate-300 hover:text-amber-300 transition-colors"
            >
              {intent.labelFa}
            </Link>
          ))}
        </div>
      </section>

      <ExploreListingGrid
        properties={scope.properties}
        emptyTitle={`در محله ${districtName} فعلاً فایلی منتشر نشده است`}
        emptyHint={`می‌توانید سایر محله‌های ${cityName} را بررسی کنید یا اولین آگهی محله ${districtName} را ثبت نمایید.`}
      />

      {siblingDistricts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-sky-400" />
            <span>سایر محله‌های فعال در {cityName}</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {siblingDistricts.map((d) => (
              <Link
                key={d.district}
                href={buildExploreDistrictUrl(provData.name, cityName, d.district)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-xs font-bold text-slate-200 hover:text-sky-300 transition-colors"
              >
                {d.district} <span className="text-slate-500">({toFaDigits(d.count)})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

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

      <RelatedGuidesStrip city={cityName} deal={deal} />
    </SeoPageShell>
  );
}
