import React from "react";
import Link from "next/link";
import { BedDouble, Car, CheckCircle2, Home, MapPin, Maximize2 } from "lucide-react";
import type { ExplorePropertyCard } from "@/lib/seo/marketPulse";
import {
  DEAL_SEO_META,
  buildPropertyUrl,
  formatTomansCompactFa,
  isValidDealSeoSlug,
  parseJsonStringArray,
  toFaDigits,
} from "@/lib/seo/seoConfig";

function parseCardPrice(raw?: string | null): number {
  if (!raw) return 0;
  const digits = String(raw)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^\d]/g, "");
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export default function ExploreListingGrid({
  properties,
  emptyTitle = "هنوز فایلی در این محدوده ثبت نشده است",
  emptyHint = "می‌توانید سایر شهرها و محله‌ها را بررسی کنید یا اولین آگهی این محدوده را ثبت نمایید.",
}: {
  properties: ExplorePropertyCard[];
  emptyTitle?: string;
  emptyHint?: string;
}) {
  if (properties.length === 0) {
    return (
      <div className="rounded-3xl bg-slate-900/50 border border-slate-800 p-8 sm:p-12 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-slate-800 text-amber-400 flex items-center justify-center mx-auto">
          <Home className="w-6 h-6" />
        </div>
        <h3 className="text-base font-black text-white">{emptyTitle}</h3>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
          {emptyHint}
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/explore"
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors"
          >
            مشاهده همه شهرها
          </Link>
          <Link
            href="/submit-property"
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors"
          >
            ثبت آگهی جدید
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {properties.map((prop, idx) => {
        const imgs = parseJsonStringArray(prop.images).filter(
          (u) => u.startsWith("/") || /^https?:\/\//i.test(u)
        );
        const cover = imgs[0] || "/tehran-night-hero.jpg";
        const isBuyerDemand = prop.postKind === "buyer_request";
        const dealMeta = isValidDealSeoSlug(prop.type)
          ? DEAL_SEO_META[prop.type]
          : null;

        const priceLabel =
          prop.type === "rent"
            ? `ودیعه ${formatTomansCompactFa(parseCardPrice(prop.deposit))}`
            : formatTomansCompactFa(parseCardPrice(prop.totalPrice));
        const rentSub =
          prop.type === "rent"
            ? parseCardPrice(prop.rent) === 0
              ? "رهن کامل"
              : `اجاره ${formatTomansCompactFa(parseCardPrice(prop.rent))}`
            : null;

        return (
          <Link
            key={prop.id}
            href={buildPropertyUrl(prop.id, prop.title, prop.district, prop.city)}
            className="group rounded-3xl overflow-hidden bg-slate-900/80 border border-slate-800 hover:border-amber-500/45 transition-all flex flex-col"
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cover}
                alt={`${prop.propertyType} ${toFaDigits(prop.meters)} متری در ${prop.district}، ${prop.city} — ${prop.title}`}
                loading={idx < 3 ? "eager" : "lazy"}
                fetchPriority={idx < 3 ? "high" : "auto"}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                {isBuyerDemand ? (
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-violet-500/20 text-violet-200 border border-violet-500/40 backdrop-blur-sm">
                    درخواست متقاضی
                  </span>
                ) : dealMeta ? (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black border backdrop-blur-sm ${dealMeta.badgeClass}`}
                  >
                    {dealMeta.shortLabelFa}
                  </span>
                ) : null}
                {prop.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-500/35 backdrop-blur-sm">
                    <CheckCircle2 className="w-3 h-3" />
                    تأییدشده
                  </span>
                )}
              </div>
              <div className="absolute bottom-3 right-3 left-3 flex items-center gap-1 text-[11px] text-slate-200 font-bold">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">
                  {prop.district}، {prop.city}
                </span>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <h3 className="text-sm font-black text-white group-hover:text-amber-300 transition-colors line-clamp-2 leading-snug">
                  {prop.title}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <Maximize2 className="w-3 h-3 text-amber-400" />
                    {toFaDigits(prop.meters)} متر
                  </span>
                  {prop.bedrooms > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <BedDouble className="w-3 h-3 text-sky-400" />
                      {toFaDigits(prop.bedrooms)} خواب
                    </span>
                  )}
                  {prop.hasParking && (
                    <span className="inline-flex items-center gap-1">
                      <Car className="w-3 h-3 text-emerald-400" />
                      پارکینگ
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-end justify-between gap-2">
                <div>
                  <div className="text-sm font-black text-amber-300">{priceLabel}</div>
                  {rentSub && (
                    <div className="text-[11px] text-slate-400 mt-0.5">{rentSub}</div>
                  )}
                </div>
                <span className="text-[11px] font-bold text-slate-300 group-hover:text-amber-300 transition-colors">
                  مشاهده ←
                </span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
