import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight, BarChart3, Layers, MapPin, Ruler } from "lucide-react";
import { getExploreScopeData } from "@/lib/seo/marketPulse";
import { buildPriceIndexDatasetJsonLd } from "@/lib/seo/jsonLd";
import {
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  buildExploreOgImageUrl,
  buildPriceIndexUrl,
  formatTomansCompactFa,
  resolveCityGloballyFromParam,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import ExploreListingGrid from "@/components/seo/ExploreListingGrid";
import RelatedGuidesStrip from "@/components/seo/RelatedGuidesStrip";

export const dynamic = "force-dynamic";

const PRESET_COMPARISONS: ReadonlyArray<{
  label: string;
  cityA: string;
  districtA?: string;
  cityB: string;
  districtB?: string;
}> = [
  { label: "سعادت‌آباد و پونک", cityA: "تهران", districtA: "سعادت‌آباد", cityB: "تهران", districtB: "پونک" },
  { label: "نیاوران و فرمانیه", cityA: "تهران", districtA: "نیاوران", cityB: "تهران", districtB: "فرمانیه" },
  { label: "جردن و ونک", cityA: "تهران", districtA: "جردن", cityB: "تهران", districtB: "ونک" },
  { label: "تهران و کرج", cityA: "تهران", cityB: "کرج" },
  { label: "اصفهان و شیراز", cityA: "اصفهان", cityB: "شیراز" },
  { label: "مشهد و تبریز", cityA: "مشهد", cityB: "تبریز" },
];

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{
    cityA?: string;
    districtA?: string;
    cityB?: string;
    districtB?: string;
  }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const labelA = [sp.districtA?.trim(), sp.cityA?.trim() || "تهران"].filter(Boolean).join(" ");
  const labelB = [sp.districtB?.trim(), sp.cityB?.trim() || "تهران"].filter(Boolean).join(" ");
  const isCustom = Boolean(sp.cityA || sp.districtA || sp.cityB || sp.districtB);

  return {
    title: isCustom
      ? `مقایسه قیمت مسکن ${labelA} و ${labelB} | یه خونه`
      : "مقایسه زنده قیمت مسکن محله‌ها و شهرهای ایران | یه خونه",
    description:
      "ابزار مقایسه هم‌زمان میانگین قیمت هر متر، بازه قیمت کل، متراژ متوسط و فایل‌های فعال بین دو محله یا دو شهر ایران در سامانه هوشمند یه خونه.",
    alternates: { canonical: "/compare" },
    robots: isCustom ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: "مقایسه زنده قیمت مسکن محله‌ها و شهرها | یه خونه",
      description:
        "مقایسه شفاف قیمت هر متر و آمار واقعی بازار مسکن بین دو شهر یا محله دلخواه.",
      images: [buildExploreOgImageUrl({ mode: "price-index" })],
    },
  };
}

