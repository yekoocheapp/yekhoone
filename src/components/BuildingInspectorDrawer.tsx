"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  formatPersianNumber,
  getEffectivePricePerMeter,
  parsePositiveNumber,
  type BarterTerms,
  type PartnershipTerms
} from "@/data/properties";
import NavigationAppLinks from "@/components/NavigationAppLinks";
import VerifiedBadge from "@/components/VerifiedBadge";
import {
  MapPin,
  X,
  Maximize2,
  BedDouble,
  Layers,
  Calendar,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCheck2,
  Wind,
  Flame,
  Building2,
  Car,
  Home,
  Sparkles,
  ArrowRightLeft,
  Ruler,
  Eye,
  Users
} from "lucide-react";

export interface MapListingDetail {
  id: number | string;
  title: string;
  type?: string | null;
  propertyType?: string | null;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  address?: string | null;
  meters?: number | string | null;
  bedrooms?: number | string | null;
  floor?: number | string | null;
  totalFloors?: number | string | null;
  unitsPerFloor?: number | string | null;
  age?: number | string | null;
  frontageMeters?: number | string | null;
  streetWidth?: number | string | null;
  totalPrice?: number | string | null;
  pricePerMeter?: number | string | null;
  deposit?: number | string | null;
  rent?: number | string | null;
  orientation?: string | null;
  deedStatus?: string | null;
  coolingSystem?: string | null;
  heatingSystem?: string | null;
  flooring?: string | null;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  hasBalcony?: boolean;
  hasRoofGarden?: boolean;
  hasPoolSaunaJacuzzi?: boolean;
  hasFiberInternet?: boolean;
  hasCentralAntenna?: boolean;
  hasWaterPumpTank?: boolean;
  hasVirtualTour?: boolean;
  isBarter?: boolean;
  isPartnership?: boolean;
  isVerified?: boolean;
  images?: string[] | null;
  description?: string | null;
  agencyName?: string | null;
  agentName?: string | null;
  agency?: {
    id?: string | number;
    name?: string | null;
    isVerified?: boolean;
  } | null;
  barterTerms?: BarterTerms | null;
  partnershipTerms?: PartnershipTerms | null;
  locationVisibility?: string | null;
  locationRadiusMeters?: number | null;
  coordinates: { lat: number; lng: number };
}

interface BuildingInspectorDrawerProps {
  listing: MapListingDetail | null;
  onClose: () => void;
}

function sanitizeImageSrc(src: string): string | null {
  const trimmed = src.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    (lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("/")) &&
    !lower.includes("javascript:") &&
    !lower.includes("data:")
  ) {
    return trimmed;
  }
  return null;
}

