import {
  AMENITY_ITEMS,
  DEED_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  type AmenityKey,
} from "./propertyOptions";
import {
  PARTNERSHIP_DEED_OPTIONS,
  PARTNERSHIP_PROPERTY_TYPES,
  parseSafePartnershipDocs,
  parseSafeStringArray,
} from "./partnershipSpecs";
import {
  getEffectivePricePerMeter,
  toEnglishDigits,
  toPersianDigits,
} from "./formatters";
import { formatPriceCommas } from "./persianNumberWords";
import type { DealType } from "./types";

export type PostedWithinOption = "all" | "24h" | "3d" | "7d" | "14d" | "30d";

export type PublisherTypeOption = "all" | "owner" | "agent" | "agency" | "developer";

export type LocationVisibilityFilter = "all" | "exact" | "approximate";

export type ContactPreferenceFilter = "all" | "both" | "phone_only" | "chat_only";

export type UniversalSortBy =
  | "algorithmic"
  | "newest"
  | "price_asc"
  | "price_desc"
  | "ppm_asc"
  | "ppm_desc"
  | "meters_desc"
  | "meters_asc"
  | "age_asc"
  | "views_desc";

export type FilterableDealType = Exclude<DealType, "all">;

export interface UniversalPropertyFilter {
  // Core & Location
  dealType?: DealType;
  dealTypes?: FilterableDealType[];
  propertyType?: string;
  propertyTypes?: string[];
  postKind?: "all" | "property_listing" | "buyer_request";
  search?: string;
  districts?: string[];
  municipalDistrict?: number | null;

  // Financial (Tomans)
  minPrice?: number;
  maxPrice?: number;
  minPricePerMeter?: number;
  maxPricePerMeter?: number;
  minDeposit?: number;
  maxDeposit?: number;
  minRent?: number;
  maxRent?: number;
  onlyFullMortgage?: boolean;

  // Time, Trust & Media
  postedWithin?: PostedWithinOption;
  onlyVerified?: boolean;
  onlyVirtualTour?: boolean;
  onlyWithVideo?: boolean;
  onlyWithPhotos?: boolean;
  publisherType?: PublisherTypeOption;
  locationVisibility?: LocationVisibilityFilter;
  contactPreference?: ContactPreferenceFilter;

  // Physical Dimensions & Age
  minMeters?: number;
  maxMeters?: number;
  minBedrooms?: number;
  maxBedrooms?: number;
  minAge?: number;
  maxAge?: number;
  minFloor?: number;
  maxFloor?: number;
  minTotalFloors?: number;
  maxTotalFloors?: number;
  maxUnitsPerFloor?: number;
  minFrontageMeters?: number;
  maxFrontageMeters?: number;
  minStreetWidth?: number;
  maxStreetWidth?: number;

  // Technical & Legal
  deedStatuses?: string[];
  orientations?: string[];
  coolingSystems?: string[];
  heatingSystems?: string[];
  floorings?: string[];
  amenities?: AmenityKey[];

  // Barter (تهاتر و معاوضه)
  barterTargetAssets?: string[];
  onlyDirectSwap?: boolean;

  // Partnership / JV (مشارکت در ساخت) — excludes removed legacy fields
  minOwnerSharePercent?: number;
  maxOwnerSharePercent?: number;
  minBelaAvaz?: number;
  maxBelaAvaz?: number;
  minNetAreaMeters?: number;
  maxNetAreaMeters?: number;
  minPermittedFloors?: number;
  maxProjectDurationMonths?: number;
  zoningCodes?: string[];
  permitStatuses?: string[];
  plotPositions?: string[];
  landShapes?: string[];
  landSlopes?: string[];
  occupancyStatuses?: string[];
  inheritanceStatuses?: string[];
  onlyWornTexture?: boolean;
  onlyCanAggregate?: boolean;
  onlyHasUtmMap?: boolean;
  onlyHasSoilTest?: boolean;
  onlyHasPartnershipDocs?: boolean;
  onlyFreeDeed?: boolean;
  requiredUtilities?: string[];

  // Sort
  sortBy?: UniversalSortBy;
}

export const EMPTY_UNIVERSAL_FILTER: UniversalPropertyFilter = {};

export const POSTED_WITHIN_OPTIONS: ReadonlyArray<{
  value: PostedWithinOption;
  label: string;
  windowMs: number;
}> = [
  { value: "all", label: "همه زمان‌ها", windowMs: Infinity },
  { value: "24h", label: "۲۴ ساعت اخیر", windowMs: 24 * 60 * 60 * 1000 },
  { value: "3d", label: "۳ روز اخیر", windowMs: 3 * 24 * 60 * 60 * 1000 },
  { value: "7d", label: "هفته اخیر", windowMs: 7 * 24 * 60 * 60 * 1000 },
  { value: "14d", label: "۲ هفته اخیر", windowMs: 14 * 24 * 60 * 60 * 1000 },
  { value: "30d", label: "یک ماه اخیر", windowMs: 30 * 24 * 60 * 60 * 1000 },
] as const;

export const PUBLISHER_TYPE_OPTIONS: ReadonlyArray<{
  value: PublisherTypeOption;
  label: string;
}> = [
  { value: "all", label: "همه" },
  { value: "owner", label: "مالک مستقیم" },
  { value: "agent", label: "مشاور املاک" },
  { value: "agency", label: "دپارتمان / آژانس" },
  { value: "developer", label: "سازنده / انبوه‌ساز" },
] as const;

export const LOCATION_VISIBILITY_OPTIONS: ReadonlyArray<{
  value: LocationVisibilityFilter;
  label: string;
}> = [
  { value: "all", label: "همه" },
  { value: "exact", label: "مکان دقیق روی نقشه" },
  { value: "approximate", label: "محدوده تقریبی" },
] as const;

export const CONTACT_PREFERENCE_OPTIONS: ReadonlyArray<{
  value: ContactPreferenceFilter;
  label: string;
}> = [
  { value: "all", label: "همه روش‌ها" },
  { value: "both", label: "تماس و چت" },
  { value: "phone_only", label: "فقط تماس تلفنی" },
  { value: "chat_only", label: "فقط چت آنلاین" },
] as const;

export const BARTER_TARGET_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: "apartment", label: "آپارتمان" },
  { value: "land", label: "زمین" },
  { value: "villa", label: "ویلایی" },
  { value: "car", label: "خودرو" },
  { value: "demolition", label: "کلنگی" },
  { value: "other", label: "سایر" },
  { value: "any", label: "هر مورد پیشنهادی" },
] as const;

export const UNIVERSAL_SORT_OPTIONS: ReadonlyArray<{
  value: UniversalSortBy;
  label: string;
}> = [
  { value: "algorithmic", label: "عدالت شایسته‌محور" },
  { value: "newest", label: "جدیدترین‌ها" },
  { value: "price_asc", label: "ارزان‌ترین" },
  { value: "price_desc", label: "گران‌ترین" },
  { value: "ppm_asc", label: "ارزان‌ترین قیمت متری" },
  { value: "ppm_desc", label: "گران‌ترین قیمت متری" },
  { value: "meters_desc", label: "بیشترین متراژ" },
  { value: "meters_asc", label: "کمترین متراژ" },
  { value: "age_asc", label: "نوسازترین" },
  { value: "views_desc", label: "پربازدیدترین" },
] as const;