export default async function CompareLocationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    cityA?: string;
    districtA?: string;
    cityB?: string;
    districtB?: string;
  }>;
}) {
  const sp = await searchParams;
  const rawCityA = sp.cityA?.trim() || "تهران";
  const rawCityB = sp.cityB?.trim() || "تهران";
  const districtA =
    sp.cityA || sp.districtA ? sp.districtA?.trim() || undefined : "سعادت‌آباد";
  const districtB =
    sp.cityB || sp.districtB ? sp.districtB?.trim() || undefined : "پونک";

  const resolvedA = resolveCityGloballyFromParam(rawCityA) || {
    province: "تهران",
    city: "تهران",
  };
  const resolvedB = resolveCityGloballyFromParam(rawCityB) || {
    province: "تهران",
    city: "تهران",
  };

  const [scopeA, scopeB] = await Promise.all([
    getExploreScopeData({
      province: resolvedA.province,
      city: resolvedA.city,
      district: districtA,
      pageSize: 6,
    }),
    getExploreScopeData({
      province: resolvedB.province,
      city: resolvedB.city,
      district: districtB,
      pageSize: 6,
    }),
  ]);

  const titleA = districtA ? `${districtA} (${resolvedA.city})` : resolvedA.city;
  const titleB = districtB ? `${districtB} (${resolvedB.city})` : resolvedB.city;

  const avgA = scopeA.avgPricePerMeter;
  const avgB = scopeB.avgPricePerMeter;
  let diffSummary = "برای محاسبه اختلاف درصدی، هر دو محدوده باید دارای فایل فروش قیمت‌دار باشند.";
  if (avgA > 0 && avgB > 0) {
    if (avgA === avgB) {
      diffSummary = `میانگین قیمت هر متر در ${titleA} و ${titleB} تقریباً برابر است.`;
    } else {
      const pct = Math.round((Math.abs(avgA - avgB) / Math.min(avgA, avgB)) * 100);
      const higher = avgA > avgB ? titleA : titleB;
      const lower = avgA > avgB ? titleB : titleA;
      diffSummary = `میانگین قیمت هر متر در ${higher} حدود ${toFaDigits(pct)}٪ بالاتر از ${lower} است.`;
    }
  }

  const jsonLd = buildPriceIndexDatasetJsonLd({
    title: `مقایسه قیمت مسکن ${titleA} و ${titleB}`,
    description: diffSummary,
    canonicalPath: "/compare",
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "مقایسه محله‌ها و شهرها", url: "/compare" },
    ],
    faqs: [
      {
        question: `قیمت هر متر در ${titleA} بیشتر است یا ${titleB}؟`,
        answer: diffSummary,
      },
      {
        question: "این مقایسه بر چه اساسی انجام می‌شود؟",
        answer:
          "تمامی اعداد مستقیماً از فایل‌های فروش تأییدشده فعلی در سامانه یه خونه محاسبه می‌شوند و به‌صورت خودکار به‌روزرسانی می‌گردند.",
      },
    ],
  });

  const maxBar = Math.max(avgA, avgB, 1);

  return (
    <SeoPageShell activeNav="compare">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-indigo-950/70 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-300 text-xs font-bold">
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>ابزار مقایسه زنده بازار مسکن</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
          مقایسه قیمت و آمار بازار: {titleA} در برابر {titleB}
        </h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">{diffSummary}</p>

        {/* Native SSR Comparison Form */}
        <form
          action="/compare"
          method="GET"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2"
        >
          <input
            type="text"
            name="cityA"
            defaultValue={resolvedA.city}
            placeholder="شهر اول (مثلاً تهران)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <input
            type="text"
            name="districtA"
            defaultValue={districtA || ""}
            placeholder="محله اول (اختیاری)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <input
            type="text"
            name="cityB"
            defaultValue={resolvedB.city}
            placeholder="شهر دوم (مثلاً کرج)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <input
            type="text"
            name="districtB"
            defaultValue={districtB || ""}
            placeholder="محله دوم (اختیاری)"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer"
          >
            مقایسه زنده
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-500 font-bold ml-1">مقایسه‌های پرطرفدار:</span>
          {PRESET_COMPARISONS.map((preset) => {
            const qs = new URLSearchParams({
              cityA: preset.cityA,
              cityB: preset.cityB,
              ...(preset.districtA ? { districtA: preset.districtA } : {}),
              ...(preset.districtB ? { districtB: preset.districtB } : {}),
            }).toString();
            return (
              <Link
                key={preset.label}
                href={`/compare?${qs}`}
                className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-slate-800 hover:border-sky-500/40 text-[11px] text-slate-300 hover:text-sky-300 font-bold transition-colors"
              >
                {preset.label}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Side-by-Side Comparison Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {[
          {
            label: titleA,
            province: resolvedA.province,
            city: resolvedA.city,
            district: districtA,
            scope: scopeA,
            accent: "amber",
          },
          {
            label: titleB,
            province: resolvedB.province,
            city: resolvedB.city,
            district: districtB,
            scope: scopeB,
            accent: "sky",
          },
        ].map((side) => {
          const isAmber = side.accent === "amber";
          const barPct =
            side.scope.avgPricePerMeter > 0
              ? Math.max(10, Math.round((side.scope.avgPricePerMeter / maxBar) * 100))
              : 0;
          const exploreHref = side.district
            ? buildExploreDistrictUrl(side.province, side.city, side.district)
            : buildExploreCityUrl(side.province, side.city);

          return (
            <div
              key={`${side.label}-${side.accent}`}
              className={`rounded-3xl bg-slate-900/70 border p-5 sm:p-6 space-y-4 ${
                isAmber ? "border-amber-500/35" : "border-sky-500/35"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-black text-white flex items-center gap-2">
                  <MapPin
                    className={`w-4 h-4 ${isAmber ? "text-amber-400" : "text-sky-400"}`}
                  />
                  <span>{side.label}</span>
                </h2>
                <Link
                  href={buildPriceIndexUrl(side.city)}
                  className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200"
                >
                  شاخص قیمت {side.city}
                </Link>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-bold flex items-center gap-1">
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
                    میانگین قیمت هر متر
                  </span>
                  <span className="text-base font-black text-emerald-300">
                    {side.scope.avgPricePerMeter > 0
                      ? formatTomansCompactFa(side.scope.avgPricePerMeter)
                      : "در حال تکمیل"}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isAmber
                        ? "bg-gradient-to-l from-amber-400 to-orange-500"
                        : "bg-gradient-to-l from-sky-400 to-indigo-500"
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                  <div className="text-slate-400 flex items-center gap-1">
                    <Layers className="w-3 h-3" />
                    فایل‌های فعال
                  </div>
                  <div className="font-black text-white text-sm mt-1">
                    {toFaDigits(side.scope.totalCount)} آگهی
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                  <div className="text-slate-400 flex items-center gap-1">
                    <Ruler className="w-3 h-3" />
                    متراژ متوسط
                  </div>
                  <div className="font-black text-white text-sm mt-1">
                    {side.scope.avgMeters > 0 ? `${toFaDigits(side.scope.avgMeters)} متر` : "—"}
                  </div>
                </div>
              </div>

              <Link
                href={exploreHref}
                className={`block w-full text-center py-2.5 rounded-xl text-xs font-black transition-colors ${
                  isAmber
                    ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
                    : "bg-sky-500 hover:bg-sky-400 text-slate-950"
                }`}
              >
                مشاهده همه آگهی‌های {side.label}
              </Link>
            </div>
          );
        })}
      </section>

      {scopeA.properties.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-black text-white">جدیدترین فایل‌ها در {titleA}</h2>
          <ExploreListingGrid properties={scopeA.properties.slice(0, 3)} />
        </section>
      )}

      {scopeB.properties.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-black text-white">جدیدترین فایل‌ها در {titleB}</h2>
          <ExploreListingGrid properties={scopeB.properties.slice(0, 3)} />
        </section>
      )}

      <RelatedGuidesStrip city={resolvedA.city} />
    </SeoPageShell>
  );
}
