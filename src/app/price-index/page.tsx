import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BarChart3, MapPin, TrendingUp } from "lucide-react";
import { getNationalPriceIndex } from "@/lib/seo/priceIndex";
import { buildPriceIndexDatasetJsonLd } from "@/lib/seo/jsonLd";
import {
  buildExploreCityUrl,
  buildExploreOgImageUrl,
  buildPriceIndexUrl,
  formatTomansCompactFa,
  serializeJsonLd,
  toFaDigits,
} from "@/lib/seo/seoConfig";
import SeoPageShell from "@/components/seo/SeoPageShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "شاخص زنده قیمت هر متر مسکن در شهرهای ایران | یه خونه",
  description:
    "مقایسه زنده میانگین، میانه و بازه قیمت هر متر آپارتمان و ملک در شهرهای ایران بر اساس آگهی‌های تأییدشده در سامانه هوشمند یه خونه.",
  alternates: { canonical: "/price-index" },
  openGraph: {
    title: "شاخص زنده قیمت مسکن شهرهای ایران | یه خونه",
    description:
      "جدول به‌روز میانگین قیمت هر متر مربع ملک در شهرهای ایران مبتنی بر داده‌های واقعی و تأییدشده.",
    images: [buildExploreOgImageUrl({ mode: "price-index" })],
  },
};

export default async function NationalPriceIndexPage() {
  const index = await getNationalPriceIndex();

  const jsonLd = buildPriceIndexDatasetJsonLd({
    title: "شاخص زنده قیمت هر متر مسکن شهرهای ایران | یه خونه",
    description:
      "دیتاست زنده میانگین، میانه، کمترین و بیشترین قیمت هر متر مربع ملک در شهرهای ایران.",
    canonicalPath: "/price-index",
    breadcrumbs: [
      { name: "یه خونه", url: "/" },
      { name: "شاخص قیمت مسکن", url: "/price-index" },
    ],
    faqs: [
      {
        question: "شاخص قیمت مسکن یه‌خونه از چه داده‌ای محاسبه می‌شود؟",
        answer:
          "این شاخص صرفاً از روی آگهی‌های فروش تأییدشده (بدون احتساب درخواست‌های متقاضی یا آگهی‌های تعلیق‌شده) محاسبه می‌شود و به‌طور خودکار به‌روزرسانی می‌گردد.",
      },
      {
        question: "تفاوت میانگین و میانه قیمت هر متر چیست؟",
        answer:
          "میانگین جمع همه قیمت‌ها تقسیم بر تعداد است؛ اما میانه عدد وسط بازار است که از قیمت‌های خیلی گران یا خیلی ارزان تأثیر کمتری می‌پذیرد و تصویر واقعی‌تری از بازار می‌دهد.",
      },
    ],
  });

  return (
    <SeoPageShell activeNav="price-index">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="rounded-3xl bg-gradient-to-l from-emerald-950/65 via-slate-900 to-slate-950 border border-slate-800 p-6 sm:p-8 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-bold">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>شاخص زنده بازار مسکن ایران</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
          شاخص زنده قیمت هر متر مسکن در شهرهای ایران
        </h1>
        <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
          مقایسه شفاف میانگین، میانه و بازه قیمت هر متر مربع ملک در شهرهای دارای آگهی تأییدشده در سامانه یه خونه. روی هر شهر کلیک کنید تا نمودار مقایسه محله‌های آن را ببینید.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold">میانگین کشوری هر متر</div>
            <div className="text-lg sm:text-xl font-black text-emerald-300 mt-1">
              {index.nationalAvgPpm > 0
                ? formatTomansCompactFa(index.nationalAvgPpm)
                : "در حال تکمیل"}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold">شهرهای دارای داده فعال</div>
            <div className="text-lg sm:text-xl font-black text-amber-300 mt-1">
              {toFaDigits(index.cities.length)} شهر
            </div>
          </div>
          <div className="rounded-2xl bg-slate-950/85 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold">تعداد فایل‌های فروش مبنا</div>
            <div className="text-lg sm:text-xl font-black text-sky-300 mt-1">
              {toFaDigits(index.totalSaleListings)} آگهی تأییدشده
            </div>
          </div>
        </div>
      </section>

      {index.cities.length === 0 ? (
        <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-10 text-center space-y-2">
          <BarChart3 className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="text-base font-black text-white">هنوز داده فروش قیمت‌دار کافی ثبت نشده است</h2>
          <p className="text-xs text-slate-400">
            با تأیید فایل‌های فروش جدید در شهرهای مختلف، این جدول به‌صورت خودکار به‌روزرسانی می‌شود.
          </p>
        </div>
      ) : (
        <section className="rounded-3xl bg-slate-900/60 border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-950/90 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-3.5 px-4 font-bold">شهر (استان)</th>
                  <th className="py-3.5 px-4 font-bold">میانگین هر متر</th>
                  <th className="py-3.5 px-4 font-bold hidden sm:table-cell">میانه هر متر</th>
                  <th className="py-3.5 px-4 font-bold hidden md:table-cell">بازه قیمتی</th>
                  <th className="py-3.5 px-4 font-bold">تعداد فایل</th>
                  <th className="py-3.5 px-4 font-bold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {index.cities.map((row) => (
                  <tr
                    key={`${row.province}-${row.city}`}
                    className="hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-black text-white">
                      <Link
                        href={buildPriceIndexUrl(row.city)}
                        className="inline-flex items-center gap-1.5 hover:text-emerald-300 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{row.city}</span>
                        <span className="text-[11px] text-slate-500 font-normal">
                          ({row.province})
                        </span>
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 font-black text-emerald-300">
                      {formatTomansCompactFa(row.avgPricePerMeter)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 hidden sm:table-cell">
                      {formatTomansCompactFa(row.medianPricePerMeter)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-xs hidden md:table-cell">
                      {formatTomansCompactFa(row.minPricePerMeter)} تا{" "}
                      {formatTomansCompactFa(row.maxPricePerMeter)}
                    </td>
                    <td className="py-3.5 px-4 text-amber-300 font-bold">
                      {toFaDigits(row.count)}
                    </td>
                    <td className="py-3.5 px-4 text-left">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={buildPriceIndexUrl(row.city)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold hover:bg-emerald-500/25"
                        >
                          <span>محله‌ها</span>
                          <ArrowLeft className="w-3 h-3" />
                        </Link>
                        <Link
                          href={buildExploreCityUrl(row.province, row.city)}
                          className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 text-[11px] font-bold hover:border-amber-500/40"
                        >
                          آگهی‌ها
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </SeoPageShell>
  );
}
