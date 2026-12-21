"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Bookmark,
  Search,
  MapPin,
  Maximize2,
  BedDouble,
  ExternalLink,
  Trash2,
  ChevronLeft,
  RefreshCw,
  Building2,
  ArrowRightLeft
} from "lucide-react";
import { useUser } from "@/context/UserContext";
import { formatPersianNumber, getEffectivePricePerMeter, initialProperties } from "@/data/properties";

interface BookmarkedProperty {
  id: number;
  title: string;
  district: string;
  type: string;
  propertyType: string;
  meters: number;
  bedrooms: number;
  deposit: number;
  rent: number;
  totalPrice?: number | null;
  pricePerMeter?: number | null;
  isBarter?: boolean;
  isPartnership?: boolean;
  images?: string[] | string | null;
  agentRole?: string | null;
  agencyName?: string | null;
  tags?: string[] | string | null;
}

function resolveCoverImage(prop: BookmarkedProperty): string {
  const isBuyerDemand =
    prop.agentRole === "متقاضی" ||
    prop.agencyName === "درخواست متقاضی" ||
    (Array.isArray(prop.tags) && prop.tags.includes("درخواست متقاضی"));

  if (isBuyerDemand) return "/buyer-request-search.jpg";

  let imgs: unknown[] = [];
  if (Array.isArray(prop.images)) {
    imgs = prop.images;
  } else if (typeof prop.images === "string") {
    try {
      const parsed = JSON.parse(prop.images);
      imgs = Array.isArray(parsed) ? parsed : [prop.images];
    } catch {
      imgs = [prop.images];
    }
  }
  const firstValid = imgs.find(
    (img): img is string => typeof img === "string" && img.trim().length > 0
  );
  return firstValid || "/property-default-cover.svg";
}

