"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  Check,
  Coins,
  Handshake,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";
import {
  ALL_FILTER_DEED_OPTIONS,
  ALL_FILTER_PROPERTY_TYPES,
  AMENITY_ITEMS,
  BARTER_TARGET_OPTIONS,
  CONTACT_PREFERENCE_OPTIONS,
  COOLING_OPTIONS,
  FLOORING_OPTIONS,
  HEATING_OPTIONS,
  INHERITANCE_STATUS_OPTIONS,
  LAND_SHAPE_OPTIONS,
  LAND_SLOPE_OPTIONS,
  LOCATION_VISIBILITY_OPTIONS,
  MAP_PIN_LEGEND,
  OCCUPANCY_STATUS_OPTIONS,
  ORIENTATION_OPTIONS,
  PERMIT_STATUS_OPTIONS,
  PLOT_POSITION_OPTIONS,
  POSTED_WITHIN_OPTIONS,
  PUBLISHER_TYPE_OPTIONS,
  UNIVERSAL_SORT_OPTIONS,
  UTILITY_OPTIONS,
  ZONING_OPTIONS,
  countActiveFiltersByTab,
  countActiveUniversalFilters,
  formatPriceCommas,
  getEffectiveDealTypes,
  getEffectivePropertyTypes,
  normalizePersianFilterText,
  numberToPersianWords,
  toEnglishDigits,
  toPersianDigits,
  type AmenityKey,
  type ContactPreferenceFilter,
  type FilterTabId,
  type FilterableDealType,
  type LocationVisibilityFilter,
  type PostedWithinOption,
  type PublisherTypeOption,
  type UniversalPropertyFilter,
  type UniversalSortBy,
} from "@yekhoone/shared";

interface PropertyFilterStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  value: UniversalPropertyFilter;
  onChange: (next: UniversalPropertyFilter) => void;
  onReset: () => void;
  matchCount: number;
  mode: "home" | "map";
  activeCity: string;
}

const TABS: ReadonlyArray<{
  id: FilterTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "core", label: "اصلی و زمان", icon: CalendarClock },
  { id: "financial", label: "مالی و قیمت", icon: Coins },
  { id: "physical", label: "ابعاد، طبقه و سن", icon: Ruler },
  { id: "technical", label: "امکانات و فنی", icon: Wrench },
  { id: "special", label: "مشارکت و تهاتر", icon: Handshake },
];

const PRICE_PRESETS = [
  { label: "تا ۵ میلیارد", min: undefined, max: 5_000_000_000 },
  { label: "۵ تا ۱۰ میلیارد", min: 5_000_000_000, max: 10_000_000_000 },
  { label: "۱۰ تا ۲۰ میلیارد", min: 10_000_000_000, max: 20_000_000_000 },
  { label: "بالای ۲۰ میلیارد", min: 20_000_000_000, max: undefined },
];

const METER_PRESETS = [
  { label: "تا ۷۰ متر", min: undefined, max: 70 },
  { label: "۷۰ تا ۱۲۰ متر", min: 70, max: 120 },
  { label: "۱۲۰ تا ۲۰۰ متر", min: 120, max: 200 },
  { label: "بالای ۲۰۰ متر", min: 200, max: undefined },
];

const AGE_PRESETS = [
  { label: "کلیدنخورده (۰)", min: 0, max: 0 },
  { label: "تا ۲ سال", min: 0, max: 2 },
  { label: "تا ۵ سال", min: 0, max: 5 },
  { label: "تا ۱۰ سال", min: 0, max: 10 },
  { label: "تا ۲۰ سال", min: 0, max: 20 },
  { label: "بالای ۲۰ سال", min: 20, max: undefined },
];

function toggleArrayItem<T extends string>(arr: T[] | undefined, item: T): T[] | undefined {
  const list = arr || [];
  const next = list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  return next.length > 0 ? next : undefined;
}