function uniqueStrings(list: ReadonlyArray<string>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = normalizePersianFilterText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export const ALL_FILTER_PROPERTY_TYPES: ReadonlyArray<string> = uniqueStrings([
  "آپارتمان",
  "ویلایی / باغ‌ویلا",
  "زمین مسکونی",
  "کلنگی تجمیعی",
  "ساختمان کلنگی",
  "زمین بایر / مسکونی",
  "ملک تجمیعی",
  "ویلایی قدیمی",
  "مستغلات",
  "دفتر کار اداری",
  "مغازه و تجاری",
  "باغ",
  ...PROPERTY_TYPE_OPTIONS,
  ...PARTNERSHIP_PROPERTY_TYPES,
]);

export const ALL_FILTER_DEED_OPTIONS: ReadonlyArray<string> = uniqueStrings([
  ...DEED_STATUS_OPTIONS,
  ...PARTNERSHIP_DEED_OPTIONS.map((o) => o.value),
]);

export const DEAL_TYPE_FILTER_LABELS: Record<FilterableDealType, string> = {
  sale: "فروش",
  rent: "رهن و اجاره",
  partnership: "مشارکت",
  barter: "معاوضه و تهاتر",
  demand: "درخواست متقاضی",
};

export interface QuickFilterPreset {
  id: string;
  label: string;
  patch: UniversalPropertyFilter;
  isActive: (f: UniversalPropertyFilter) => boolean;
  clear: (f: UniversalPropertyFilter) => UniversalPropertyFilter;
}

export const SMART_FILTER_PRESETS: ReadonlyArray<QuickFilterPreset> = [
  {
    id: "brand_new",
    label: "کلیدنخورده و نوساز",
    patch: { maxAge: 0 },
    isActive: (f) => f.maxAge === 0,
    clear: (f) => ({ ...f, maxAge: undefined }),
  },
  {
    id: "full_amenities",
    label: "فول امکانات",
    patch: { amenities: ["hasParking", "hasElevator", "hasStorage", "hasBalcony"] },
    isActive: (f) => {
      const req: AmenityKey[] = ["hasParking", "hasElevator", "hasStorage", "hasBalcony"];
      return req.every((k) => f.amenities?.includes(k));
    },
    clear: (f) => {
      const req = new Set<AmenityKey>(["hasParking", "hasElevator", "hasStorage", "hasBalcony"]);
      const next = (f.amenities || []).filter((k) => !req.has(k));
      return { ...f, amenities: next.length > 0 ? next : undefined };
    },
  },
  {
    id: "last_24h",
    label: "ثبت ۲۴ ساعت اخیر",
    patch: { postedWithin: "24h" },
    isActive: (f) => f.postedWithin === "24h",
    clear: (f) => ({ ...f, postedWithin: undefined }),
  },
  {
    id: "single_deed",
    label: "سند تک‌برگ",
    patch: { deedStatuses: ["سند تک‌برگ شخصی"] },
    isActive: (f) => Boolean(f.deedStatuses?.includes("سند تک‌برگ شخصی")),
    clear: (f) => {
      const next = (f.deedStatuses || []).filter((d) => d !== "سند تک‌برگ شخصی");
      return { ...f, deedStatuses: next.length > 0 ? next : undefined };
    },
  },
  {
    id: "single_unit",
    label: "تک‌واحدی",
    patch: { maxUnitsPerFloor: 1 },
    isActive: (f) => f.maxUnitsPerFloor === 1,
    clear: (f) => ({ ...f, maxUnitsPerFloor: undefined }),
  },
  {
    id: "full_mortgage",
    label: "رهن کامل",
    patch: { dealTypes: ["rent"], onlyFullMortgage: true },
    isActive: (f) => Boolean(f.onlyFullMortgage),
    clear: (f) => ({ ...f, onlyFullMortgage: undefined }),
  },
  {
    id: "jv_ready",
    label: "مشارکت با دستور نقشه",
    patch: {
      dealTypes: ["partnership"],
      permitStatuses: ["دستور نقشه اخذ شده", "پروانه ساخت آماده"],
    },
    isActive: (f) =>
      Boolean(
        f.dealTypes?.includes("partnership") &&
          f.permitStatuses?.includes("دستور نقشه اخذ شده")
      ),
    clear: (f) => ({ ...f, permitStatuses: undefined }),
  },
  {
    id: "jv_worn",
    label: "بافت فرسوده",
    patch: { dealTypes: ["partnership"], onlyWornTexture: true },
    isActive: (f) => Boolean(f.onlyWornTexture),
    clear: (f) => ({ ...f, onlyWornTexture: undefined }),
  },
];

export const FILTER_TAB_IDS = [
  "core",
  "financial",
  "physical",
  "technical",
  "special",
] as const;

export type FilterTabId = (typeof FILTER_TAB_IDS)[number];

export interface ActiveFilterChip {
  id: string;
  label: string;
  category?: "sale" | "rent" | "partnership" | "barter" | "demand";
  clear: (prev: UniversalPropertyFilter) => UniversalPropertyFilter;
}

export interface FilterableUniversalProperty {
  id?: number | string;
  title?: string;
  district?: string;
  address?: string | null;
  type?: string | null;
  propertyType?: string | null;
  postKind?: string | null;
  meters?: number | null;
  bedrooms?: number | null;
  floor?: number | null;
  totalFloors?: number | null;
  unitsPerFloor?: number | null;
  age?: number | null;
  frontageMeters?: number | null;
  streetWidth?: number | null;
  orientation?: string | null;
  coolingSystem?: string | null;
  heatingSystem?: string | null;
  flooring?: string | null;
  deedStatus?: string | null;
  hasParking?: boolean | null;
  hasElevator?: boolean | null;
  hasStorage?: boolean | null;
  hasBalcony?: boolean | null;
  hasRoofGarden?: boolean | null;
  hasPoolSaunaJacuzzi?: boolean | null;
  hasFiberInternet?: boolean | null;
  hasCentralAntenna?: boolean | null;
  hasWaterPumpTank?: boolean | null;
  deposit?: string | number | null;
  rent?: string | number | null;
  totalPrice?: string | number | null;
  pricePerMeter?: string | number | null;
  hasVirtualTour?: boolean | null;
  videoUrl?: string | null;
  videoTourUrl?: string | null;
  isBarter?: boolean | null;
  isPartnership?: boolean | null;
  isVerified?: boolean | null;
  images?: string[] | null;
  tags?: string[] | null;
  description?: string | null;
  locationVisibility?: string | null;
  contactPreference?: string | null;
  agentRole?: string | null;
  agencyName?: string | null;
  agency?: { id?: string | null; name?: string | null; isVerified?: boolean | null } | null;
  viewsCount?: number | null;
  createdAt?: string | Date | null;
  barterTerms?: {
    targetAsset?: string | null;
    targetAssetLabel?: string | null;
    cashDeltaTomans?: string | number | null;
    isDirectSwap?: boolean | null;
    notes?: string | null;
  } | null;
  partnershipTerms?: {
    ownerSharePercent?: number | null;
    builderSharePercent?: number | null;
    belaAvazTomans?: string | number | null;
    belaAvazBasis?: string | null;
    projectDurationMonths?: number | null;
    builderReputationNotes?: string | null;
    netAreaMeters?: number | null;
    landShape?: string | null;
    plotPosition?: string | null;
    landSlope?: string | null;
    hasSoilTest?: boolean | null;
    permitStatus?: string | null;
    zoningCode?: string | null;
    permittedFloors?: number | null;
    isWornTexture?: boolean | null;
    canAggregate?: boolean | null;
    hasUtmMap?: boolean | null;
    occupancyStatus?: string | null;
    utilitiesJson?: string | null;
    utilities?: string[] | null;
    inheritanceStatus?: string | null;
    legalIssuesJson?: string | null;
    legalIssues?: string[] | null;
    documentsJson?: string | null;
    documents?: unknown[] | null;
    documentsCount?: number | null;
  } | null;
}

export function normalizePersianFilterText(raw: string): string {
  if (!raw) return "";
  return toEnglishDigits(raw)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200d\u200e\u200f\u0640]/g, " ")
    .replace(/[،,؛;!؟?.\-_/\\|()[\]{}«»"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Parses monetary inputs safely for filtering.
 * Returns null for empty / "توافقی" / non-numeric values; preserves 0 for exact zero checks.
 */
export function parseFilterTomans(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0 ? raw : null;
  }
  const str = toEnglishDigits(String(raw)).trim();
  if (!str) return null;
  if (str.includes("توافقی") || str.includes("نامشخص")) return null;
  const cleaned = str.replace(/[,_\s]/g, "");
  if (!/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function toFiniteNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const cleaned = toEnglishDigits(String(raw)).replace(/[,_\s]/g, "").trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function isPropertyDemand(item: FilterableUniversalProperty): boolean {
  return (
    item.postKind === "buyer_request" ||
    item.agentRole === "متقاضی" ||
    item.agencyName === "درخواست متقاضی" ||
    (Array.isArray(item.tags) && item.tags.includes("درخواست متقاضی"))
  );
}

/**
 * Matches a single deal category with strict 1:1 parity to `mapColors.ts`
 * so "فروش" matches green dots, "رهن و اجاره" matches yellow, "مشارکت" matches purple,
 * "معاوضه و تهاتر" matches pink, and "درخواست متقاضی" matches buyer requests.
 */
export function matchesSingleDealCategory(
  item: FilterableUniversalProperty,
  deal: FilterableDealType
): boolean {
  const demand = isPropertyDemand(item);
  const isPart = Boolean(item.isPartnership) || item.type === "partnership";
  const isBart = (Boolean(item.isBarter) || item.type === "barter") && !isPart;

  switch (deal) {
    case "demand":
      return demand;
    case "partnership":
      return isPart;
    case "barter":
      return isBart;
    case "rent":
      return item.type === "rent" && !isPart && !isBart && !demand;
    case "sale":
      return item.type === "sale" && !isPart && !isBart && !demand;
    default:
      return true;
  }
}

export function getEffectiveDealTypes(f: UniversalPropertyFilter): FilterableDealType[] {
  if (Array.isArray(f.dealTypes) && f.dealTypes.length > 0) {
    return Array.from(new Set(f.dealTypes));
  }
  if (f.dealType && f.dealType !== "all") {
    return [f.dealType];
  }
  return [];
}

export function getEffectivePropertyTypes(f: UniversalPropertyFilter): string[] {
  if (Array.isArray(f.propertyTypes) && f.propertyTypes.length > 0) {
    return f.propertyTypes.filter((v) => v && v !== "همه");
  }
  if (f.propertyType && f.propertyType !== "همه") {
    return [f.propertyType];
  }
  return [];
}

function classifyPublisher(item: FilterableUniversalProperty): PublisherTypeOption | null {
  const role = normalizePersianFilterText(item.agentRole || "");
  const agencyName = normalizePersianFilterText(item.agencyName || "");

  if (role.includes("سازنده") || role.includes("انبوه")) return "developer";
  if (
    Boolean(item.agency?.id) ||
    role.includes("دپارتمان") ||
    role.includes("مدیریت") ||
    role.includes("آژانس")
  ) {
    return "agency";
  }
  if (role.includes("مشاور")) return "agent";
  if (role.includes("مالک")) return "owner";
  if (
    agencyName &&
    !agencyName.includes("ثبت شخصی") &&
    !agencyName.includes("درخواست متقاضی") &&
    !agencyName.includes("مشاور مستقل")
  ) {
    return "agency";
  }
  return null;
}

function matchesAnyNormalized(value: string | null | undefined, selected: string[]): boolean {
  if (!selected.length) return true;
  const normVal = normalizePersianFilterText(value || "");
  if (!normVal) return false;
  return selected.some((sel) => {
    const normSel = normalizePersianFilterText(sel);
    if (!normSel) return false;
    return normVal === normSel || normVal.includes(normSel) || normSel.includes(normVal);
  });
}

function matchesPropertyTypeValue(propType: string | null | undefined, selected: string[]): boolean {
  if (!selected.length) return true;
  const normVal = normalizePersianFilterText(propType || "");
  if (!normVal) return false;
  return selected.some((sel) => {
    const normSel = normalizePersianFilterText(sel);
    if (!normSel) return false;
    if (normVal === normSel) return true;
    // Split compound labels like "ویلایی / باغ‌ویلا" or "زمین بایر / مسکونی"
    if (normVal.includes(normSel) || normSel.includes(normVal)) return true;
    const selTokens = normSel.split(" ").filter((t) => t.length >= 3);
    if (selTokens.length > 0 && selTokens[0] === "کلنگی" && normVal.includes("کلنگی")) {
      return true;
    }
    if (normSel.includes("ویلایی") && normVal.includes("ویلایی")) return true;
    if (normSel.includes("زمین") && normVal.includes("زمین")) return true;
    return false;
  });
}

function hasRealPhoto(images: string[] | null | undefined): boolean {
  if (!Array.isArray(images) || images.length === 0) return false;
  return images.some((img) => {
    if (typeof img !== "string") return false;
    const s = img.trim();
    if (!s) return false;
    if (s.includes("property-default-cover") || s.includes("buyer-request-search")) {
      return false;
    }
    return true;
  });
}

function getPostedMs(raw: string | Date | null | undefined): number {
  if (!raw) return 0;
  if (raw instanceof Date) return Number.isFinite(raw.getTime()) ? raw.getTime() : 0;
  const parsed = new Date(raw).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function getItemDocsCount(pt: FilterableUniversalProperty["partnershipTerms"]): number {
  if (!pt) return 0;
  if (typeof pt.documentsCount === "number" && pt.documentsCount > 0) return pt.documentsCount;
  if (Array.isArray(pt.documents)) return pt.documents.length;
  if (typeof pt.documentsJson === "string" && pt.documentsJson.trim()) {
    return parseSafePartnershipDocs(pt.documentsJson).length;
  }
  return 0;
}

function getItemUtilities(pt: FilterableUniversalProperty["partnershipTerms"]): string[] {
  if (!pt) return [];
  if (Array.isArray(pt.utilities) && pt.utilities.length > 0) return pt.utilities;
  return parseSafeStringArray(pt.utilitiesJson);
}

function getItemLegalIssues(pt: FilterableUniversalProperty["partnershipTerms"]): string[] {
  if (!pt) return [];
  if (Array.isArray(pt.legalIssues) && pt.legalIssues.length > 0) return pt.legalIssues;
  return parseSafeStringArray(pt.legalIssuesJson);
}

const ENCUMBRANCE_ISSUES = new Set([
  "bank_mortgage",
  "seized",
  "dispute",
  "commercial_keymoney",
]);

function checkRange(
  value: number | null,
  minVal: number | undefined,
  maxVal: number | undefined
): boolean {
  const hasMin = typeof minVal === "number" && Number.isFinite(minVal);
  const hasMax = typeof maxVal === "number" && Number.isFinite(maxVal);
  if (!hasMin && !hasMax) return true;
  if (value === null) return false;
  if (hasMin && value < (minVal as number)) return false;
  if (hasMax && value > (maxVal as number)) return false;
  return true;
}

export function matchesUniversalPropertyFilter(
  item: FilterableUniversalProperty,
  filter: UniversalPropertyFilter,
  nowMs: number = Date.now()
): boolean {
  // 1. Deal types (aligned 1:1 with map dot colors)
  const effectiveDeals = getEffectiveDealTypes(filter);
  if (effectiveDeals.length > 0) {
    if (!effectiveDeals.some((d) => matchesSingleDealCategory(item, d))) {
      return false;
    }
  }

  // 2. Post kind
  if (filter.postKind === "buyer_request" && !isPropertyDemand(item)) return false;
  if (filter.postKind === "property_listing" && isPropertyDemand(item)) return false;

  // 3. Property types
  const effectivePropTypes = getEffectivePropertyTypes(filter);
  if (effectivePropTypes.length > 0) {
    if (!matchesPropertyTypeValue(item.propertyType, effectivePropTypes)) {
      return false;
    }
  }

  // 4. Keyword search
  if (filter.search && filter.search.trim() !== "") {
    const q = normalizePersianFilterText(filter.search);
    if (q) {
      const hay = normalizePersianFilterText(
        [
          item.title || "",
          item.district || "",
          item.address || "",
          item.description || "",
          item.barterTerms?.targetAssetLabel || "",
          item.barterTerms?.notes || "",
          item.partnershipTerms?.builderReputationNotes || "",
          item.partnershipTerms?.permitStatus || "",
          item.partnershipTerms?.zoningCode || "",
          item.agencyName || "",
        ].join(" ")
      );
      if (!hay.includes(q)) return false;
    }
  }

  // 5. Posted within window
  if (filter.postedWithin && filter.postedWithin !== "all") {
    const opt = POSTED_WITHIN_OPTIONS.find((o) => o.value === filter.postedWithin);
    if (opt && Number.isFinite(opt.windowMs)) {
      const createdMs = getPostedMs(item.createdAt);
      if (!createdMs || nowMs - createdMs > opt.windowMs) {
        return false;
      }
    }
  }

  // 6. Financial filters
  const priceVal =
    item.type === "rent"
      ? parseFilterTomans(item.deposit)
      : parseFilterTomans(item.totalPrice);
  if (!checkRange(priceVal, filter.minPrice, filter.maxPrice)) return false;

  if (
    typeof filter.minPricePerMeter === "number" ||
    typeof filter.maxPricePerMeter === "number"
  ) {
    const ppm = getEffectivePricePerMeter(
      item.totalPrice,
      item.meters,
      item.pricePerMeter
    );
    const ppmVal = ppm > 0 ? ppm : null;
    if (!checkRange(ppmVal, filter.minPricePerMeter, filter.maxPricePerMeter)) {
      return false;
    }
  }

  const depositVal = parseFilterTomans(item.deposit);
  if (!checkRange(depositVal, filter.minDeposit, filter.maxDeposit)) return false;

  const rentVal = parseFilterTomans(item.rent);
  if (!checkRange(rentVal, filter.minRent, filter.maxRent)) return false;

  if (filter.onlyFullMortgage) {
    if (item.type !== "rent") return false;
    if (rentVal !== null && rentVal > 0) return false;
  }

  // 7. Trust, Media & Meta
  if (filter.onlyVerified && !item.isVerified) return false;
  if (filter.onlyVirtualTour && !item.hasVirtualTour) return false;
  if (filter.onlyWithVideo && !(item.videoUrl || item.videoTourUrl)) return false;
  if (filter.onlyWithPhotos && !hasRealPhoto(item.images)) return false;

  if (filter.publisherType && filter.publisherType !== "all") {
    const pub = classifyPublisher(item);
    if (pub !== filter.publisherType) return false;
  }

  if (filter.locationVisibility && filter.locationVisibility !== "all") {
    const vis = (item.locationVisibility || "approximate").toLowerCase();
    if (vis !== filter.locationVisibility) return false;
  }

  if (filter.contactPreference && filter.contactPreference !== "all") {
    const pref = (item.contactPreference || "both").toLowerCase();
    if (pref !== filter.contactPreference) return false;
  }

  // 8. Physical Dimensions & Age
  if (!checkRange(toFiniteNumber(item.meters), filter.minMeters, filter.maxMeters)) {
    return false;
  }
  if (!checkRange(toFiniteNumber(item.bedrooms), filter.minBedrooms, filter.maxBedrooms)) {
    return false;
  }
  if (!checkRange(toFiniteNumber(item.age), filter.minAge, filter.maxAge)) {
    return false;
  }
  if (!checkRange(toFiniteNumber(item.floor), filter.minFloor, filter.maxFloor)) {
    return false;
  }
  if (
    !checkRange(
      toFiniteNumber(item.totalFloors),
      filter.minTotalFloors,
      filter.maxTotalFloors
    )
  ) {
    return false;
  }
  if (typeof filter.maxUnitsPerFloor === "number" && Number.isFinite(filter.maxUnitsPerFloor)) {
    const upf = toFiniteNumber(item.unitsPerFloor);
    if (upf === null || upf <= 0 || upf > filter.maxUnitsPerFloor) return false;
  }
  if (
    !checkRange(
      toFiniteNumber(item.frontageMeters),
      filter.minFrontageMeters,
      filter.maxFrontageMeters
    )
  ) {
    return false;
  }
  if (
    !checkRange(
      toFiniteNumber(item.streetWidth),
      filter.minStreetWidth,
      filter.maxStreetWidth
    )
  ) {
    return false;
  }

  // 9. Technical & Legal multi-selects
  if (filter.deedStatuses?.length && !matchesAnyNormalized(item.deedStatus, filter.deedStatuses)) {
    return false;
  }
  if (filter.orientations?.length && !matchesAnyNormalized(item.orientation, filter.orientations)) {
    return false;
  }
  if (
    filter.coolingSystems?.length &&
    !matchesAnyNormalized(item.coolingSystem, filter.coolingSystems)
  ) {
    return false;
  }
  if (
    filter.heatingSystems?.length &&
    !matchesAnyNormalized(item.heatingSystem, filter.heatingSystems)
  ) {
    return false;
  }
  if (filter.floorings?.length && !matchesAnyNormalized(item.flooring, filter.floorings)) {
    return false;
  }

  // 10. Amenities (ALL selected must be true)
  if (filter.amenities?.length) {
    for (const key of filter.amenities) {
      if (!item[key]) return false;
    }
  }

  // 11. Barter Terms
  if (filter.barterTargetAssets?.length) {
    const bt = item.barterTerms;
    if (!bt) return false;
    const target = (bt.targetAsset || "").toLowerCase();
    if (!filter.barterTargetAssets.includes(target)) return false;
  }
  if (filter.onlyDirectSwap) {
    if (!item.barterTerms?.isDirectSwap) return false;
  }

  // 12. Partnership / JV Terms
  const hasJvFilter =
    typeof filter.minOwnerSharePercent === "number" ||
    typeof filter.maxOwnerSharePercent === "number" ||
    typeof filter.minBelaAvaz === "number" ||
    typeof filter.maxBelaAvaz === "number" ||
    typeof filter.minNetAreaMeters === "number" ||
    typeof filter.maxNetAreaMeters === "number" ||
    typeof filter.minPermittedFloors === "number" ||
    typeof filter.maxProjectDurationMonths === "number" ||
    Boolean(filter.zoningCodes?.length) ||
    Boolean(filter.permitStatuses?.length) ||
    Boolean(filter.plotPositions?.length) ||
    Boolean(filter.landShapes?.length) ||
    Boolean(filter.landSlopes?.length) ||
    Boolean(filter.occupancyStatuses?.length) ||
    Boolean(filter.inheritanceStatuses?.length) ||
    Boolean(filter.onlyWornTexture) ||
    Boolean(filter.onlyCanAggregate) ||
    Boolean(filter.onlyHasUtmMap) ||
    Boolean(filter.onlyHasSoilTest) ||
    Boolean(filter.onlyHasPartnershipDocs) ||
    Boolean(filter.onlyFreeDeed) ||
    Boolean(filter.requiredUtilities?.length);

  if (hasJvFilter) {
    const pt = item.partnershipTerms;
    if (!pt) return false;

    if (
      !checkRange(
        toFiniteNumber(pt.ownerSharePercent),
        filter.minOwnerSharePercent,
        filter.maxOwnerSharePercent
      )
    ) {
      return false;
    }
    if (
      !checkRange(
        parseFilterTomans(pt.belaAvazTomans),
        filter.minBelaAvaz,
        filter.maxBelaAvaz
      )
    ) {
      return false;
    }
    if (
      !checkRange(
        toFiniteNumber(pt.netAreaMeters),
        filter.minNetAreaMeters,
        filter.maxNetAreaMeters
      )
    ) {
      return false;
    }
    if (
      typeof filter.minPermittedFloors === "number" &&
      Number.isFinite(filter.minPermittedFloors)
    ) {
      const pf = toFiniteNumber(pt.permittedFloors);
      if (pf === null || pf < filter.minPermittedFloors) return false;
    }
    if (
      typeof filter.maxProjectDurationMonths === "number" &&
      Number.isFinite(filter.maxProjectDurationMonths)
    ) {
      const pd = toFiniteNumber(pt.projectDurationMonths);
      if (pd === null || pd > filter.maxProjectDurationMonths) return false;
    }
    if (filter.zoningCodes?.length && !filter.zoningCodes.includes(pt.zoningCode || "")) {
      return false;
    }
    if (
      filter.permitStatuses?.length &&
      !matchesAnyNormalized(pt.permitStatus, filter.permitStatuses)
    ) {
      return false;
    }
    if (filter.plotPositions?.length && !filter.plotPositions.includes(pt.plotPosition || "")) {
      return false;
    }
    if (filter.landShapes?.length && !filter.landShapes.includes(pt.landShape || "")) {
      return false;
    }
    if (filter.landSlopes?.length && !filter.landSlopes.includes(pt.landSlope || "")) {
      return false;
    }
    if (
      filter.occupancyStatuses?.length &&
      !filter.occupancyStatuses.includes(pt.occupancyStatus || "")
    ) {
      return false;
    }
    if (
      filter.inheritanceStatuses?.length &&
      !filter.inheritanceStatuses.includes(pt.inheritanceStatus || "")
    ) {
      return false;
    }
    if (filter.onlyWornTexture && pt.isWornTexture !== true) return false;
    if (filter.onlyCanAggregate && pt.canAggregate !== true) return false;
    if (filter.onlyHasUtmMap && pt.hasUtmMap !== true) return false;
    if (filter.onlyHasSoilTest && pt.hasSoilTest !== true) return false;
    if (filter.onlyHasPartnershipDocs && getItemDocsCount(pt) <= 0) return false;
    if (filter.onlyFreeDeed) {
      const issues = getItemLegalIssues(pt);
      if (issues.length === 0) return false;
      const isFree =
        issues.includes("free") || !issues.some((iss) => ENCUMBRANCE_ISSUES.has(iss));
      if (!isFree) return false;
    }
    if (filter.requiredUtilities?.length) {
      const utils = new Set(getItemUtilities(pt));
      for (const req of filter.requiredUtilities) {
        if (!utils.has(req)) return false;
      }
    }
  }

  return true;
}

export function sortUniversalProperties<T extends FilterableUniversalProperty>(
  items: T[],
  sortBy: UniversalSortBy = "algorithmic"
): T[] {
  if (sortBy === "algorithmic") return items;

  const getComparablePrice = (item: FilterableUniversalProperty): number => {
    const raw = item.type === "rent" ? item.deposit : item.totalPrice ?? item.deposit;
    return parseFilterTomans(raw) ?? 0;
  };

  return [...items].sort((a, b) => {
    if (sortBy === "price_asc") {
      const pa = getComparablePrice(a) || Number.MAX_SAFE_INTEGER;
      const pb = getComparablePrice(b) || Number.MAX_SAFE_INTEGER;
      return pa - pb;
    }
    if (sortBy === "price_desc") {
      return getComparablePrice(b) - getComparablePrice(a);
    }
    if (sortBy === "ppm_asc") {
      const pa = getEffectivePricePerMeter(a.totalPrice, a.meters, a.pricePerMeter) || Number.MAX_SAFE_INTEGER;
      const pb = getEffectivePricePerMeter(b.totalPrice, b.meters, b.pricePerMeter) || Number.MAX_SAFE_INTEGER;
      return pa - pb;
    }
    if (sortBy === "ppm_desc") {
      const pa = getEffectivePricePerMeter(a.totalPrice, a.meters, a.pricePerMeter);
      const pb = getEffectivePricePerMeter(b.totalPrice, b.meters, b.pricePerMeter);
      return pb - pa;
    }
    if (sortBy === "meters_desc") {
      return (toFiniteNumber(b.meters) ?? 0) - (toFiniteNumber(a.meters) ?? 0);
    }
    if (sortBy === "meters_asc") {
      return (toFiniteNumber(a.meters) ?? Number.MAX_SAFE_INTEGER) - (toFiniteNumber(b.meters) ?? Number.MAX_SAFE_INTEGER);
    }
    if (sortBy === "age_asc") {
      return (toFiniteNumber(a.age) ?? Number.MAX_SAFE_INTEGER) - (toFiniteNumber(b.age) ?? Number.MAX_SAFE_INTEGER);
    }
    if (sortBy === "views_desc") {
      return (toFiniteNumber(b.viewsCount) ?? 0) - (toFiniteNumber(a.viewsCount) ?? 0);
    }
    // newest
    return getPostedMs(b.createdAt) - getPostedMs(a.createdAt);
  });
}

function formatCompactRangeTomans(minVal?: number, maxVal?: number): string {
  const fmt = (n: number): string => {
    if (n >= 1_000_000_000) {
      const b = Number((n / 1_000_000_000).toFixed(2));
      return `${toPersianDigits(b)} م.رد`;
    }
    if (n >= 1_000_000) {
      const m = Number((n / 1_000_000).toFixed(1));
      return `${toPersianDigits(m)} م`;
    }
    return formatPriceCommas(n);
  };
  if (typeof minVal === "number" && typeof maxVal === "number") {
    return `${fmt(minVal)} تا ${fmt(maxVal)}`;
  }
  if (typeof minVal === "number") return `از ${fmt(minVal)}`;
  if (typeof maxVal === "number") return `تا ${fmt(maxVal)}`;
  return "";
}

function formatCompactRangeNum(minVal?: number, maxVal?: number, unit = ""): string {
  const suf = unit ? ` ${unit}` : "";
  if (typeof minVal === "number" && typeof maxVal === "number") {
    return `${toPersianDigits(minVal)} تا ${toPersianDigits(maxVal)}${suf}`;
  }
  if (typeof minVal === "number") return `از ${toPersianDigits(minVal)}${suf}`;
  if (typeof maxVal === "number") return `تا ${toPersianDigits(maxVal)}${suf}`;
  return "";
}

export function countActiveUniversalFilters(
  f: UniversalPropertyFilter,
  opts: {
    ignoreDealType?: boolean;
    ignoreLocation?: boolean;
    ignoreSearch?: boolean;
  } = {}
): number {
  let count = 0;
  if (!opts.ignoreDealType && getEffectiveDealTypes(f).length > 0) count++;
  if (getEffectivePropertyTypes(f).length > 0) count++;
  if (f.postKind && f.postKind !== "all") count++;
  if (!opts.ignoreSearch && f.search?.trim()) count++;
  if (!opts.ignoreLocation && ((f.districts?.length ?? 0) > 0 || Boolean(f.municipalDistrict))) {
    count++;
  }
  if (typeof f.minPrice === "number" || typeof f.maxPrice === "number") count++;
  if (typeof f.minPricePerMeter === "number" || typeof f.maxPricePerMeter === "number") count++;
  if (typeof f.minDeposit === "number" || typeof f.maxDeposit === "number") count++;
  if (typeof f.minRent === "number" || typeof f.maxRent === "number") count++;
  if (f.onlyFullMortgage) count++;
  if (f.postedWithin && f.postedWithin !== "all") count++;
  if (f.onlyVerified) count++;
  if (f.onlyVirtualTour) count++;
  if (f.onlyWithVideo) count++;
  if (f.onlyWithPhotos) count++;
  if (f.publisherType && f.publisherType !== "all") count++;
  if (f.locationVisibility && f.locationVisibility !== "all") count++;
  if (f.contactPreference && f.contactPreference !== "all") count++;
  if (typeof f.minMeters === "number" || typeof f.maxMeters === "number") count++;
  if (typeof f.minBedrooms === "number" || typeof f.maxBedrooms === "number") count++;
  if (typeof f.minAge === "number" || typeof f.maxAge === "number") count++;
  if (typeof f.minFloor === "number" || typeof f.maxFloor === "number") count++;
  if (typeof f.minTotalFloors === "number" || typeof f.maxTotalFloors === "number") count++;
  if (typeof f.maxUnitsPerFloor === "number") count++;
  if (typeof f.minFrontageMeters === "number" || typeof f.maxFrontageMeters === "number") count++;
  if (typeof f.minStreetWidth === "number" || typeof f.maxStreetWidth === "number") count++;
  count += f.deedStatuses?.length ?? 0;
  count += f.orientations?.length ?? 0;
  count += f.coolingSystems?.length ?? 0;
  count += f.heatingSystems?.length ?? 0;
  count += f.floorings?.length ?? 0;
  count += f.amenities?.length ?? 0;
  count += f.barterTargetAssets?.length ?? 0;
  if (f.onlyDirectSwap) count++;
  if (typeof f.minOwnerSharePercent === "number" || typeof f.maxOwnerSharePercent === "number") count++;
  if (typeof f.minBelaAvaz === "number" || typeof f.maxBelaAvaz === "number") count++;
  if (typeof f.minNetAreaMeters === "number" || typeof f.maxNetAreaMeters === "number") count++;
  if (typeof f.minPermittedFloors === "number") count++;
  if (typeof f.maxProjectDurationMonths === "number") count++;
  count += f.zoningCodes?.length ?? 0;
  count += f.permitStatuses?.length ?? 0;
  count += f.plotPositions?.length ?? 0;
  count += f.landShapes?.length ?? 0;
  count += f.landSlopes?.length ?? 0;
  count += f.occupancyStatuses?.length ?? 0;
  count += f.inheritanceStatuses?.length ?? 0;
  if (f.onlyWornTexture) count++;
  if (f.onlyCanAggregate) count++;
  if (f.onlyHasUtmMap) count++;
  if (f.onlyHasSoilTest) count++;
  if (f.onlyHasPartnershipDocs) count++;
  if (f.onlyFreeDeed) count++;
  count += f.requiredUtilities?.length ?? 0;
  return count;
}

export function countActiveFiltersByTab(
  f: UniversalPropertyFilter
): Record<FilterTabId, number> {
  let core = 0;
  if (getEffectiveDealTypes(f).length > 0) core++;
  if (getEffectivePropertyTypes(f).length > 0) core++;
  if (f.postKind && f.postKind !== "all") core++;
  if (f.postedWithin && f.postedWithin !== "all") core++;
  if (f.onlyVerified) core++;
  if (f.onlyVirtualTour) core++;
  if (f.onlyWithVideo) core++;
  if (f.onlyWithPhotos) core++;
  if (f.publisherType && f.publisherType !== "all") core++;
  if (f.locationVisibility && f.locationVisibility !== "all") core++;
  if (f.contactPreference && f.contactPreference !== "all") core++;
  if (f.sortBy && f.sortBy !== "algorithmic") core++;

  let financial = 0;
  if (typeof f.minPrice === "number" || typeof f.maxPrice === "number") financial++;
  if (typeof f.minPricePerMeter === "number" || typeof f.maxPricePerMeter === "number") financial++;
  if (typeof f.minDeposit === "number" || typeof f.maxDeposit === "number") financial++;
  if (typeof f.minRent === "number" || typeof f.maxRent === "number") financial++;
  if (f.onlyFullMortgage) financial++;

  let physical = 0;
  if (typeof f.minMeters === "number" || typeof f.maxMeters === "number") physical++;
  if (typeof f.minBedrooms === "number" || typeof f.maxBedrooms === "number") physical++;
  if (typeof f.minAge === "number" || typeof f.maxAge === "number") physical++;
  if (typeof f.minFloor === "number" || typeof f.maxFloor === "number") physical++;
  if (typeof f.minTotalFloors === "number" || typeof f.maxTotalFloors === "number") physical++;
  if (typeof f.maxUnitsPerFloor === "number") physical++;
  if (typeof f.minFrontageMeters === "number" || typeof f.maxFrontageMeters === "number") physical++;
  if (typeof f.minStreetWidth === "number" || typeof f.maxStreetWidth === "number") physical++;

  const technical =
    (f.deedStatuses?.length ?? 0) +
    (f.orientations?.length ?? 0) +
    (f.coolingSystems?.length ?? 0) +
    (f.heatingSystems?.length ?? 0) +
    (f.floorings?.length ?? 0) +
    (f.amenities?.length ?? 0);

  let special =
    (f.barterTargetAssets?.length ?? 0) +
    (f.zoningCodes?.length ?? 0) +
    (f.permitStatuses?.length ?? 0) +
    (f.plotPositions?.length ?? 0) +
    (f.landShapes?.length ?? 0) +
    (f.landSlopes?.length ?? 0) +
    (f.occupancyStatuses?.length ?? 0) +
    (f.inheritanceStatuses?.length ?? 0) +
    (f.requiredUtilities?.length ?? 0);
  if (f.onlyDirectSwap) special++;
  if (typeof f.minOwnerSharePercent === "number" || typeof f.maxOwnerSharePercent === "number") special++;
  if (typeof f.minBelaAvaz === "number" || typeof f.maxBelaAvaz === "number") special++;
  if (typeof f.minNetAreaMeters === "number" || typeof f.maxNetAreaMeters === "number") special++;
  if (typeof f.minPermittedFloors === "number") special++;
  if (typeof f.maxProjectDurationMonths === "number") special++;
  if (f.onlyWornTexture) special++;
  if (f.onlyCanAggregate) special++;
  if (f.onlyHasUtmMap) special++;
  if (f.onlyHasSoilTest) special++;
  if (f.onlyHasPartnershipDocs) special++;
  if (f.onlyFreeDeed) special++;

  return { core, financial, physical, technical, special };
}

export function buildActiveFilterChips(f: UniversalPropertyFilter): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  for (const deal of getEffectiveDealTypes(f)) {
    chips.push({
      id: `deal-${deal}`,
      label: DEAL_TYPE_FILTER_LABELS[deal],
      category: deal,
      clear: (prev) => {
        const next = getEffectiveDealTypes(prev).filter((d) => d !== deal);
        return {
          ...prev,
          dealType: "all",
          dealTypes: next.length > 0 ? next : undefined,
        };
      },
    });
  }

  for (const pt of getEffectivePropertyTypes(f)) {
    chips.push({
      id: `ptype-${pt}`,
      label: pt,
      clear: (prev) => {
        const next = getEffectivePropertyTypes(prev).filter((x) => x !== pt);
        return {
          ...prev,
          propertyType: "همه",
          propertyTypes: next.length > 0 ? next : undefined,
        };
      },
    });
  }

  if (f.postedWithin && f.postedWithin !== "all") {
    const label = POSTED_WITHIN_OPTIONS.find((o) => o.value === f.postedWithin)?.label;
    if (label) {
      chips.push({
        id: "postedWithin",
        label,
        clear: (prev) => ({ ...prev, postedWithin: undefined }),
      });
    }
  }

  if (typeof f.minPrice === "number" || typeof f.maxPrice === "number") {
    chips.push({
      id: "price",
      label: `قیمت: ${formatCompactRangeTomans(f.minPrice, f.maxPrice)}`,
      clear: (prev) => ({ ...prev, minPrice: undefined, maxPrice: undefined }),
    });
  }

  if (typeof f.minPricePerMeter === "number" || typeof f.maxPricePerMeter === "number") {
    chips.push({
      id: "ppm",
      label: `متری: ${formatCompactRangeTomans(f.minPricePerMeter, f.maxPricePerMeter)}`,
      clear: (prev) => ({ ...prev, minPricePerMeter: undefined, maxPricePerMeter: undefined }),
    });
  }

  if (typeof f.minDeposit === "number" || typeof f.maxDeposit === "number") {
    chips.push({
      id: "deposit",
      label: `رهن: ${formatCompactRangeTomans(f.minDeposit, f.maxDeposit)}`,
      clear: (prev) => ({ ...prev, minDeposit: undefined, maxDeposit: undefined }),
    });
  }

  if (typeof f.minRent === "number" || typeof f.maxRent === "number") {
    chips.push({
      id: "rent",
      label: `اجاره: ${formatCompactRangeTomans(f.minRent, f.maxRent)}`,
      clear: (prev) => ({ ...prev, minRent: undefined, maxRent: undefined }),
    });
  }

  if (f.onlyFullMortgage) {
    chips.push({
      id: "onlyFullMortgage",
      label: "رهن کامل",
      clear: (prev) => ({ ...prev, onlyFullMortgage: undefined }),
    });
  }

  if (typeof f.minMeters === "number" || typeof f.maxMeters === "number") {
    chips.push({
      id: "meters",
      label: `متراژ: ${formatCompactRangeNum(f.minMeters, f.maxMeters, "م")}`,
      clear: (prev) => ({ ...prev, minMeters: undefined, maxMeters: undefined }),
    });
  }

  if (typeof f.minBedrooms === "number" || typeof f.maxBedrooms === "number") {
    chips.push({
      id: "bedrooms",
      label: `خواب: ${formatCompactRangeNum(f.minBedrooms, f.maxBedrooms)}`,
      clear: (prev) => ({ ...prev, minBedrooms: undefined, maxBedrooms: undefined }),
    });
  }

  if (typeof f.minAge === "number" || typeof f.maxAge === "number") {
    chips.push({
      id: "age",
      label:
        f.maxAge === 0 && (f.minAge === undefined || f.minAge === 0)
          ? "نوساز (کلیدنخورده)"
          : `سن بنا: ${formatCompactRangeNum(f.minAge, f.maxAge, "سال")}`,
      clear: (prev) => ({ ...prev, minAge: undefined, maxAge: undefined }),
    });
  }

  if (typeof f.minFloor === "number" || typeof f.maxFloor === "number") {
    chips.push({
      id: "floor",
      label: `طبقه: ${formatCompactRangeNum(f.minFloor, f.maxFloor)}`,
      clear: (prev) => ({ ...prev, minFloor: undefined, maxFloor: undefined }),
    });
  }

  if (typeof f.minTotalFloors === "number" || typeof f.maxTotalFloors === "number") {
    chips.push({
      id: "totalFloors",
      label: `کل طبقات: ${formatCompactRangeNum(f.minTotalFloors, f.maxTotalFloors)}`,
      clear: (prev) => ({ ...prev, minTotalFloors: undefined, maxTotalFloors: undefined }),
    });
  }

  if (typeof f.maxUnitsPerFloor === "number") {
    chips.push({
      id: "maxUnitsPerFloor",
      label:
        f.maxUnitsPerFloor === 1
          ? "تک‌واحدی"
          : `حداکثر ${toPersianDigits(f.maxUnitsPerFloor)} واحد در طبقه`,
      clear: (prev) => ({ ...prev, maxUnitsPerFloor: undefined }),
    });
  }

  if (typeof f.minFrontageMeters === "number" || typeof f.maxFrontageMeters === "number") {
    chips.push({
      id: "frontage",
      label: `بر: ${formatCompactRangeNum(f.minFrontageMeters, f.maxFrontageMeters, "م")}`,
      clear: (prev) => ({ ...prev, minFrontageMeters: undefined, maxFrontageMeters: undefined }),
    });
  }

  if (typeof f.minStreetWidth === "number" || typeof f.maxStreetWidth === "number") {
    chips.push({
      id: "streetWidth",
      label: `گذر: ${formatCompactRangeNum(f.minStreetWidth, f.maxStreetWidth, "م")}`,
      clear: (prev) => ({ ...prev, minStreetWidth: undefined, maxStreetWidth: undefined }),
    });
  }

  if (f.onlyVerified) {
    chips.push({
      id: "onlyVerified",
      label: "کارشناسی‌شده",
      clear: (prev) => ({ ...prev, onlyVerified: undefined }),
    });
  }
  if (f.onlyVirtualTour) {
    chips.push({
      id: "onlyVirtualTour",
      label: "تور ۳۶۰°",
      clear: (prev) => ({ ...prev, onlyVirtualTour: undefined }),
    });
  }
  if (f.onlyWithVideo) {
    chips.push({
      id: "onlyWithVideo",
      label: "ویدیودار",
      clear: (prev) => ({ ...prev, onlyWithVideo: undefined }),
    });
  }
  if (f.onlyWithPhotos) {
    chips.push({
      id: "onlyWithPhotos",
      label: "عکس‌دار",
      clear: (prev) => ({ ...prev, onlyWithPhotos: undefined }),
    });
  }
  if (f.publisherType && f.publisherType !== "all") {
    const label = PUBLISHER_TYPE_OPTIONS.find((o) => o.value === f.publisherType)?.label;
    if (label) {
      chips.push({
        id: "publisherType",
        label,
        clear: (prev) => ({ ...prev, publisherType: undefined }),
      });
    }
  }
  if (f.locationVisibility && f.locationVisibility !== "all") {
    const label = LOCATION_VISIBILITY_OPTIONS.find((o) => o.value === f.locationVisibility)?.label;
    if (label) {
      chips.push({
        id: "locationVisibility",
        label,
        clear: (prev) => ({ ...prev, locationVisibility: undefined }),
      });
    }
  }
  if (f.contactPreference && f.contactPreference !== "all") {
    const label = CONTACT_PREFERENCE_OPTIONS.find((o) => o.value === f.contactPreference)?.label;
    if (label) {
      chips.push({
        id: "contactPreference",
        label,
        clear: (prev) => ({ ...prev, contactPreference: undefined }),
      });
    }
  }

  for (const key of f.amenities || []) {
    const label = AMENITY_ITEMS.find((a) => a.key === key)?.label || key;
    chips.push({
      id: `amenity-${key}`,
      label,
      clear: (prev) => {
        const next = (prev.amenities || []).filter((k) => k !== key);
        return { ...prev, amenities: next.length > 0 ? next : undefined };
      },
    });
  }

  for (const v of f.deedStatuses || []) {
    chips.push({
      id: `deed-${v}`,
      label: v,
      clear: (prev) => {
        const next = (prev.deedStatuses || []).filter((x) => x !== v);
        return { ...prev, deedStatuses: next.length > 0 ? next : undefined };
      },
    });
  }
  for (const v of f.orientations || []) {
    chips.push({
      id: `orient-${v}`,
      label: `جهت: ${v}`,
      clear: (prev) => {
        const next = (prev.orientations || []).filter((x) => x !== v);
        return { ...prev, orientations: next.length > 0 ? next : undefined };
      },
    });
  }
  for (const v of f.coolingSystems || []) {
    chips.push({
      id: `cool-${v}`,
      label: v,
      clear: (prev) => {
        const next = (prev.coolingSystems || []).filter((x) => x !== v);
        return { ...prev, coolingSystems: next.length > 0 ? next : undefined };
      },
    });
  }
  for (const v of f.heatingSystems || []) {
    chips.push({
      id: `heat-${v}`,
      label: v,
      clear: (prev) => {
        const next = (prev.heatingSystems || []).filter((x) => x !== v);
        return { ...prev, heatingSystems: next.length > 0 ? next : undefined };
      },
    });
  }
  for (const v of f.floorings || []) {
    chips.push({
      id: `flooring-${v}`,
      label: `کف: ${v}`,
      clear: (prev) => {
        const next = (prev.floorings || []).filter((x) => x !== v);
        return { ...prev, floorings: next.length > 0 ? next : undefined };
      },
    });
  }
  for (const v of f.barterTargetAssets || []) {
    const label = BARTER_TARGET_OPTIONS.find((o) => o.value === v)?.label || v;
    chips.push({
      id: `barter-${v}`,
      label: `تهاتر با ${label}`,
      clear: (prev) => {
        const next = (prev.barterTargetAssets || []).filter((x) => x !== v);
        return { ...prev, barterTargetAssets: next.length > 0 ? next : undefined };
      },
    });
  }
  if (f.onlyDirectSwap) {
    chips.push({
      id: "onlyDirectSwap",
      label: "تهاتر مستقیم",
      clear: (prev) => ({ ...prev, onlyDirectSwap: undefined }),
    });
  }

  if (typeof f.minOwnerSharePercent === "number" || typeof f.maxOwnerSharePercent === "number") {
    chips.push({
      id: "ownerShare",
      label: `سهم مالک: ${formatCompactRangeNum(f.minOwnerSharePercent, f.maxOwnerSharePercent, "٪")}`,
      clear: (prev) => ({
        ...prev,
        minOwnerSharePercent: undefined,
        maxOwnerSharePercent: undefined,
      }),
    });
  }
  if (typeof f.minBelaAvaz === "number" || typeof f.maxBelaAvaz === "number") {
    chips.push({
      id: "belaAvaz",
      label: `بلاعوض: ${formatCompactRangeTomans(f.minBelaAvaz, f.maxBelaAvaz)}`,
      clear: (prev) => ({ ...prev, minBelaAvaz: undefined, maxBelaAvaz: undefined }),
    });
  }
  if (typeof f.minNetAreaMeters === "number" || typeof f.maxNetAreaMeters === "number") {
    chips.push({
      id: "netArea",
      label: `خالص زمین: ${formatCompactRangeNum(f.minNetAreaMeters, f.maxNetAreaMeters, "م")}`,
      clear: (prev) => ({ ...prev, minNetAreaMeters: undefined, maxNetAreaMeters: undefined }),
    });
  }
  if (typeof f.minPermittedFloors === "number") {
    chips.push({
      id: "minPermittedFloors",
      label: `حداقل ${toPersianDigits(f.minPermittedFloors)} طبقه مجاز`,
      clear: (prev) => ({ ...prev, minPermittedFloors: undefined }),
    });
  }
  if (typeof f.maxProjectDurationMonths === "number") {
    chips.push({
      id: "maxProjectDuration",
      label: `ساخت تا ${toPersianDigits(f.maxProjectDurationMonths)} ماه`,
      clear: (prev) => ({ ...prev, maxProjectDurationMonths: undefined }),
    });
  }
  for (const v of f.zoningCodes || []) {
    chips.push({
      id: `zoning-${v}`,
      label: `پهنه ${v}`,
      clear: (prev) => {
        const next = (prev.zoningCodes || []).filter((x) => x !== v);
        return { ...prev, zoningCodes: next.length > 0 ? next : undefined };
      },
    });
  }
  for (const v of f.permitStatuses || []) {
    chips.push({
      id: `permit-${v}`,
      label: v,
      clear: (prev) => {
        const next = (prev.permitStatuses || []).filter((x) => x !== v);
        return { ...prev, permitStatuses: next.length > 0 ? next : undefined };
      },
    });
  }
  if (f.onlyWornTexture) {
    chips.push({
      id: "onlyWornTexture",
      label: "بافت فرسوده",
      clear: (prev) => ({ ...prev, onlyWornTexture: undefined }),
    });
  }
  if (f.onlyCanAggregate) {
    chips.push({
      id: "onlyCanAggregate",
      label: "قابلیت تجمیع",
      clear: (prev) => ({ ...prev, onlyCanAggregate: undefined }),
    });
  }
  if (f.onlyHasUtmMap) {
    chips.push({
      id: "onlyHasUtmMap",
      label: "نقشه UTM",
      clear: (prev) => ({ ...prev, onlyHasUtmMap: undefined }),
    });
  }
  if (f.onlyHasSoilTest) {
    chips.push({
      id: "onlyHasSoilTest",
      label: "آزمایش خاک",
      clear: (prev) => ({ ...prev, onlyHasSoilTest: undefined }),
    });
  }
  if (f.onlyHasPartnershipDocs) {
    chips.push({
      id: "onlyHasPartnershipDocs",
      label: "دارای مدارک فنی",
      clear: (prev) => ({ ...prev, onlyHasPartnershipDocs: undefined }),
    });
  }
  if (f.onlyFreeDeed) {
    chips.push({
      id: "onlyFreeDeed",
      label: "سند آزاد بدون معارض",
      clear: (prev) => ({ ...prev, onlyFreeDeed: undefined }),
    });
  }
  if (f.plotPositions?.length) {
    chips.push({
      id: "plotPositions",
      label: `${toPersianDigits(f.plotPositions.length)} موقعیت قطعه`,
      clear: (prev) => ({ ...prev, plotPositions: undefined }),
    });
  }
  if (f.landShapes?.length) {
    chips.push({
      id: "landShapes",
      label: `${toPersianDigits(f.landShapes.length)} شکل زمین`,
      clear: (prev) => ({ ...prev, landShapes: undefined }),
    });
  }
  if (f.landSlopes?.length) {
    chips.push({
      id: "landSlopes",
      label: `${toPersianDigits(f.landSlopes.length)} شیب زمین`,
      clear: (prev) => ({ ...prev, landSlopes: undefined }),
    });
  }
  if (f.occupancyStatuses?.length) {
    chips.push({
      id: "occupancyStatuses",
      label: `${toPersianDigits(f.occupancyStatuses.length)} وضعیت سکونت`,
      clear: (prev) => ({ ...prev, occupancyStatuses: undefined }),
    });
  }
  if (f.inheritanceStatuses?.length) {
    chips.push({
      id: "inheritanceStatuses",
      label: `${toPersianDigits(f.inheritanceStatuses.length)} وضعیت وراثت`,
      clear: (prev) => ({ ...prev, inheritanceStatuses: undefined }),
    });
  }
  if (f.requiredUtilities?.length) {
    chips.push({
      id: "requiredUtilities",
      label: `${toPersianDigits(f.requiredUtilities.length)} انشعاب`,
      clear: (prev) => ({ ...prev, requiredUtilities: undefined }),
    });
  }

  return chips;
}

/**
 * Strips empty arrays/undefined so saved searches & URL payloads stay tiny and clean.
 */
export function compactUniversalFilter(
  f: UniversalPropertyFilter
): UniversalPropertyFilter {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) {
      if (v.length > 0) out[k] = v;
      continue;
    }
    if (v === false) continue;
    out[k] = v;
  }
  return out as UniversalPropertyFilter;
}