export default function BookmarkedPropertiesPanel() {
  const { buyerProfile, toggleFavorite, baseUser } = useUser();
  const [items, setItems] = useState<BookmarkedProperty[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const favoriteIds = buyerProfile.favoritePropertyIds;
  const favoriteIdsKey = favoriteIds.join(",");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (baseUser) {
          const res = await fetch("/api/favorites");
          if (res.ok) {
            const data = await res.json();
            if (active && data.success && Array.isArray(data.favorites)) {
              setItems(data.favorites);
              return;
            }
          }
        }
        if (active) {
          const idSet = new Set(favoriteIdsKey ? favoriteIdsKey.split(",").map(Number) : []);
          const fallback = initialProperties.filter((p) => idSet.has(p.id));
          setItems(fallback);
        }
      } catch {
        if (active) {
          const idSet = new Set(favoriteIdsKey ? favoriteIdsKey.split(",").map(Number) : []);
          const fallback = initialProperties.filter((p) => idSet.has(p.id));
          setItems(fallback);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [baseUser, favoriteIdsKey]);

  // Keep visible list immediately synced when user unbookmarks an item
  const visibleItems = items.filter((item) => favoriteIds.includes(item.id));

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-slate-900/60 border border-slate-800">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-amber-400 fill-amber-400" />
            <span>آگهی‌های نشان‌شده شما</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-400 font-bold border border-slate-700">
              {formatPersianNumber(visibleItems.length)} آگهی
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            تمام آگهی‌هایی که در صفحه اصلی یا صفحه جزئیات نشان کرده‌اید برای دسترسی و مقایسه سریع در اینجا نگهداری می‌شوند.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all border border-slate-700/60 self-start sm:self-auto"
        >
          <Search className="w-3.5 h-3.5 text-amber-400" />
          <span>جستجو و نشان کردن آگهی بیشتر</span>
        </Link>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="py-16 text-center rounded-3xl bg-slate-900/40 border border-slate-800/80 space-y-3">
          <RefreshCw className="w-7 h-7 text-amber-400 animate-spin mx-auto" />
          <p className="text-xs text-slate-400 font-semibold">در حال بارگذاری آگهی‌های نشان‌شده...</p>
        </div>
      ) : visibleItems.length === 0 ? (
        /* Empty State */
        <div className="text-center py-16 px-4 rounded-3xl bg-slate-900/40 border border-dashed border-slate-800 space-y-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto text-slate-500">
            <Bookmark className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-black text-white">هنوز هیچ آگهی را نشان نکرده‌اید</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              هنگام مشاهده آگهی‌ها در صفحه اصلی یا صفحه جزئیات ملک، با کلیک روی آیکون نشان (بوکمارک) می‌توانید آگهی‌های دلخواهتان را در این بخش ذخیره کنید.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all hover:scale-[1.02]"
          >
            <span>مشاهده آگهی‌های صفحه اصلی</span>
            <ChevronLeft className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        /* Bookmarked Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {visibleItems.map((prop) => {
            const cover = resolveCoverImage(prop);
            return (
              <div
                key={prop.id}
                className="rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-amber-500/40 overflow-hidden flex flex-col transition-all group shadow-lg"
              >
                {/* Cover Image */}
                <div className="relative h-44 w-full bg-slate-950 overflow-hidden">
                  <Link href={`/property/${prop.id}`} className="block relative w-full h-full">
                    <Image
                      src={cover}
                      alt={prop.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/30" />
                  </Link>

                  <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-start justify-between gap-2 pointer-events-none">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0 flex-1">
                      {prop.isPartnership || prop.type === "partnership" ? (
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500 text-slate-950 flex items-center gap-1 whitespace-nowrap">
                          <Building2 className="w-3 h-3" />
                          <span>مشارکت</span>
                        </span>
                      ) : prop.isBarter || prop.type === "barter" ? (
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-sky-500 text-slate-950 flex items-center gap-1 whitespace-nowrap">
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>تهاتر</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500 text-slate-950 whitespace-nowrap">
                          {prop.type === "rent" ? "رهن و اجاره" : "فروش"}
                        </span>
                      )}
                      <span
                        title={prop.district}
                        className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-950/75 backdrop-blur-md text-slate-200 border border-white/10 max-w-[130px] truncate"
                      >
                        {prop.district}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(prop.id)}
                      title="حذف از نشان‌شده‌ها"
                      className="pointer-events-auto shrink-0 w-8 h-8 rounded-xl bg-amber-500 text-slate-950 border border-amber-300 flex items-center justify-center hover:bg-rose-500 hover:text-white hover:border-rose-400 transition-colors cursor-pointer shadow-md"
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <Link
                      href={`/property/${prop.id}`}
                      className="text-sm font-bold text-white hover:text-amber-400 transition-colors line-clamp-2 leading-snug block"
                    >
                      {prop.title}
                    </Link>

                    <div className="flex items-center flex-wrap gap-3 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        <span>{prop.district}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
                        <span>{formatPersianNumber(prop.meters)} متر</span>
                      </span>
                      {prop.bedrooms > 0 && (
                        <span className="flex items-center gap-1">
                          <BedDouble className="w-3.5 h-3.5 text-slate-500" />
                          <span>{formatPersianNumber(prop.bedrooms)} خواب</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Price & Actions */}
                  <div className="pt-3 border-t border-slate-800/80 space-y-3">
                    {prop.type === "rent" ? (
                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-400">ودیعه:</span>
                          <span className="font-bold text-white">{formatPersianNumber(prop.deposit)} تومان</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">اجاره:</span>
                          <span className="font-extrabold text-amber-400">
                            {prop.rent === 0 ? "رهن کامل" : `${formatPersianNumber(prop.rent)} تومان`}
                          </span>
                        </div>
                      </div>
                    ) : (() => {
                      const ppm = getEffectivePricePerMeter(prop.totalPrice, prop.meters, prop.pricePerMeter);
                      return (
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">قیمت کل:</span>
                            <span className="font-extrabold text-amber-400 text-sm">
                              {prop.totalPrice ? `${formatPersianNumber(prop.totalPrice)} تومان` : "توافقی"}
                            </span>
                          </div>
                          {ppm > 0 && (
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-slate-500">قیمت هر متر:</span>
                              <span className="font-bold text-slate-300">
                                {formatPersianNumber(ppm)} تومان
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-5 gap-2">
                      <Link
                        href={`/property/${prop.id}`}
                        className="col-span-4 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                      >
                        <span>مشاهده آگهی</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(prop.id)}
                        title="حذف از نشان‌شده‌ها"
                        className="col-span-1 flex items-center justify-center py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-500/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
