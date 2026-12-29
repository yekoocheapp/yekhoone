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
  buildExploreOgImageUrl,
  buildExploreProvinceUrl,
  resolveProvinceFromParam,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import MarketPulseSection from "@/components/seo/MarketPulseSection";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ province: string }>;
}): Promise<Metadata> {
  const { province } = await params;
  const provData = resolveProvinceFromParam(province);
  if (!provData) {
    return { title: "استان یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }
  return {
    title: `خرید، رهن و اجاره، تهاتر و مشارکت در استان ${provData.name} | یه خونه`,
    description: `مشاهده جدیدترین آگهی‌های املاک در شهرهای استان ${provData.name} همراه با میانگین قیمت هر متر، آمار زنده محله‌ها و فایل‌های تأییدشده در سامانه هوشمند یه خونه.`,
    alternates: { canonical: buildExploreProvinceUrl(provData.name) },
    openGraph: {
      title: `املاک استان ${provData.name} | یه خونه`,
      description: `آگهی‌های تأییدشده خرید، اجاره، تهاتر و مشارکت در استان ${provData.name}`,
      images: [buildExploreOgImageUrl({ province: provData.name })],
    },
  };
}

export default async function ExploreProvincePage({
  params,
}: {
  params: Promise<{ province: string }>;
}) {
  const { province } = await params;
  const provData = resolveProvinceFromParam(province);
  if (!provData) {
    notFound();
  }

  const moduleSnapshot = await getModuleStates().catch(() => null);
  const disabledDeals: DealSeoSlug[] = [];
  if (moduleSnapshot?.states.barter?.status === "disabled") disabledDeals.push("barter");
  if (moduleSnapshot?.states.partnership?.status === "disabled") {
    disabledDeals.push("partnership");
  }

  const scope = await getExploreScopeData({
    province: provData.name,
    pageSize: 24,
    disabledDeals,
  });

  const canonicalPath = buildExploreProvinceUrl(provData.name);
  const jsonLd = buildExploreCollectionJsonLd({
    title: `املاک استان ${provData.name} | یه خونه`,
    description: `آگهی‌های خرید، رهن و اجاره، تهاتر و مشارکت در ساخت در استان ${provData.name}.`,
    canonicalPath,
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "کاوش املاک", url: "/explore" },
      { name: `استان ${provData.name}`, url: canonicalPath },
    ],
    properties: scope.properties.map((p) => ({ id: p.id, title: p.title })),
    faqs: scope.faqs,
  });

  const cityCountMap = new Map(scope.activeCities.map((c) => [c.city, c.count]));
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
          <span className="text-amber-300 font-bold">استان {provData.name}</span>
        </nav>
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          املاک و معاملات مسکن در استان {provData.name}
        </h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
          بررسی فایل‌های تأییدشده در {toFaDigits(provData.cities.length)} شهر استان {provData.name} به مرکزیت {provData.capital} همراه با آمار قیمت هر متر و فیلتر سریع نوع معامله.
        </p>

        <div className="flex flex-wrap gap-2 pt-1">
          {activeDeals.map((d) => (
            <Link
              key={d}
              href={buildExploreCityUrl(provData.name, provData.capital, { deal: d })}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-opacity hover:opacity-90 ${DEAL_SEO_META[d].badgeClass}`}
            >
              {DEAL_SEO_META[d].labelFa} در {provData.capital} ({toFaDigits(scope.countsByDeal[d])})
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
          <MapPin className="w-4 h-4 text-amber-400" />
          <span>شهرهای استان {provData.name}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {provData.cities.map((city) => {
            const count = cityCountMap.get(city) || 0;
            return (
              <Link
                key={city}
                href={buildExploreCityUrl(provData.name, city)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                  count > 0
                    ? "bg-slate-900 border-amber-500/35 text-amber-200 hover:border-amber-400"
                    : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
                }`}
              >
                {city}
                {count > 0 ? ` (${toFaDigits(count)})` : ""}
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base sm:text-lg font-black text-white">
          جدیدترین آگهی‌های تأییدشده استان {provData.name}
        </h2>
        <ExploreListingGrid properties={scope.properties} />
      </section>

      <MarketPulseSection
        scopeLabel={`استان ${provData.name}`}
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