function parseOptionalNumber(raw: string): number | undefined {
  const cleaned = toEnglishDigits(raw).replace(/[,_\s]/g, "").trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

interface TomanFieldProps {
  label: string;
  value?: number;
  placeholder: string;
  onChange: (next: number | undefined) => void;
}

function TomanInput({ label, value, placeholder, onChange }: TomanFieldProps) {
  const display = typeof value === "number" ? formatPriceCommas(value) : "";
  const words = typeof value === "number" && value > 0 ? numberToPersianWords(value) : "";
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-bold text-slate-300">{label}</label>
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          dir="ltr"
          value={display}
          placeholder={placeholder}
          onChange={(e) => onChange(parseOptionalNumber(e.target.value))}
          className="w-full rounded-xl bg-slate-950/80 border border-slate-700/80 focus:border-amber-400 px-3 pl-14 py-2 text-xs font-bold text-white placeholder-slate-500 text-right outline-none transition-colors"
        />
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none">
          تومان
        </span>
      </div>
      {words ? (
        <p className="text-[10px] text-amber-300/90 font-medium truncate">{words} تومان</p>
      ) : null}
    </div>
  );
}

interface NumFieldProps {
  label: string;
  value?: number;
  placeholder: string;
  unit?: string;
  onChange: (next: number | undefined) => void;
}

