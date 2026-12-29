import type { Metadata } from "next";
import Link from "next/link";
import { Compass, MapPin } from "lucide-react";
import { IRAN_PROVINCES } from "@/data/iranLocations";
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
  buildExploreProvinceUrl,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import MarketPulseSection from "@/components/seo/MarketPulseSection";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";

  if (q) {
    return {
      title: `جستجوی «${q}» در املاک ایران | یه خونه`,
      description: `نتایج جستجوی «${q}» در میان آگهی‌های تأییدشده املاک سراسر ایران در سامانه یه خونه.`,
      alternates: { canonical: "/explore" },
      robots: { index: false, follow: true },
    };
  }

  return {
    title: "کاوش املاک ایران | خرید، رهن و اجاره، تهاتر و مشارکت در ۳۱ استان • یه خونه",
    description:
      "مرجع جامع جستجوی املاک در ۳۱ استان و شهرهای ایران همراه با میانگین قیمت هر متر، آمار زنده محله‌ها و آگهی‌های تأییدشده خرید، رهن و اجاره، تهاتر و مشارکت در ساخت.",
    alternates: { canonical: "/explore" },
    robots: { index: true, follow: true },
    openGraph: {
      title: "کاوش املاک ۳۱ استان ایران | یه خونه",
      description:
        "جستجوی تخصصی خرید، رهن و اجاره، تهاتر و مشارکت در ساخت به تفکیک استان، شهر و محله.",
      images: [buildExploreOgImageUrl({})],
    },
  };
}

export default async function ExploreHubPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";

  const moduleSnapshot = await getModuleStates().catch(() => null);
  const disabledDeals: DealSeoSlug[] = [];
  if (moduleSnapshot?.states.barter?.status === "disabled") disabledDeals.push("barter");
  if (moduleSnapshot?.states.partnership?.status === "disabled") {
    disabledDeals.push("partnership");
  }

  const scope = await getExploreScopeData({
    query: q || undefined,
    pageSize: 18,
    disabledDeals,
  });

  const activeDeals = VALID_DEAL_SEO_SLUGS.filter((d) => !disabledDeals.includes(d));
  const jsonLd = buildExploreCollectionJsonLd({
    title: q ? `نتایج جستجوی «${q}» در املاک ایران` : "کاوش املاک ۳۱ استان ایران | یه خونه",
    description:
      "فهرست شهرها، محله‌ها و جدیدترین آگهی‌های تأییدشده مسکن در سراسر ایران در سامانه یه خونه.",
    canonicalPath: "/explore",
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "کاوش املاک ایران", url: "/explore" },
    ],
    properties: scope.properties.map((p) => ({ id: p.id, title: p.title })),
    faqs: scope.faqs,
  });

  return (
    <SeoPageShell activeNav="explore">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-indigo-950/70 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold">
          <Compass className="w-3.5 h-3.5" />
          <span>هاب کشوری املاک و مسکن ایران</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
          {q
            ? `نتایج جستجوی «${q}» در املاک سراسر ایران`
            : "کاوش املاک ۳۱ استان، شهرها و محله‌های ایران"}
        </h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
          استان، شهر یا نوع معامله مورد نظرتان را انتخاب کنید تا میانگین قیمت هر متر، آمار زنده بازار، محله‌های فعال و جدیدترین فایل‌های تأییدشده را مشاهده نمایید.
        </p>

        <form action="/explore" method="GET" className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="جستجوی نام شهر، محله یا عنوان ملک..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-950/90 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black transition-colors cursor-pointer"
          >
            جستجو
          </button>
        </form>

        <div className="flex flex-wrap gap-2 pt-1">
          {activeDeals.map((dealSlug) => {
            const meta = DEAL_SEO_META[dealSlug];
            return (
              <Link
                key={dealSlug}
                href={buildExploreDealUrl(dealSlug)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-opacity hover:opacity-90 ${meta.badgeClass}`}
              >
                {meta.labelFa} ({toFaDigits(scope.countsByDeal[dealSlug])})
              </Link>
            );
          })}
        </div>
      </section>

      {scope.activeCities.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>شهرهای فعال با آگهی تأییدشده</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {scope.activeCities.map((c) => (
              <Link
                key={`${c.province}-${c.city}`}
                href={buildExploreCityUrl(c.province, c.city)}
                className="px-3.5 py-2 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 text-xs font-bold text-slate-200 hover:text-emerald-300 transition-colors"
              >
                {c.city} <span className="text-slate-500">({toFaDigits(c.count)})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-black text-white">تمام ۳۱ استان ایران</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {IRAN_PROVINCES.map((province) => (
            <Link
              key={province.name}
              href={buildExploreProvinceUrl(province.name)}
              className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-amber-500/40 transition-colors text-center"
            >
              <div className="text-xs font-black text-slate-100">{province.name}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">مرکز: {province.capital}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base sm:text-lg font-black text-white">
          {q ? `فایل‌های یافت‌شده برای «${q}»` : "جدیدترین فایل‌های تأییدشده سراسر کشور"}
        </h2>
        <ExploreListingGrid properties={scope.properties} />
      </section>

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
    </SeoPageShell>
  );
}
