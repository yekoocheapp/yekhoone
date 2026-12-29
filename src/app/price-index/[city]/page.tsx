import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BarChart3, HelpCircle, MapPin, TrendingDown, TrendingUp } from "lucide-react";
import { getCityPriceIndex } from "@/lib/seo/priceIndex";
import { buildPriceIndexDatasetJsonLd } from "@/lib/seo/jsonLd";
import {
  buildExploreCityUrl,
  buildExploreDistrictUrl,
  buildExploreIntentUrl,
  buildExploreOgImageUrl,
  buildPriceIndexUrl,
  formatTomansCompactFa,
  resolveCityGloballyFromParam,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";
import RelatedGuidesStrip from "@/components/seo/RelatedGuidesStrip";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const resolved = resolveCityGloballyFromParam(city);
  if (!resolved) {
    return { title: "شاخص قیمت شهر یافت نشد | یه خونه", robots: { index: false, follow: false } };
  }
  const data = await getCityPriceIndex(resolved.province, resolved.city);
  const ogImg = buildExploreOgImageUrl({
    mode: "price-index",
    province: resolved.province,
    city: resolved.city,
  });
  return {
    title: `قیمت هر متر آپارتمان و ملک در محله‌های ${resolved.city} (شاخص زنده) | یه خونه`,
    description: `جدول و نمودار زنده میانگین قیمت هر متر مربع ملک در محله‌های ${resolved.city} همراه با مقایسه گران‌ترین و اقتصادی‌ترین محله‌ها بر اساس فایل‌های تأییدشده.`,
    alternates: { canonical: buildPriceIndexUrl(resolved.city) },
    robots:
      data.totalListings > 0
        ? { index: true, follow: true }
        : { index: false, follow: true },
    openGraph: {
      title: `شاخص زنده قیمت مسکن ${resolved.city} | یه خونه`,
      description: `مقایسه قیمت هر متر در محله‌های مختلف ${resolved.city} در سامانه هوشمند یه خونه.`,
      images: [ogImg],
    },
  };
}

