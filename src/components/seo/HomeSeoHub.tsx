"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Building2, Compass, MapPin, TrendingUp } from "lucide-react";
import {
  buildExploreCityUrl,
  buildExploreDealUrl,
  buildExploreDistrictUrl,
  buildExploreIntentUrl,
} from "@/lib/seo/seoConfig";

const TOP_CITIES: ReadonlyArray<{ province: string; city: string }> = [
  { province: "تهران", city: "تهران" },
  { province: "البرز", city: "کرج" },
  { province: "اصفهان", city: "اصفهان" },
  { province: "خراسان رضوی", city: "مشهد" },
  { province: "فارس", city: "شیراز" },
  { province: "آذربایجان شرقی", city: "تبریز" },
  { province: "مازندران", city: "ساری" },
  { province: "گیلان", city: "رشت" },
  { province: "قم", city: "قم" },
  { province: "خوزستان", city: "اهواز" },
  { province: "یزد", city: "یزد" },
  { province: "کرمان", city: "کرمان" },
];

const TOP_TEHRAN_DISTRICTS: readonly string[] = [
  "سعادت‌آباد",
  "شهرک غرب",
  "پونک",
  "نیاوران",
  "فرمانیه",
  "زعفرانیه",
  "جردن",
  "ونک",
  "یوسف‌آباد",
  "تهرانپارس",
  "ستارخان",
  "مرزداران",
];

export default function HomeSeoHub() {
  return (
    <section
      aria-label="کاوش سریع بازار مسکن ایران"
      className="mt-10 rounded-3xl bg-slate-900/55 border border-slate-800/90 p-5 sm:p-8 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-xl font-black text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-amber-400" />
            <span>کاوش سریع بازار مسکن شهرها و محله‌های ایران</span>
          </h2>
          <p className="text-xs text-slate-400">
            دسترسی مستقیم به صفحات تخصصی خرید، رهن و اجاره، تهاتر، مشارکت در ساخت و آمار قیمت هر متر در سراسر کشور
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold transition-colors"
          >
            <span>همه ۳۱ استان</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/price-index"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>شاخص قیمت</span>
          </Link>
          <Link
            href="/compare"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs font-bold transition-colors"
          >
            <span>مقایسه محله‌ها</span>
          </Link>
          <Link
            href="/agencies"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition-colors"
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>دپارتمان‌ها</span>
          </Link>
          <Link
            href="/guide"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400" />
            <span>مجله مسکن</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-2.5">
          <h3 className="text-xs font-black text-slate-300 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>املاک شهرهای پرجستجو</span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {TOP_CITIES.map((item) => (
              <Link
                key={`${item.province}-${item.city}`}
                href={buildExploreCityUrl(item.province, item.city)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-amber-500/40 text-xs text-slate-300 hover:text-amber-300 font-medium transition-colors"
              >
                املاک {item.city}
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-black text-slate-300 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-sky-400" />
            <span>محله‌های پرطرفدار تهران</span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {TOP_TEHRAN_DISTRICTS.map((district) => (
              <Link
                key={district}
                href={buildExploreDistrictUrl("تهران", "تهران", district)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-sky-500/40 text-xs text-slate-300 hover:text-sky-300 font-medium transition-colors"
              >
                {district}
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-black text-slate-300">دسته‌بندی معاملات ملکی</h3>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href={buildExploreIntentUrl("تهران", "تهران", "خرید-آپارتمان")}
              className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-amber-500/40 text-xs font-bold text-amber-300 transition-colors"
            >
              خرید آپارتمان تهران
            </Link>
            <Link
              href={buildExploreIntentUrl("تهران", "تهران", "رهن-و-اجاره")}
              className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-indigo-500/40 text-xs font-bold text-indigo-300 transition-colors"
            >
              رهن و اجاره تهران
            </Link>
            <Link
              href={buildExploreDealUrl("barter")}
              className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-sky-500/40 text-xs font-bold text-sky-300 transition-colors"
            >
              تهاتر و معاوضه
            </Link>
            <Link
              href={buildExploreDealUrl("partnership")}
              className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-emerald-500/40 text-xs font-bold text-emerald-300 transition-colors"
            >
              مشارکت در ساخت
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
