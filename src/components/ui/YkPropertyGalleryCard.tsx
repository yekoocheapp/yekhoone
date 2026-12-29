"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRightLeft,
  BedDouble,
  Bookmark,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  Flag,
  Home,
  Maximize2,
  MoreVertical,
  Phone,
  RotateCw,
  Ruler,
  Share2,
  Sparkles,
} from "lucide-react";
import {
  formatPersianNumber,
  getEffectivePricePerMeter,
  type Property,
} from "@/data/properties";
import { formatRelativePostedTime } from "@/lib/relativeTime";
import type { ShareableProperty } from "@/components/PropertyShareModal";
import YkCard from "./YkCard";

export interface YkPropertyGalleryCardProps {
  property: Property;
  href: string;
  isFavorite: boolean;
  favoritesEnabled: boolean;
  reportsEnabled: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onToggleFavorite: (id: number) => void;
  onShare: (prop: ShareableProperty) => void;
  onReportPreview: (target: { id: number; title: string; district: string }) => void;
  onContact: (prop: Property) => void;
}

export default function YkPropertyGalleryCard({
  property: prop,
  href,
  isFavorite,
  favoritesEnabled,
  reportsEnabled,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onToggleFavorite,
  onShare,
  onReportPreview,
  onContact,
}: YkPropertyGalleryCardProps) {
  const isBuyerDemand =
    prop.agentRole === "متقاضی" ||
    prop.agencyName === "درخواست متقاضی" ||
    (Array.isArray(prop.tags) && prop.tags.includes("درخواست متقاضی"));

  const isPartnership = Boolean(prop.isPartnership || prop.type === "partnership");
  const isBarter = Boolean(prop.isBarter || prop.type === "barter");

  const galleryImages = useMemo<string[]>(() => {
    if (isBuyerDemand) return ["/buyer-request-search.jpg"];
    const valid = Array.isArray(prop.images)
      ? prop.images
          .filter((img): img is string => typeof img === "string" && img.trim().length > 0)
          .map((img) => img.trim())
      : [];
    return valid.length > 0 ? valid.slice(0, 5) : ["/property-default-cover.svg"];
  }, [isBuyerDemand, prop.images]);

  const [scrubIndex, setScrubIndex] = useState(0);
  const activeImg = galleryImages[Math.min(scrubIndex, galleryImages.length - 1)] || galleryImages[0];

  const handleScrubMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (galleryImages.length <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 0.999);
    const nextIdx = Math.floor(ratio * galleryImages.length);
    if (nextIdx !== scrubIndex) setScrubIndex(nextIdx);
  };

  const dealPill = isBuyerDemand
    ? { label: "درخواست متقاضی", bg: "rgba(139, 92, 246, 0.92)", color: "#ffffff" }
    : isPartnership
    ? { label: "مشارکت در ساخت", bg: "rgba(16, 185, 129, 0.92)", color: "#042f2e" }
    : isBarter
    ? { label: "تهاتر", bg: "rgba(56, 189, 248, 0.92)", color: "#082f49" }
    : prop.type === "rent"
    ? { label: "رهن و اجاره", bg: "rgba(232, 185, 91, 0.94)", color: "#0b0f19" }
    : { label: "فروش", bg: "rgba(232, 185, 91, 0.94)", color: "#0b0f19" };

  const sharePriceLabel =
    prop.type === "rent"
      ? `رهن: ${formatPersianNumber(prop.deposit)} / اجاره: ${
          prop.rent === 0 ? "رهن کامل" : formatPersianNumber(prop.rent)
        }`
      : `${formatPersianNumber(prop.totalPrice || 0)} تومان`;

  const ppm =
    !isBuyerDemand && prop.type !== "rent" && !isPartnership
      ? getEffectivePricePerMeter(prop.totalPrice, prop.meters, prop.pricePerMeter)
      : 0;

  return (
    <YkCard
      elevation={1}
      specular
      rounded="2xl"
      className="flex flex-col h-full group overflow-hidden"
    >
      {/* Museum-Grade 16:10 Photo Frame with Hover-Scrub Multi-Photo Preview */}
      <div
        className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950 shrink-0"
        onMouseMove={handleScrubMove}
        onMouseLeave={() => setScrubIndex(0)}
      >
        <Link href={href} className="block relative w-full h-full">
          <Image
            src={activeImg}
            alt={`${prop.propertyType} در ${prop.district} — ${prop.title}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/25 pointer-events-none" />
        </Link>

        {/* Top Row: MAX 1 Deal Pill (Right) + Sleek Glass Action Cluster (Left) */}
        <div className="yk-media-overlay absolute top-3 inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className="px-3 py-1 rounded-full text-[11px] font-black shadow-lg backdrop-blur-md whitespace-nowrap"
            style={{ background: dealPill.bg, color: dealPill.color }}
          >
            {dealPill.label}
          </span>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              title="اشتراک‌گذاری آگهی"
              aria-label="اشتراک‌گذاری آگهی"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onShare({
                  id: prop.id,
                  title: prop.title,
                  district: prop.district,
                  priceLabel: sharePriceLabel,
                });
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border border-white/20 bg-slate-950/65 text-slate-100 hover:border-[var(--yk-gold)] hover:text-[var(--yk-gold)] transition-all cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>

            {favoritesEnabled && (
              <button
                type="button"
                title={isFavorite ? "حذف از نشان‌شده‌ها" : "نشان کردن آگهی"}
                aria-label={isFavorite ? "حذف از نشان‌شده‌ها" : "نشان کردن آگهی"}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleFavorite(prop.id);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer"
                style={
                  isFavorite
                    ? {
                        background: "var(--yk-gold)",
                        color: "var(--yk-gold-ink)",
                        borderColor: "var(--yk-gold)",
                      }
                    : {
                        background: "rgba(7, 11, 20, 0.65)",
                        color: "#f8fafc",
                        borderColor: "rgba(255, 255, 255, 0.2)",
                      }
                }
              >
                <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? "fill-current" : ""}`} />
              </button>
            )}

            {reportsEnabled && (
              <div className="relative">
                <button
                  type="button"
                  title="گزینه‌های بیشتر"
                  aria-label="گزینه‌های بیشتر"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleMenu();
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md border border-white/20 bg-slate-950/65 text-slate-100 hover:border-rose-400/50 transition-all cursor-pointer"
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </button>

                {menuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-10 left-0 w-48 p-1.5 rounded-2xl yk-glass-3 shadow-2xl z-30 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onCloseMenu();
                        onReportPreview({
                          id: prop.id,
                          title: prop.title,
                          district: prop.district,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-rose-500/15 text-slate-200 hover:text-rose-300 text-[11px] font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span>گزارش پیش‌نمایش آگهی</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Overlay: Verified Agency + Optional 360° Tour Pill */}
        <div className="yk-media-overlay absolute bottom-3 inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-md border border-emerald-400/30 min-w-0 max-w-[65%]">
            <CheckCircle2
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: isBuyerDemand ? "#c4b5fd" : "var(--yk-emerald)" }}
            />
            <span className="text-[11px] font-semibold text-slate-100 truncate">
              {prop.agencyName}
            </span>
          </div>

          {prop.hasVirtualTour && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full backdrop-blur-md text-[10px] font-black border shrink-0 whitespace-nowrap"
              style={{
                background: "rgba(56, 189, 248, 0.2)",
                borderColor: "rgba(56, 189, 248, 0.5)",
                color: "#e0f2fe",
              }}
            >
              <Eye className="w-3 h-3 shrink-0" />
              <span>تور ۳۶۰°</span>
            </span>
          )}
        </div>

        {/* Hover-Scrub Multi-Photo Segmented Champagne Indicator */}
        {galleryImages.length > 1 && (
          <div className="absolute bottom-0 inset-x-0 z-20 flex gap-1 px-3 pb-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            {galleryImages.map((_, idx) => (
              <span
                key={idx}
                className="h-[2.5px] flex-1 rounded-full transition-all duration-150"
                style={{
                  background:
                    idx === scrubIndex ? "var(--yk-gold)" : "rgba(255, 255, 255, 0.32)",
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="relative z-10 p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2.5">
          {/* District + Type + Relative Time */}
          <div
            className="flex items-center justify-between gap-2 text-[11px]"
            style={{ color: "var(--yk-ink-3)" }}
          >
            <span className="font-semibold truncate">
              {prop.propertyType} • {prop.district}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap yk-tabular-nums">
              {prop.isFreshShield ? (
                <Sparkles className="w-3 h-3" style={{ color: "var(--yk-emerald)" }} />
              ) : prop.lastAlgorithmicBump ? (
                <RotateCw className="w-3 h-3" style={{ color: "var(--yk-sapphire)" }} />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              <span suppressHydrationWarning>
                {prop.isFreshShield
                  ? "تازه ثبت‌شده"
                  : formatRelativePostedTime(prop.createdAt)}
              </span>
            </span>
          </div>

          <Link href={href} className="block">
            <h3
              className="text-sm sm:text-[15px] font-extrabold line-clamp-1 transition-colors group-hover:text-[var(--yk-gold)]"
              style={{ color: "var(--yk-ink-1)" }}
            >
              {prop.title}
            </h3>
          </Link>

          {/* 3-Column Architectural Spec Strip */}
          <div
            className="grid grid-cols-3 gap-1.5 py-2 px-2 rounded-xl border text-[11px] yk-tabular-nums"
            style={{
              background: "var(--yk-surface-input)",
              borderColor: "var(--yk-border)",
              color: "var(--yk-ink-2)",
            }}
          >
            <div className="flex items-center justify-center gap-1 truncate">
              <Maximize2 className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
              <span>{formatPersianNumber(prop.meters)} متر</span>
            </div>

            {isPartnership ? (
              <>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Ruler className="w-3 h-3 shrink-0" style={{ color: "var(--yk-emerald)" }} />
                  <span>
                    {prop.frontageMeters
                      ? `بر ${formatPersianNumber(prop.frontageMeters)}م`
                      : prop.partnershipTerms?.zoningCode || "مشارکت"}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Compass className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>
                    {prop.streetWidth
                      ? `گذر ${formatPersianNumber(prop.streetWidth)}م`
                      : prop.partnershipTerms?.isWornTexture
                      ? "فرسوده"
                      : "کلنگی"}
                  </span>
                </div>
              </>
            ) : prop.propertyType === "زمین" || prop.propertyType === "کلنگی" ? (
              <>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Compass className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>
                    {prop.streetWidth ? `گذر ${formatPersianNumber(prop.streetWidth)}م` : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Building2 className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>
                    {prop.frontageMeters ? `بر ${formatPersianNumber(prop.frontageMeters)}م` : "—"}
                  </span>
                </div>
              </>
            ) : prop.propertyType === "باغ" ? (
              <>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Home className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>بنا {formatPersianNumber(prop.buildingArea || 0)}م</span>
                </div>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Sparkles className="w-3 h-3 shrink-0" style={{ color: "var(--yk-sapphire)" }} />
                  <span>حق‌آبه</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center gap-1 truncate">
                  <BedDouble className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>{formatPersianNumber(prop.bedrooms)} خواب</span>
                </div>
                <div className="flex items-center justify-center gap-1 truncate">
                  <Car className="w-3 h-3 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span>{prop.hasParking ? "پارکینگ" : "بی‌پارکینگ"}</span>
                </div>
              </>
            )}
          </div>

          {/* Compact Structured Partnership / Barter Callout */}
          {isPartnership && prop.partnershipTerms && (
            <div
              className="px-2.5 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2"
              style={{
                background: "var(--yk-emerald-soft)",
                borderColor: "rgba(16, 185, 129, 0.28)",
                color: "var(--yk-emerald)",
              }}
            >
              <span className="font-bold truncate">
                {formatPersianNumber(prop.partnershipTerms.ownerSharePercent)}٪ مالک /{" "}
                {formatPersianNumber(prop.partnershipTerms.builderSharePercent)}٪ سازنده
              </span>
              {prop.partnershipTerms.belaAvazTomans && (
                <span className="font-semibold shrink-0" style={{ color: "var(--yk-gold)" }}>
                  بلاعوض: {formatPersianNumber(prop.partnershipTerms.belaAvazTomans)}
                </span>
              )}
            </div>
          )}

          {isBarter && !isPartnership && prop.barterTerms && (
            <div
              className="px-2.5 py-2 rounded-xl border text-[11px] flex items-center gap-1.5"
              style={{
                background: "var(--yk-sapphire-soft)",
                borderColor: "rgba(56, 189, 248, 0.28)",
                color: "var(--yk-ink-2)",
              }}
            >
              <ArrowRightLeft className="w-3 h-3 shrink-0" style={{ color: "var(--yk-sapphire)" }} />
              <span className="truncate">{prop.barterTerms.targetAssetLabel}</span>
            </div>
          )}
        </div>

        {/* Pricing + Disciplined 2-Button Footer */}
        <div className="space-y-3 pt-2 border-t" style={{ borderColor: "var(--yk-border)" }}>
          <div className="flex items-end justify-between gap-2 yk-tabular-nums">
            {prop.type === "rent" ? (
              <div className="min-w-0">
                <div className="text-[11px]" style={{ color: "var(--yk-ink-3)" }}>
                  رهن: <strong style={{ color: "var(--yk-ink-1)" }}>{formatPersianNumber(prop.deposit)}</strong>
                </div>
                <div className="text-sm sm:text-base font-black" style={{ color: "var(--yk-gold)" }}>
                  {prop.rent === 0 ? "رهن کامل" : `اجاره ${formatPersianNumber(prop.rent)}`}
                </div>
              </div>
            ) : isPartnership ? (
              <div className="min-w-0">
                <div className="text-[11px]" style={{ color: "var(--yk-ink-3)" }}>
                  سهم مشارکت
                </div>
                <div className="text-sm font-black" style={{ color: "var(--yk-emerald)" }}>
                  {formatPersianNumber(prop.partnershipTerms?.ownerSharePercent || 60)}٪ مالک
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <div className="text-[11px]" style={{ color: "var(--yk-ink-3)" }}>
                  {isBuyerDemand ? "بودجه اعلامی" : isBarter ? "ارزش تهاتر" : "قیمت کل"}
                </div>
                <div
                  className="text-sm sm:text-base font-black truncate"
                  style={{ color: isBuyerDemand ? "#c4b5fd" : "var(--yk-gold)" }}
                >
                  {formatPersianNumber(prop.totalPrice || 0)}{" "}
                  <span className="text-[10px] font-semibold" style={{ color: "var(--yk-ink-3)" }}>
                    تومان
                  </span>
                </div>
              </div>
            )}

            {ppm > 0 && (
              <div className="text-left shrink-0">
                <div className="text-[10px]" style={{ color: "var(--yk-ink-3)" }}>
                  متری
                </div>
                <div className="text-xs font-bold" style={{ color: "var(--yk-ink-2)" }}>
                  {formatPersianNumber(ppm)}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onContact(prop)}
              className="yk-btn-glass h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Phone
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: isBuyerDemand ? "#c4b5fd" : "var(--yk-emerald)" }}
              />
              <span className="truncate">{isBuyerDemand ? "تماس" : "تماس"}</span>
            </button>

            <Link
              href={href}
              className="yk-btn-gold h-9 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5"
            >
              <span>مشاهده کامل</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </YkCard>
  );
}