export default async function CityPriceIndexPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const resolved = resolveCityGloballyFromParam(city);
  if (!resolved) {
    notFound();
  }

  const data = await getCityPriceIndex(resolved.province, resolved.city);
  const maxBar = data.districts.reduce((m, d) => Math.max(m, d.avgPricePerMeter), 0);

  const canonicalPath = buildPriceIndexUrl(resolved.city);
  const jsonLd = buildPriceIndexDatasetJsonLd({
    title: `شاخص زنده قیمت هر متر مسکن در محله‌های ${resolved.city}`,
    description: `میانگین و میانه قیمت هر متر مربع ملک در محله‌های ${resolved.city} (${resolved.province}).`,
    canonicalPath,
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "شاخص قیمت مسکن", url: "/price-index" },
      { name: resolved.city, url: canonicalPath },
    ],
    faqs: data.faqs,
  });

  return (
    <SeoPageShell activeNav="price-index">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-emerald-950/65 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-5">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <Link href="/" className="hover:text-amber-300">یه خونه</Link>
          <span>/</span>
          <Link href="/price-index" className="hover:text-amber-300">شاخص قیمت مسکن</Link>
          <span>/</span>
          <span className="text-emerald-300 font-bold">{resolved.city}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-black text-white">
              شاخص زنده قیمت هر متر مسکن در محله‌های {resolved.city}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              مقایسه لحظه‌ای میانگین و میانه قیمت هر متر مربع در محله‌های {resolved.city} (استان {resolved.province}) مبتنی بر {toFaDigits(data.totalListings)} فایل فروش تأییدشده.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href={buildExploreIntentUrl(resolved.province, resolved.city, "خرید-آپارتمان")}
              className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors"
            >
              خرید آپارتمان در {resolved.city}
            </Link>
            <Link
              href={buildExploreCityUrl(resolved.province, resolved.city)}
              className="px-4 py-2.5 rounded-2xl bg-slate-950 border border-slate-700 hover:border-amber-500/40 text-slate-200 text-xs font-bold transition-colors"
            >
              همه آگهی‌ها
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold">میانگین کل {resolved.city}</div>
            <div className="text-base sm:text-lg font-black text-emerald-300 mt-1">
              {data.avgPricePerMeter > 0 ? formatTomansCompactFa(data.avgPricePerMeter) : "در حال تکمیل"}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold">میانه بازار</div>
            <div className="text-base sm:text-lg font-black text-sky-300 mt-1">
              {data.medianPricePerMeter > 0 ? formatTomansCompactFa(data.medianPricePerMeter) : "نامشخص"}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-rose-400" />
              <span>گران‌ترین محله</span>
            </div>
            <div className="text-sm font-black text-rose-300 mt-1.5 truncate">
              {data.mostExpensiveDistrict ? data.mostExpensiveDistrict.district : "—"}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
              <span>اقتصادی‌ترین محله</span>
            </div>
            <div className="text-sm font-black text-emerald-300 mt-1.5 truncate">
              {data.mostAffordableDistrict ? data.mostAffordableDistrict.district : "—"}
            </div>
          </div>
        </div>
      </section>

      {data.districts.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-10 text-center space-y-2">
          <BarChart3 className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-base font-black text-white">
            فعلاً فایل فروش قیمت‌دار در {resolved.city} ثبت نشده است
          </h2>
          <Link
            href="/price-index"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 mt-2"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>بازگشت به جدول شهرها</span>
          </Link>
        </div>
      ) : (
        <section className="rounded-3xl bg-slate-900/60 border border-slate-800 p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-400" />
            <span>مقایسه میانگین قیمت هر متر در محله‌های {resolved.city}</span>
          </h2>

          <div className="space-y-3">
            {data.districts.map((d) => {
              const barPct = maxBar > 0 ? Math.max(8, Math.round((d.avgPricePerMeter / maxBar) * 100)) : 0;
              const isAbove = d.deltaPercentVsCity > 0;
              return (
                <div
                  key={d.district}
                  className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/90 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <Link
                      href={buildExploreDistrictUrl(resolved.province, resolved.city, d.district)}
                      className="inline-flex items-center gap-1.5 font-black text-white hover:text-amber-300 transition-colors"
                    >
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      <span>{d.district}</span>
                      <span className="text-[11px] text-slate-500 font-normal">
                        ({toFaDigits(d.count)} فایل)
                      </span>
                    </Link>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          isAbove
                            ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                            : d.deltaPercentVsCity < 0
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                            : "bg-slate-800 text-slate-300 border-slate-700"
                        }`}
                      >
                        {isAbove ? `+${toFaDigits(d.deltaPercentVsCity)}٪` : `${toFaDigits(d.deltaPercentVsCity)}٪`} نسبت به شهر
                      </span>
                      <span className="font-black text-emerald-300">
                        {formatTomansCompactFa(d.avgPricePerMeter)}
                      </span>
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isAbove
                          ? "bg-gradient-to-l from-amber-500 to-rose-500"
                          : "bg-gradient-to-l from-emerald-400 to-teal-500"
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap justify-between gap-2">
                    <span>
                      بازه محله: {formatTomansCompactFa(d.minPricePerMeter)} تا{" "}
                      {formatTomansCompactFa(d.maxPricePerMeter)}
                    </span>
                    <span>میانه: {formatTomansCompactFa(d.medianPricePerMeter)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {data.faqs.length > 0 && (
        <section className="rounded-3xl bg-slate-900/50 border border-slate-800 p-5 sm:p-6 space-y-3">
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-sky-400" />
            <span>سوالات متداول شاخص قیمت {resolved.city}</span>
          </h2>
          <div className="space-y-2">
            {data.faqs.map((faq, idx) => (
              <details
                key={idx}
                open={idx === 0}
                className="rounded-2xl bg-slate-950/75 border border-slate-800 px-4 py-3"
              >
                <summary className="cursor-pointer font-bold text-xs sm:text-sm text-slate-100">
                  {faq.question}
                </summary>
                <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      <RelatedGuidesStrip
        city={resolved.city}
        title={`راهنمای خرید و تحلیل بازار مسکن ${resolved.city}`}
      />
    </SeoPageShell>
  );
}