function ListingDrawerContent({
  listing,
  onClose
}: {
  listing: MapListingDetail;
  onClose: () => void;
}) {
  const [imageIndex, setImageIndex] = useState(0);

  const safeImages = (Array.isArray(listing.images) ? listing.images : [])
    .filter((img): img is string => typeof img === "string")
    .map(sanitizeImageSrc)
    .filter((img): img is string => Boolean(img));

  const activeImage = safeImages[imageIndex] || safeImages[0] || null;

  const isPartnership = listing.type === "partnership" || Boolean(listing.isPartnership);
  const isBarter = !isPartnership && (listing.type === "barter" || Boolean(listing.isBarter));
  const isRent = !isPartnership && !isBarter && listing.type === "rent";

  const dealBadge = isPartnership
    ? { label: "مشارکت در ساخت", className: "bg-emerald-500/15 border-emerald-500/35 text-emerald-300" }
    : isBarter
    ? { label: "تهاتر", className: "bg-sky-500/15 border-sky-500/35 text-sky-300" }
    : isRent
    ? { label: "رهن و اجاره", className: "bg-emerald-500/15 border-emerald-500/35 text-emerald-300" }
    : { label: "فروش", className: "bg-amber-500/15 border-amber-500/35 text-amber-300" };

  const metersNum = parsePositiveNumber(listing.meters);
  const bedroomsNum = parsePositiveNumber(listing.bedrooms);
  const floorNum = parsePositiveNumber(listing.floor);
  const totalFloorsNum = parsePositiveNumber(listing.totalFloors);
  const unitsPerFloorNum = parsePositiveNumber(listing.unitsPerFloor);
  const frontageNum = parsePositiveNumber(listing.frontageMeters);
  const streetWidthNum = parsePositiveNumber(listing.streetWidth);
  const hasAge =
    listing.age !== undefined &&
    listing.age !== null &&
    listing.age !== "" &&
    Number.isFinite(Number(listing.age)) &&
    Number(listing.age) >= 0;
  const ageNum = hasAge ? Number(listing.age) : -1;

  const totalPriceNum = parsePositiveNumber(listing.totalPrice);
  const depositNum = parsePositiveNumber(listing.deposit);
  const rentNum = parsePositiveNumber(listing.rent);
  const pricePerMeterNum = getEffectivePricePerMeter(
    listing.totalPrice,
    listing.meters,
    listing.pricePerMeter
  );

  // Strictly real specs only — zero fabricated defaults
  const specItems: Array<{ label: string; value: string; icon: React.ReactNode }> = [];
  if (metersNum > 0) {
    specItems.push({
      label: "متراژ",
      value: `${formatPersianNumber(metersNum)} متر`,
      icon: <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
    });
  }
  if (bedroomsNum > 0) {
    specItems.push({
      label: "اتاق خواب",
      value: `${formatPersianNumber(bedroomsNum)} خواب`,
      icon: <BedDouble className="w-3.5 h-3.5 text-amber-400" />
    });
  }
  if (floorNum > 0) {
    specItems.push({
      label: "طبقه",
      value:
        totalFloorsNum > 0
          ? `${formatPersianNumber(floorNum)} از ${formatPersianNumber(totalFloorsNum)}`
          : formatPersianNumber(floorNum),
      icon: <Layers className="w-3.5 h-3.5 text-amber-400" />
    });
  }
  if (hasAge) {
    specItems.push({
      label: "سن بنا",
      value: ageNum === 0 ? "نوساز" : `${formatPersianNumber(ageNum)} سال ساخت`,
      icon: <Calendar className="w-3.5 h-3.5 text-amber-400" />
    });
  }
  if (unitsPerFloorNum > 0) {
    specItems.push({
      label: "واحد در طبقه",
      value: `${formatPersianNumber(unitsPerFloorNum)} واحد`,
      icon: <Users className="w-3.5 h-3.5 text-amber-400" />
    });
  }
  if (frontageNum > 0) {
    specItems.push({
      label: "طول بر",
      value: `${formatPersianNumber(frontageNum)} متر`,
      icon: <Ruler className="w-3.5 h-3.5 text-amber-400" />
    });
  }
  if (streetWidthNum > 0) {
    specItems.push({
      label: "عرض گذر",
      value: `${formatPersianNumber(streetWidthNum)} متر`,
      icon: <Compass className="w-3.5 h-3.5 text-sky-400" />
    });
  }
  if (isPartnership && listing.partnershipTerms?.netAreaMeters && listing.partnershipTerms.netAreaMeters > 0) {
    specItems.push({
      label: "پس از اصلاحی",
      value: `${formatPersianNumber(listing.partnershipTerms.netAreaMeters)} متر`,
      icon: <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
    });
  }
  if (isPartnership && listing.partnershipTerms?.zoningCode) {
    specItems.push({
      label: "پهنه",
      value: listing.partnershipTerms.zoningCode,
      icon: <Building2 className="w-3.5 h-3.5 text-sky-400" />
    });
  }

  // Strictly real amenities where DB flag is true
  const amenityItems: Array<{ label: string; icon: React.ReactNode }> = [];
  if (listing.hasElevator) amenityItems.push({ label: "آسانسور", icon: <Building2 className="w-3.5 h-3.5 text-amber-400" /> });
  if (listing.hasParking) amenityItems.push({ label: "پارکینگ", icon: <Car className="w-3.5 h-3.5 text-amber-400" /> });
  if (listing.hasStorage) amenityItems.push({ label: "انباری", icon: <Home className="w-3.5 h-3.5 text-amber-400" /> });
  if (listing.hasBalcony) amenityItems.push({ label: "بالکن", icon: <Sparkles className="w-3.5 h-3.5 text-amber-400" /> });
  if (listing.hasRoofGarden) amenityItems.push({ label: "روف‌گاردن", icon: <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> });
  if (listing.hasPoolSaunaJacuzzi) amenityItems.push({ label: "استخر، سونا و جکوزی", icon: <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> });
  if (listing.hasFiberInternet) amenityItems.push({ label: "فیبر نوری", icon: <Sparkles className="w-3.5 h-3.5 text-amber-400" /> });
  if (listing.hasCentralAntenna) amenityItems.push({ label: "آنتن مرکزی", icon: <Sparkles className="w-3.5 h-3.5 text-slate-300" /> });
  if (listing.hasWaterPumpTank) amenityItems.push({ label: "پمپ و مخزن آب", icon: <Sparkles className="w-3.5 h-3.5 text-sky-400" /> });
  if (listing.hasVirtualTour) amenityItems.push({ label: "تور مجازی ۳۶۰°", icon: <Eye className="w-3.5 h-3.5 text-indigo-300" /> });

  // Strictly real technical details if non-empty
  const detailRows: Array<{ label: string; value: string; icon: React.ReactNode }> = [];
  if (listing.orientation?.trim()) {
    detailRows.push({ label: "جهت جغرافیایی", value: listing.orientation.trim(), icon: <Compass className="w-3.5 h-3.5 text-amber-400" /> });
  }
  if (listing.deedStatus?.trim()) {
    detailRows.push({ label: "وضعیت سند", value: listing.deedStatus.trim(), icon: <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" /> });
  }
  if (listing.coolingSystem?.trim()) {
    detailRows.push({ label: "سرمایش", value: listing.coolingSystem.trim(), icon: <Wind className="w-3.5 h-3.5 text-cyan-400" /> });
  }
  if (listing.heatingSystem?.trim()) {
    detailRows.push({ label: "گرمایش", value: listing.heatingSystem.trim(), icon: <Flame className="w-3.5 h-3.5 text-orange-400" /> });
  }
  if (listing.flooring?.trim()) {
    detailRows.push({ label: "کفپوش", value: listing.flooring.trim(), icon: <Layers className="w-3.5 h-3.5 text-amber-400" /> });
  }

  const displayAgencyName = listing.agency?.name?.trim() || listing.agencyName?.trim() || "";
  const isAgencyVerified = Boolean(listing.agency?.isVerified);
  const locationText = listing.address?.trim() || listing.district?.trim() || "";
  const numericId = Number(listing.id);
  const fileCode = Number.isFinite(numericId) ? `YK-${numericId + 1040}` : `YK-${listing.id}`;

  return (
    <aside
      aria-label="جزئیات آگهی ملک انتخاب‌شده"
      className="fixed inset-y-0 left-0 w-full sm:w-[420px] md:w-[450px] bg-slate-950/95 backdrop-blur-2xl border-r border-slate-800 shadow-2xl z-40 flex flex-col animate-in slide-in-from-left duration-300"
    >
      {/* ==================== STICKY TOP HEADER ==================== */}
      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className={`text-[11px] px-2.5 py-0.5 rounded-full border font-bold ${dealBadge.className}`}>
            {dealBadge.label}
          </span>
          {listing.propertyType?.trim() && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 font-medium">
              {listing.propertyType.trim()}
            </span>
          )}
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700/80 text-slate-400 font-medium" dir="ltr">
            {fileCode}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
          title="بستن جزئیات آگهی"
          aria-label="بستن جزئیات آگهی"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ==================== SCROLLABLE LISTING CONTENT ==================== */}
      <div className="flex-1 overflow-y-auto">
        {/* Listing Photo / Carousel */}
        {activeImage && (
          <div className="relative w-full h-48 sm:h-52 bg-slate-900 border-b border-slate-800 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImage}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
            {safeImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setImageIndex((prev) => (prev === 0 ? safeImages.length - 1 : prev - 1))
                  }
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-slate-950/75 hover:bg-slate-950 text-white border border-white/10 transition-colors cursor-pointer"
                  aria-label="تصویر قبلی"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setImageIndex((prev) => (prev === safeImages.length - 1 ? 0 : prev + 1))
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-slate-950/75 hover:bg-slate-950 text-white border border-white/10 transition-colors cursor-pointer"
                  aria-label="تصویر بعدی"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-slate-950/80 backdrop-blur-md text-white text-[11px] font-bold border border-white/10">
                  {formatPersianNumber(imageIndex + 1)} از {formatPersianNumber(safeImages.length)}
                </div>
              </>
            )}
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-4">
          {/* Title & Location */}
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug">
              {listing.title}
            </h2>
            {locationText && (
              <p className="text-xs text-slate-400 flex items-start gap-1.5 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{locationText}</span>
              </p>
            )}
            {(displayAgencyName || listing.agentName?.trim()) && (
              <div className="flex items-center gap-1.5 flex-wrap text-xs pt-0.5">
                {displayAgencyName && (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                    <span>{displayAgencyName}</span>
                    {isAgencyVerified && <VerifiedBadge size="xs" title="دپارتمان تأییدشده" />}
                  </span>
                )}
                {displayAgencyName && listing.agentName?.trim() && (
                  <span className="text-slate-600">•</span>
                )}
                {listing.agentName?.trim() && (
                  <span className="text-slate-300">{listing.agentName.trim()}</span>
                )}
              </div>
            )}
          </div>

          {/* Pricing Card (Real Price Total + Price Per Meter) */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
            {isPartnership ? (
              <>
                {listing.partnershipTerms && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400">سهم طرفین:</span>
                      <span className="font-extrabold text-emerald-400 text-sm">
                        {formatPersianNumber(listing.partnershipTerms.ownerSharePercent)}٪ مالک /{" "}
                        {formatPersianNumber(listing.partnershipTerms.builderSharePercent)}٪ سازنده
                      </span>
                    </div>
                    {parsePositiveNumber(listing.partnershipTerms.belaAvazTomans) > 0 && (
                      <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-800/80">
                        <span className="text-slate-400">مبلغ بلاعوض:</span>
                        <span className="font-bold text-amber-400">
                          {formatPersianNumber(listing.partnershipTerms.belaAvazTomans || 0)} تومان
                        </span>
                      </div>
                    )}
                    {parsePositiveNumber(listing.partnershipTerms.projectDurationMonths) > 0 && (
                      <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-800/80">
                        <span className="text-slate-400">مدت اجرا:</span>
                        <span className="font-bold text-white">
                          {formatPersianNumber(listing.partnershipTerms.projectDurationMonths || 0)} ماه
                        </span>
                      </div>
                    )}
                    {listing.partnershipTerms.permitStatus?.trim() && (
                      <div className="text-xs pt-2 border-t border-slate-800/80">
                        <span className="text-slate-400 block mb-0.5">وضعیت پروانه:</span>
                        <span className="text-slate-200">{listing.partnershipTerms.permitStatus.trim()}</span>
                      </div>
                    )}
                  </>
                )}
              </>
            ) : isRent ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">ودیعه (رهن):</span>
                  <span className="font-extrabold text-white text-sm sm:text-base">
                    {formatPersianNumber(depositNum)} تومان
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <span className="text-xs text-slate-400">اجاره ماهانه:</span>
                  <span className="font-extrabold text-emerald-400 text-sm sm:text-base">
                    {rentNum === 0 ? "رهن کامل" : `${formatPersianNumber(rentNum)} تومان`}
                  </span>
                </div>
              </>
            ) : isBarter ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">ارزش کارشناسی تهاتر:</span>
                  <span className="font-extrabold text-sky-400 text-sm sm:text-base">
                    {totalPriceNum > 0 ? `${formatPersianNumber(totalPriceNum)} تومان` : "توافقی"}
                  </span>
                </div>
                {pricePerMeterNum > 0 && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <span className="text-xs text-slate-400">قیمت هر متر:</span>
                    <span className="font-bold text-slate-200 text-xs sm:text-sm">
                      {formatPersianNumber(pricePerMeterNum)} تومان
                    </span>
                  </div>
                )}
                {listing.barterTerms?.targetAssetLabel?.trim() && (
                  <div className="pt-2 border-t border-slate-800/80 space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 text-sky-300 font-bold">
                      <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                      <span>شرایط معاوضه:</span>
                    </div>
                    <p className="text-slate-200 leading-relaxed">
                      {listing.barterTerms.targetAssetLabel.trim()}
                    </p>
                    {parsePositiveNumber(listing.barterTerms.cashDeltaTomans) > 0 && (
                      <div className="text-[11px] text-amber-300 pt-1">
                        سقف سرک نقدی: {formatPersianNumber(listing.barterTerms.cashDeltaTomans || 0)} تومان
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">قیمت کل:</span>
                  <span className="font-extrabold text-amber-400 text-base sm:text-lg">
                    {totalPriceNum > 0 ? `${formatPersianNumber(totalPriceNum)} تومان` : "توافقی"}
                  </span>
                </div>
                {pricePerMeterNum > 0 && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <span className="text-xs text-slate-400">قیمت هر متر:</span>
                    <span className="font-bold text-slate-100 text-sm">
                      {formatPersianNumber(pricePerMeterNum)} تومان
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Direct Navigation Links respecting real locationVisibility */}
          <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80">
            <NavigationAppLinks
              lat={listing.coordinates.lat}
              lng={listing.coordinates.lng}
              locationVisibility={listing.locationVisibility || "exact"}
              district={listing.district || undefined}
              compact
            />
          </div>

          {/* Real Specs Grid */}
          {specItems.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {specItems.map((item) => (
                <div
                  key={item.label}
                  className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 text-center space-y-1"
                >
                  <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                    {item.icon}
                    <span>{item.label}</span>
                  </div>
                  <div className="text-xs font-bold text-white">{item.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Real Amenities (only true booleans) */}
          {amenityItems.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-300">امکانات ثبت‌شده</h3>
              <div className="flex flex-wrap gap-1.5">
                {amenityItems.map((amenity) => (
                  <span
                    key={amenity.label}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-[11px] font-medium"
                  >
                    {amenity.icon}
                    <span>{amenity.label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Real Technical Details (only non-empty fields) */}
          {detailRows.length > 0 && (
            <div className="rounded-2xl bg-slate-900/60 border border-slate-800/80 divide-y divide-slate-800/70">
              {detailRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-400 inline-flex items-center gap-1.5 shrink-0">
                    {row.icon}
                    <span>{row.label}:</span>
                  </span>
                  <span className="font-bold text-slate-200 text-left">{row.value}</span>
                </div>
              ))}
            </div>
          )}

          {/* Real Description */}
          {listing.description?.trim() && (
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-1.5">
              <h3 className="text-xs font-bold text-slate-300">توضیحات آگهی</h3>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                {listing.description.trim()}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ==================== CLEAN FULL-WIDTH FOOTER ==================== */}
      <div className="p-4 border-t border-slate-800 bg-slate-900/90 shrink-0">
        <Link
          href={`/property/${listing.id}`}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-amber-500/20 transition-all"
        >
          <span>مشاهده صفحه کامل آگهی</span>
          <ExternalLink className="w-4 h-4" />
        </Link>
      </div>
    </aside>
  );
}

export default function BuildingInspectorDrawer({
  listing,
  onClose
}: BuildingInspectorDrawerProps) {
  if (!listing) return null;
  return <ListingDrawerContent key={String(listing.id)} listing={listing} onClose={onClose} />;
}
