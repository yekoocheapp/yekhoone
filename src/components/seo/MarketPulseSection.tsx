import React from "react";
import { BarChart3, ChevronDown, HelpCircle, Layers, Ruler, TrendingUp } from "lucide-react";
import {
  type DealSeoSlug,
  formatTomansCompactFa,
  toFaDigits,
} from "@/lib/seo/seoConfig";

export default function MarketPulseSection({
  scopeLabel,
  totalCount,
  countsByDeal,
  avgPricePerMeter,
  minTotalPrice,
  maxTotalPrice,
  avgMeters,
  faqs,
}: {
  scopeLabel: string;
  totalCount: number;
  countsByDeal: Record<DealSeoSlug, number>;
  avgPricePerMeter: number;
  minTotalPrice: number;
  maxTotalPrice: number;
  avgMeters: number;
  faqs: Array<{ question: string; answer: string }>;
}) {
  return (
    <div className="space-y-6">
      {/* Market Pulse KPI Strip */}
      <section
        aria-label={`نبض بازار مسکن ${scopeLabel}`}
        className="rounded-3xl bg-slate-900/60 border border-slate-800/90 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span>نبض زنده بازار مسکن در {scopeLabel}</span>
          </h2>
          <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-bold">
            مبتنی بر آگهی‌های تأییدشده
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>فایل‌های فعال</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-white mt-1.5">
              {toFaDigits(totalCount)} <span className="text-xs font-bold text-slate-400">آگهی</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {toFaDigits(countsByDeal.sale)} فروش • {toFaDigits(countsByDeal.rent)} اجاره
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              <span>میانگین قیمت هر متر</span>
            </div>
            <div className="text-base sm:text-lg font-black text-emerald-300 mt-1.5">
              {avgPricePerMeter > 0 ? formatTomansCompactFa(avgPricePerMeter) : "در حال تکمیل"}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              فقط از فایل‌های فروش تأییدشده
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
              <span>بازه قیمت کل</span>
            </div>
            <div className="text-xs sm:text-sm font-black text-sky-300 mt-2 leading-relaxed">
              {minTotalPrice > 0 && maxTotalPrice > 0
                ? `${formatTomansCompactFa(minTotalPrice)} تا ${formatTomansCompactFa(maxTotalPrice)}`
                : "داده‌ای ثبت نشده"}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4">
            <div className="text-[11px] text-slate-400 font-bold flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-violet-400" />
              <span>متراژ متوسط</span>
            </div>
            <div className="text-lg sm:text-xl font-black text-violet-300 mt-1.5">
              {avgMeters > 0 ? `${toFaDigits(avgMeters)} متر` : "نامشخص"}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {toFaDigits(countsByDeal.barter)} تهاتر • {toFaDigits(countsByDeal.partnership)} مشارکت
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Crawlable FAQ (pure HTML <details>, zero client JS) */}
      {faqs.length > 0 && (
        <section
          aria-label={`سوالات متداول بازار مسکن ${scopeLabel}`}
          className="rounded-3xl bg-slate-900/50 border border-slate-800/90 p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-sky-400" />
            <span>سوالات متداول درباره املاک {scopeLabel}</span>
          </h2>
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => (
              <details
                key={idx}
                open={idx === 0}
                className="group rounded-2xl bg-slate-950/75 border border-slate-800/90 px-4 py-3"
              >
                <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-slate-100">
                  <span>{faq.question}</span>
                  <ChevronDown className="w-4 h-4 text-amber-400 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-2.5 pt-2.5 border-t border-slate-800/70">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