function NumberInput({ label, value, placeholder, unit, onChange }: NumFieldProps) {
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-bold text-slate-300">{label}</label>
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          dir="ltr"
          value={typeof value === "number" ? String(value) : ""}
          placeholder={placeholder}
          onChange={(e) => onChange(parseOptionalNumber(e.target.value))}
          className={`w-full rounded-xl bg-slate-950/80 border border-slate-700/80 focus:border-amber-400 px-3 py-2 text-xs font-bold text-white placeholder-slate-500 text-right outline-none transition-colors ${
            unit ? "pl-12" : ""
          }`}
        />
        {unit ? (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 pointer-events-none">
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function TogglePill({
  label,
  active,
  onClick,
  accent = "amber",
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  accent?: "amber" | "emerald" | "purple" | "pink" | "sky";
}) {
  const activeCls =
    accent === "emerald"
      ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
      : accent === "purple"
      ? "bg-purple-500/20 border-purple-400 text-purple-200"
      : accent === "pink"
      ? "bg-pink-500/20 border-pink-400 text-pink-200"
      : accent === "sky"
      ? "bg-sky-500/20 border-sky-400 text-sky-200"
      : "bg-amber-500/20 border-amber-400 text-amber-200";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
        active
          ? `${activeCls} shadow-sm`
          : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white"
      }`}
    >
      {active ? <Check className="w-3.5 h-3.5 shrink-0" /> : null}
      <span>{label}</span>
    </button>
  );
}

export default function PropertyFilterStudioModal({
  isOpen,
  onClose,
  value,
  onChange,
  onReset,
  matchCount,
  mode,
  activeCity,
}: PropertyFilterStudioModalProps) {
  const [activeTab, setActiveTab] = useState<FilterTabId>("core");
  const [filterSearch, setFilterSearch] = useState<string>("");

  const tabCounts = useMemo(() => countActiveFiltersByTab(value), [value]);
  const totalActive = useMemo(() => countActiveUniversalFilters(value), [value]);
  const effectiveDeals = getEffectiveDealTypes(value);
  const effectivePropertyTypes = getEffectivePropertyTypes(value);

  const normalizedQuery = normalizePersianFilterText(filterSearch);
  const isSearching = normalizedQuery.length > 0;

  const matchesSearch = (keywords: string): boolean => {
    if (!isSearching) return true;
    return normalizePersianFilterText(keywords).includes(normalizedQuery);
  };

  if (!isOpen) return null;

  const update = (patch: Partial<UniversalPropertyFilter>) => {
    onChange({ ...value, ...patch });
  };

  const toggleDeal = (deal: FilterableDealType) => {
    const current = getEffectiveDealTypes(value);
    const next = current.includes(deal)
      ? current.filter((d) => d !== deal)
      : [...current, deal];
    onChange({
      ...value,
      dealType: "all",
      dealTypes: next.length > 0 ? next : undefined,
    });
  };

  const togglePropType = (pt: string) => {
    const current = getEffectivePropertyTypes(value);
    const next = current.includes(pt)
      ? current.filter((x) => x !== pt)
      : [...current, pt];
    onChange({
      ...value,
      propertyType: "همه",
      propertyTypes: next.length > 0 ? next : undefined,
    });
  };

  const showSection = (tab: FilterTabId, keywords: string): boolean => {
    if (isSearching) return matchesSearch(keywords);
    return activeTab === tab;
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-slate-950 border border-slate-700/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-slate-800 space-y-3 shrink-0 bg-slate-950/95">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-black text-white truncate">
                    استودیو فیلتر جامع {activeCity}
                  </h2>
                  {totalActive > 0 ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black shrink-0">
                      {toPersianDigits(totalActive)} فعال
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {mode === "map"
                    ? "فیلتر لحظه‌ای نقاط مکان‌دقیق روی نقشه"
                    : "تمام مشخصات مالی، زمانی، فنی، امکانات، تهاتر و مشارکت"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
              aria-label="بستن فیلترها"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Search inside filters */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder="جستجوی سریع بین فیلترها... (مثلاً: سن بنا، پارکینگ، بافت فرسوده، سند تک‌برگ، بلاعوض)"
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700/80 focus:border-amber-400 pr-9 pl-8 py-2 text-xs text-white placeholder-slate-400 outline-none"
            />
            {filterSearch ? (
              <button
                type="button"
                onClick={() => setFilterSearch("")}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>

          {/* Tabs */}
          {!isSearching ? (
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                const count = tabCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                      active
                        ? "bg-amber-500/15 border-amber-400/70 text-amber-200"
                        : "bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {count > 0 ? (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black">
                        {toPersianDigits(count)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-amber-300 font-semibold">
              نتایج جستجو برای «{filterSearch}» در تمام بخش‌های فیلتر
            </p>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
          {/* ==================== TAB 1: CORE & TIME ==================== */}
          {showSection("core", "نوع معامله فروش رهن اجاره مشارکت تهاتر معاوضه درخواست متقاضی رنگ") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                نوع معامله (مطابق رنگ نقاط نقشه — چندانتخابی)
              </h3>
              <div className="flex flex-wrap gap-2">
                {MAP_PIN_LEGEND.map((item) => {
                  const active = effectiveDeals.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleDeal(item.key)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-slate-800 border-white text-white shadow-lg"
                          : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600"
                      }`}
                      style={
                        active
                          ? { boxShadow: `0 0 14px ${item.glowColor}`, borderColor: item.color }
                          : undefined
                      }
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                      {active ? <Check className="w-3.5 h-3.5" /> : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {showSection("core", "نوع ملک کاربری آپارتمان ویلایی زمین کلنگی باغ مستغلات اداری تجاری مغازه") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">نوع ملک (چندانتخابی)</h3>
              <div className="flex flex-wrap gap-1.5">
                {ALL_FILTER_PROPERTY_TYPES.map((pt) => (
                  <TogglePill
                    key={pt}
                    label={pt}
                    active={effectivePropertyTypes.includes(pt)}
                    onClick={() => togglePropType(pt)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("core", "زمان ثبت آگهی تاریخ امروز 24 ساعت هفته ماه جدید") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">زمان ثبت آگهی</h3>
              <div className="flex flex-wrap gap-1.5">
                {POSTED_WITHIN_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt.value}
                    label={opt.label}
                    active={(value.postedWithin || "all") === opt.value}
                    onClick={() =>
                      update({
                        postedWithin: opt.value === "all" ? undefined : (opt.value as PostedWithinOption),
                      })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("core", "اعتماد رسانه عکس ویدیو تور 360 کارشناسی تایید") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">اعتماد و محتوای بصری</h3>
              <div className="flex flex-wrap gap-2">
                <TogglePill
                  label="فقط آگهی‌های کارشناسی / تأییدشده"
                  active={Boolean(value.onlyVerified)}
                  onClick={() => update({ onlyVerified: value.onlyVerified ? undefined : true })}
                  accent="emerald"
                />
                <TogglePill
                  label="فقط دارای تور ۳۶۰°"
                  active={Boolean(value.onlyVirtualTour)}
                  onClick={() => update({ onlyVirtualTour: value.onlyVirtualTour ? undefined : true })}
                  accent="sky"
                />
                <TogglePill
                  label="فقط دارای ویدیو"
                  active={Boolean(value.onlyWithVideo)}
                  onClick={() => update({ onlyWithVideo: value.onlyWithVideo ? undefined : true })}
                  accent="purple"
                />
                <TogglePill
                  label="فقط عکس‌دار"
                  active={Boolean(value.onlyWithPhotos)}
                  onClick={() => update({ onlyWithPhotos: value.onlyWithPhotos ? undefined : true })}
                />
              </div>
            </section>
          ) : null}

          {showSection("core", "آگهی دهنده مالک مشاور دپارتمان آژانس املاک سازنده انبوه ساز") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">نوع آگهی‌دهنده</h3>
              <div className="flex flex-wrap gap-1.5">
                {PUBLISHER_TYPE_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt.value}
                    label={opt.label}
                    active={(value.publisherType || "all") === opt.value}
                    onClick={() =>
                      update({
                        publisherType: opt.value === "all" ? undefined : (opt.value as PublisherTypeOption),
                      })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("core", "نحوه تماس تلفن چت آنلاین") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">روش تماس مجاز</h3>
              <div className="flex flex-wrap gap-1.5">
                {CONTACT_PREFERENCE_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt.value}
                    label={opt.label}
                    active={(value.contactPreference || "all") === opt.value}
                    onClick={() =>
                      update({
                        contactPreference:
                          opt.value === "all" ? undefined : (opt.value as ContactPreferenceFilter),
                      })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {mode === "home" && showSection("core", "موقعیت مکان دقیق تقریبی نقشه") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">وضعیت نمایش موقعیت روی نقشه</h3>
              <div className="flex flex-wrap gap-1.5">
                {LOCATION_VISIBILITY_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt.value}
                    label={opt.label}
                    active={(value.locationVisibility || "all") === opt.value}
                    onClick={() =>
                      update({
                        locationVisibility:
                          opt.value === "all" ? undefined : (opt.value as LocationVisibilityFilter),
                      })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("core", "مرتب سازی ارزان گران متری بازدید نوساز جدید") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">مرتب‌سازی نتایج</h3>
              <div className="flex flex-wrap gap-1.5">
                {UNIVERSAL_SORT_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt.value}
                    label={opt.label}
                    active={(value.sortBy || "algorithmic") === opt.value}
                    onClick={() => update({ sortBy: opt.value as UniversalSortBy })}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* ==================== TAB 2: FINANCIAL ==================== */}
          {showSection("financial", "قیمت کل بودجه خرید فروش میلیارد تومان") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <h3 className="text-xs font-black text-emerald-300">بازه قیمت کل (فروش / خرید / رهن)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TomanInput
                  label="حداقل قیمت"
                  value={value.minPrice}
                  placeholder="مثلاً ۵,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minPrice: v })}
                />
                <TomanInput
                  label="حداکثر قیمت"
                  value={value.maxPrice}
                  placeholder="مثلاً ۲۰,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxPrice: v })}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRICE_PRESETS.map((p) => {
                  const active = value.minPrice === p.min && value.maxPrice === p.max;
                  return (
                    <TogglePill
                      key={p.label}
                      label={p.label}
                      active={active}
                      accent="emerald"
                      onClick={() =>
                        update(
                          active
                            ? { minPrice: undefined, maxPrice: undefined }
                            : { minPrice: p.min, maxPrice: p.max }
                        )
                      }
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {showSection("financial", "قیمت هر متر متری متر مربع") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <h3 className="text-xs font-black text-amber-300">قیمت هر متر مربع</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TomanInput
                  label="حداقل قیمت متری"
                  value={value.minPricePerMeter}
                  placeholder="مثلاً ۸۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minPricePerMeter: v })}
                />
                <TomanInput
                  label="حداکثر قیمت متری"
                  value={value.maxPricePerMeter}
                  placeholder="مثلاً ۲۵۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxPricePerMeter: v })}
                />
              </div>
            </section>
          ) : null}

          {showSection("financial", "رهن ودیعه اجاره ماهانه کامل") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs font-black text-yellow-300">ودیعه (رهن) و اجاره ماهانه</h3>
                <TogglePill
                  label="فقط رهن کامل (بدون اجاره)"
                  active={Boolean(value.onlyFullMortgage)}
                  onClick={() =>
                    update({
                      onlyFullMortgage: value.onlyFullMortgage ? undefined : true,
                    })
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TomanInput
                  label="حداقل ودیعه / رهن"
                  value={value.minDeposit}
                  placeholder="مثلاً ۵۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minDeposit: v })}
                />
                <TomanInput
                  label="حداکثر ودیعه / رهن"
                  value={value.maxDeposit}
                  placeholder="مثلاً ۳,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxDeposit: v })}
                />
                <TomanInput
                  label="حداقل اجاره ماهانه"
                  value={value.minRent}
                  placeholder="مثلاً ۱۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minRent: v })}
                />
                <TomanInput
                  label="حداکثر اجاره ماهانه"
                  value={value.maxRent}
                  placeholder="مثلاً ۵۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxRent: v })}
                />
              </div>
            </section>
          ) : null}

          {/* ==================== TAB 3: PHYSICAL, FLOOR & AGE ==================== */}
          {showSection("physical", "متراژ مساحت زیربنا زمین") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <h3 className="text-xs font-black text-slate-200">متراژ (متر مربع)</h3>
              <div className="grid grid-cols-2 gap-3">
                <NumberInput
                  label="از متراژ"
                  value={value.minMeters}
                  placeholder="مثلاً ۶۰"
                  unit="متر"
                  onChange={(v) => update({ minMeters: v })}
                />
                <NumberInput
                  label="تا متراژ"
                  value={value.maxMeters}
                  placeholder="مثلاً ۲۰۰"
                  unit="متر"
                  onChange={(v) => update({ maxMeters: v })}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {METER_PRESETS.map((p) => {
                  const active = value.minMeters === p.min && value.maxMeters === p.max;
                  return (
                    <TogglePill
                      key={p.label}
                      label={p.label}
                      active={active}
                      onClick={() =>
                        update(
                          active
                            ? { minMeters: undefined, maxMeters: undefined }
                            : { minMeters: p.min, maxMeters: p.max }
                        )
                      }
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {showSection("physical", "تعداد خواب اتاق خواب مستر استودیو") ? (
            <section className="space-y-2.5 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <h3 className="text-xs font-black text-slate-200">تعداد اتاق خواب</h3>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {[
                  { label: "بدون خواب / استودیو", min: 0, max: 0 },
                  { label: "۱ خواب+", min: 1, max: undefined },
                  { label: "۲ خواب+", min: 2, max: undefined },
                  { label: "۳ خواب+", min: 3, max: undefined },
                  { label: "۴ خواب+", min: 4, max: undefined },
                ].map((opt) => {
                  const active = value.minBedrooms === opt.min && value.maxBedrooms === opt.max;
                  return (
                    <TogglePill
                      key={opt.label}
                      label={opt.label}
                      active={active}
                      onClick={() =>
                        update(
                          active
                            ? { minBedrooms: undefined, maxBedrooms: undefined }
                            : { minBedrooms: opt.min, maxBedrooms: opt.max }
                        )
                      }
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberInput
                  label="حداقل خواب"
                  value={value.minBedrooms}
                  placeholder="۰"
                  onChange={(v) => update({ minBedrooms: v })}
                />
                <NumberInput
                  label="حداکثر خواب"
                  value={value.maxBedrooms}
                  placeholder="۵"
                  onChange={(v) => update({ maxBedrooms: v })}
                />
              </div>
            </section>
          ) : null}

          {showSection("physical", "سن بنا سال ساخت نوساز کلیدنخورده قدیمی") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <h3 className="text-xs font-black text-slate-200">سن بنا (سال)</h3>
              <div className="flex flex-wrap gap-1.5">
                {AGE_PRESETS.map((p) => {
                  const active = value.minAge === p.min && value.maxAge === p.max;
                  return (
                    <TogglePill
                      key={p.label}
                      label={p.label}
                      active={active}
                      onClick={() =>
                        update(
                          active
                            ? { minAge: undefined, maxAge: undefined }
                            : { minAge: p.min, maxAge: p.max }
                        )
                      }
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberInput
                  label="حداقل سن بنا"
                  value={value.minAge}
                  placeholder="۰"
                  unit="سال"
                  onChange={(v) => update({ minAge: v })}
                />
                <NumberInput
                  label="حداکثر سن بنا"
                  value={value.maxAge}
                  placeholder="مثلاً ۱۰"
                  unit="سال"
                  onChange={(v) => update({ maxAge: v })}
                />
              </div>
            </section>
          ) : null}

          {showSection("physical", "طبقه کل طبقات تک واحدی واحد در طبقه بر ملک عرض گذر") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-slate-900/50 border border-slate-800">
              <h3 className="text-xs font-black text-slate-200">طبقه، تعداد واحد، بر و گذر</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <NumberInput
                  label="از طبقه"
                  value={value.minFloor}
                  placeholder="۰"
                  onChange={(v) => update({ minFloor: v })}
                />
                <NumberInput
                  label="تا طبقه"
                  value={value.maxFloor}
                  placeholder="۱۰"
                  onChange={(v) => update({ maxFloor: v })}
                />
                <NumberInput
                  label="حداقل کل طبقات"
                  value={value.minTotalFloors}
                  placeholder="۳"
                  onChange={(v) => update({ minTotalFloors: v })}
                />
                <NumberInput
                  label="حداکثر کل طبقات"
                  value={value.maxTotalFloors}
                  placeholder="۱۲"
                  onChange={(v) => update({ maxTotalFloors: v })}
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-300">حداکثر واحد در هر طبقه</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "تک‌واحدی (۱)", val: 1 },
                    { label: "تا ۲ واحد", val: 2 },
                    { label: "تا ۳ واحد", val: 3 },
                    { label: "تا ۴ واحد", val: 4 },
                  ].map((opt) => (
                    <TogglePill
                      key={opt.val}
                      label={opt.label}
                      active={value.maxUnitsPerFloor === opt.val}
                      onClick={() =>
                        update({
                          maxUnitsPerFloor: value.maxUnitsPerFloor === opt.val ? undefined : opt.val,
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <NumberInput
                  label="حداقل بر ملک"
                  value={value.minFrontageMeters}
                  placeholder="۸"
                  unit="متر"
                  onChange={(v) => update({ minFrontageMeters: v })}
                />
                <NumberInput
                  label="حداکثر بر ملک"
                  value={value.maxFrontageMeters}
                  placeholder="۳۰"
                  unit="متر"
                  onChange={(v) => update({ maxFrontageMeters: v })}
                />
                <NumberInput
                  label="حداقل عرض گذر"
                  value={value.minStreetWidth}
                  placeholder="۱۰"
                  unit="متر"
                  onChange={(v) => update({ minStreetWidth: v })}
                />
                <NumberInput
                  label="حداکثر عرض گذر"
                  value={value.maxStreetWidth}
                  placeholder="۳۵"
                  unit="متر"
                  onChange={(v) => update({ maxStreetWidth: v })}
                />
              </div>
            </section>
          ) : null}

          {/* ==================== TAB 4: TECHNICAL & AMENITIES ==================== */}
          {showSection("technical", "امکانات پارکینگ آسانسور انباری بالکن تراس روف گاردن استخر سونا جکوزی فیبر نوری آنتن مرکزی پمپ آب") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">امکانات ساختمان و واحد (همه موارد انتخابی)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {AMENITY_ITEMS.map((item) => {
                  const active = Boolean(value.amenities?.includes(item.key));
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        update({
                          amenities: toggleArrayItem<AmenityKey>(value.amenities, item.key),
                        })
                      }
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                          : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      <span>{item.label}</span>
                      {active ? <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {showSection("technical", "وضعیت سند تک برگ منگوله قولنامه اوقافی ورثه ای مشاعی بنیاد") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">وضعیت سند</h3>
              <div className="flex flex-wrap gap-1.5">
                {ALL_FILTER_DEED_OPTIONS.map((deed) => (
                  <TogglePill
                    key={deed}
                    label={deed}
                    active={Boolean(value.deedStatuses?.includes(deed))}
                    onClick={() =>
                      update({ deedStatuses: toggleArrayItem(value.deedStatuses, deed) })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("technical", "جهت جغرافیایی شمالی جنوبی شرقی غربی دو نبش") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">جهت جغرافیایی ملک</h3>
              <div className="flex flex-wrap gap-1.5">
                {ORIENTATION_OPTIONS.map((ori) => (
                  <TogglePill
                    key={ori}
                    label={ori}
                    active={Boolean(value.orientations?.includes(ori))}
                    onClick={() =>
                      update({ orientations: toggleArrayItem(value.orientations, ori) })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("technical", "سرمایش کولر گازی آبی اسپلیت داکت چیلر") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">سیستم سرمایش</h3>
              <div className="flex flex-wrap gap-1.5">
                {COOLING_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt}
                    label={opt}
                    active={Boolean(value.coolingSystems?.includes(opt))}
                    onClick={() =>
                      update({ coolingSystems: toggleArrayItem(value.coolingSystems, opt) })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("technical", "گرمایش پکیج رادیاتور شوفاژ گرمایش از کف موتورخانه") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">سیستم گرمایش</h3>
              <div className="flex flex-wrap gap-1.5">
                {HEATING_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt}
                    label={opt}
                    active={Boolean(value.heatingSystems?.includes(opt))}
                    onClick={() =>
                      update({ heatingSystems: toggleArrayItem(value.heatingSystems, opt) })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("technical", "کفپوش سنگ سرامیک پارکت لمینت موزاییک") ? (
            <section className="space-y-2.5">
              <h3 className="text-xs font-black text-slate-200">نوع کف‌پوش</h3>
              <div className="flex flex-wrap gap-1.5">
                {FLOORING_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt}
                    label={opt}
                    active={Boolean(value.floorings?.includes(opt))}
                    onClick={() =>
                      update({ floorings: toggleArrayItem(value.floorings, opt) })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {/* ==================== TAB 5: BARTER & PARTNERSHIP ==================== */}
          {showSection("special", "تهاتر معاوضه خودرو زمین آپارتمان ویلایی سر به سر مستقیم") ? (
            <section className="space-y-3 p-4 rounded-2xl bg-pink-950/20 border border-pink-500/30">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-xs font-black text-pink-300">فیلترهای تخصصی معاوضه و تهاتر</h3>
                <TogglePill
                  label="فقط تهاتر مستقیم (بدون سرانه)"
                  active={Boolean(value.onlyDirectSwap)}
                  accent="pink"
                  onClick={() =>
                    update({ onlyDirectSwap: value.onlyDirectSwap ? undefined : true })
                  }
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BARTER_TARGET_OPTIONS.map((opt) => (
                  <TogglePill
                    key={opt.value}
                    label={opt.label}
                    accent="pink"
                    active={Boolean(value.barterTargetAssets?.includes(opt.value))}
                    onClick={() =>
                      update({
                        barterTargetAssets: toggleArrayItem(value.barterTargetAssets, opt.value),
                      })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {showSection("special", "مشارکت در ساخت کلنگی قدرالسهم سهم مالک بلاعوض بافت فرسوده دستور نقشه پهنه تراکم تجمیع utm خاک") ? (
            <section className="space-y-4 p-4 rounded-2xl bg-purple-950/20 border border-purple-500/30">
              <h3 className="text-xs font-black text-purple-300">فیلترهای تخصصی مشارکت در ساخت</h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <NumberInput
                  label="حداقل سهم مالک"
                  value={value.minOwnerSharePercent}
                  placeholder="۵۰"
                  unit="٪"
                  onChange={(v) => update({ minOwnerSharePercent: v })}
                />
                <NumberInput
                  label="حداکثر سهم مالک"
                  value={value.maxOwnerSharePercent}
                  placeholder="۶۵"
                  unit="٪"
                  onChange={(v) => update({ maxOwnerSharePercent: v })}
                />
                <NumberInput
                  label="حداقل طبقات مجاز"
                  value={value.minPermittedFloors}
                  placeholder="۵"
                  onChange={(v) => update({ minPermittedFloors: v })}
                />
                <NumberInput
                  label="حداکثر مدت ساخت"
                  value={value.maxProjectDurationMonths}
                  placeholder="۲۴"
                  unit="ماه"
                  onChange={(v) => update({ maxProjectDurationMonths: v })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TomanInput
                  label="حداقل بلاعوض"
                  value={value.minBelaAvaz}
                  placeholder="مثلاً ۱,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ minBelaAvaz: v })}
                />
                <TomanInput
                  label="حداکثر بلاعوض"
                  value={value.maxBelaAvaz}
                  placeholder="مثلاً ۱۰,۰۰۰,۰۰۰,۰۰۰"
                  onChange={(v) => update({ maxBelaAvaz: v })}
                />
                <NumberInput
                  label="حداقل مساحت خالص پس از اصلاحی"
                  value={value.minNetAreaMeters}
                  placeholder="۲۰۰"
                  unit="متر"
                  onChange={(v) => update({ minNetAreaMeters: v })}
                />
                <NumberInput
                  label="حداکثر مساحت خالص پس از اصلاحی"
                  value={value.maxNetAreaMeters}
                  placeholder="۱۰۰۰"
                  unit="متر"
                  onChange={(v) => update({ maxNetAreaMeters: v })}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <TogglePill
                  label="بافت فرسوده"
                  accent="purple"
                  active={Boolean(value.onlyWornTexture)}
                  onClick={() => update({ onlyWornTexture: value.onlyWornTexture ? undefined : true })}
                />
                <TogglePill
                  label="قابلیت تجمیع"
                  accent="purple"
                  active={Boolean(value.onlyCanAggregate)}
                  onClick={() => update({ onlyCanAggregate: value.onlyCanAggregate ? undefined : true })}
                />
                <TogglePill
                  label="دارای نقشه UTM"
                  accent="purple"
                  active={Boolean(value.onlyHasUtmMap)}
                  onClick={() => update({ onlyHasUtmMap: value.onlyHasUtmMap ? undefined : true })}
                />
                <TogglePill
                  label="دارای آزمایش خاک"
                  accent="purple"
                  active={Boolean(value.onlyHasSoilTest)}
                  onClick={() => update({ onlyHasSoilTest: value.onlyHasSoilTest ? undefined : true })}
                />
                <TogglePill
                  label="دارای مدارک فنی پیوست"
                  accent="purple"
                  active={Boolean(value.onlyHasPartnershipDocs)}
                  onClick={() =>
                    update({
                      onlyHasPartnershipDocs: value.onlyHasPartnershipDocs ? undefined : true,
                    })
                  }
                />
                <TogglePill
                  label="سند آزاد بدون معارض"
                  accent="purple"
                  active={Boolean(value.onlyFreeDeed)}
                  onClick={() => update({ onlyFreeDeed: value.onlyFreeDeed ? undefined : true })}
                />
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">وضعیت دستور نقشه / پروانه</span>
                <div className="flex flex-wrap gap-1.5">
                  {PERMIT_STATUS_OPTIONS.map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.permitStatuses?.includes(opt.value))}
                      onClick={() =>
                        update({ permitStatuses: toggleArrayItem(value.permitStatuses, opt.value) })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">کد پهنه طرح تفصیلی</span>
                <div className="flex flex-wrap gap-1.5">
                  {ZONING_OPTIONS.filter((o) => o.value).map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.value}
                      accent="purple"
                      active={Boolean(value.zoningCodes?.includes(opt.value))}
                      onClick={() =>
                        update({ zoningCodes: toggleArrayItem(value.zoningCodes, opt.value) })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">موقعیت قطعه</span>
                <div className="flex flex-wrap gap-1.5">
                  {PLOT_POSITION_OPTIONS.filter((o) => o.value).map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.plotPositions?.includes(opt.value))}
                      onClick={() =>
                        update({ plotPositions: toggleArrayItem(value.plotPositions, opt.value) })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">شکل هندسی زمین</span>
                <div className="flex flex-wrap gap-1.5">
                  {LAND_SHAPE_OPTIONS.filter((o) => o.value).map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.landShapes?.includes(opt.value))}
                      onClick={() =>
                        update({ landShapes: toggleArrayItem(value.landShapes, opt.value) })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">شیب زمین</span>
                <div className="flex flex-wrap gap-1.5">
                  {LAND_SLOPE_OPTIONS.filter((o) => o.value).map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.landSlopes?.includes(opt.value))}
                      onClick={() =>
                        update({ landSlopes: toggleArrayItem(value.landSlopes, opt.value) })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">وضعیت سکونت فعلی</span>
                <div className="flex flex-wrap gap-1.5">
                  {OCCUPANCY_STATUS_OPTIONS.filter((o) => o.value).map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.occupancyStatuses?.includes(opt.value))}
                      onClick={() =>
                        update({
                          occupancyStatuses: toggleArrayItem(value.occupancyStatuses, opt.value),
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">وضعیت وراثت</span>
                <div className="flex flex-wrap gap-1.5">
                  {INHERITANCE_STATUS_OPTIONS.map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.inheritanceStatuses?.includes(opt.value))}
                      onClick={() =>
                        update({
                          inheritanceStatuses: toggleArrayItem(
                            value.inheritanceStatuses,
                            opt.value
                          ),
                        })
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-300">انشعابات موردنیاز</span>
                <div className="flex flex-wrap gap-1.5">
                  {UTILITY_OPTIONS.map((opt) => (
                    <TogglePill
                      key={opt.value}
                      label={opt.label}
                      accent="purple"
                      active={Boolean(value.requiredUtilities?.includes(opt.value))}
                      onClick={() =>
                        update({
                          requiredUtilities: toggleArrayItem(value.requiredUtilities, opt.value),
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            </section>
          ) : null}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/95 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 hover:border-rose-500/60 bg-slate-900 hover:bg-rose-950/40 text-xs font-bold text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>پاک‌سازی همه</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-initial sm:min-w-[220px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-black shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
          >
            نمایش {toPersianDigits(matchCount)} فایل منطبق
          </button>
        </div>
      </div>
    </div>
  );
}
