import { TEHRAN_DISTRICTS_DATA } from "@/data/tehranDistricts";
import {
  type FilterableUniversalProperty,
  type UniversalPropertyFilter,
  compactUniversalFilter,
  countActiveUniversalFilters,
  matchesUniversalPropertyFilter,
} from "@yekhoone/shared";

export type SavedFilterDealType =
  | "all"
  | "sale"
  | "rent"
  | "barter"
  | "partnership"
  | "demand";

export type SavedFilterSortBy =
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

export type AlertChannelId =
  | "in_app"
  | "telegram"
  | "bale"
  | "whatsapp"
  | "eitaa";

export const ALL_ALERT_CHANNEL_IDS: AlertChannelId[] = [
  "in_app",
  "telegram",
  "bale",
  "whatsapp",
  "eitaa"
];

export const DEFAULT_ALERT_CHANNELS: AlertChannelId[] = [
  "in_app",
  "telegram",
  "bale",
  "whatsapp"
];

export const ALERT_CHANNEL_LABELS: Record<AlertChannelId, string> = {
  in_app: "اعلان سایت",
  telegram: "تلگرام",
  bale: "بله",
  whatsapp: "واتساپ",
  eitaa: "ایتا"
};

export interface SavedFilterCriteria extends UniversalPropertyFilter {
  province?: string;
  city?: string;
  municipalDistrict?: number | null;
  district?: string;
  districts?: string[];
  dealType?: SavedFilterDealType;
  propertyType?: string;
  search?: string;
  onlyVirtualTour?: boolean;
  sortBy?: SavedFilterSortBy;
  minMeters?: number;
  maxMeters?: number;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
}

export interface SavedFilterRecord {
  id: string;
  title: string;
  filters: SavedFilterCriteria;
  isAlertEnabled: boolean;
  notifyChannels: AlertChannelId[];
  createdAt: string;
  updatedAt?: string;
  source?: "account" | "local";
}

export interface FilterableProperty extends FilterableUniversalProperty {
  title: string;
  district: string;
  address: string;
  type: string;
  propertyType: string;
  province?: string;
  city?: string;
}

const VALID_DEAL_TYPES = new Set<SavedFilterDealType>([
  "all",
  "sale",
  "rent",
  "barter",
  "partnership",
  "demand"
]);

const VALID_SORT_BY = new Set<SavedFilterSortBy>([
  "algorithmic",
  "newest",
  "price_asc",
  "price_desc",
  "ppm_asc",
  "ppm_desc",
  "meters_desc",
  "meters_asc",
  "age_asc",
  "views_desc"
]);

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toLatinDigits(raw: string): string {
  let out = raw;
  for (let i = 0; i < 10; i++) {
    out = out.replace(new RegExp(PERSIAN_DIGITS[i], "g"), String(i));
    out = out.replace(new RegExp(ARABIC_DIGITS[i], "g"), String(i));
  }
  return out;
}

export function toPersianDigits(val: number | string): string {
  return String(val).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

/**
 * Normalizes Persian location/neighborhood text for forgiving matching:
 * Arabic ي/ك -> Persian ی/ک, strips ZWNJ/tatweel, converts digits to Latin,
 * removes punctuation, collapses spaces, lowercases.
 */
export function normalizePersianLocationText(raw: string): string {
  if (!raw) return "";
  return toLatinDigits(raw)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200d\u200e\u200f\u0640]/g, " ")
    .replace(/[،,؛;!؟?.\-_/\\|()[\]{}«»"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Strips parenthetical aliases from neighborhood labels, e.g.
 * "صادقیه (آریاشهر شمالی)" -> "صادقیه"
 */
export function stripParenthetical(name: string): string {
  if (!name) return "";
  return name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

function isWildcardValue(val?: string | null): boolean {
  if (!val) return true;
  const norm = normalizePersianLocationText(val);
  return (
    !norm ||
    norm === "all" ||
    norm === "همه" ||
    norm.startsWith("همه محله") ||
    norm.startsWith("همه دسته") ||
    norm.startsWith("کل ") ||
    norm === "ایران"
  );
}

export function matchesSingleNeighborhood(
  propertyDistrict: string,
  selectedName: string
): boolean {
  const normProp = normalizePersianLocationText(propertyDistrict);
  const normSel = normalizePersianLocationText(selectedName);
  if (!normProp || !normSel) return false;
  if (normProp === normSel) return true;

  const baseProp = normalizePersianLocationText(stripParenthetical(propertyDistrict));
  const baseSel = normalizePersianLocationText(stripParenthetical(selectedName));
  if (baseProp && baseSel && baseProp === baseSel) return true;

  // Clean containment for base names of reasonable length (avoid false positives on 1-2 char tokens)
  if (baseSel.length >= 3 && (normProp.includes(baseSel) || baseProp.includes(baseSel))) {
    return true;
  }
  if (baseProp.length >= 3 && (normSel.includes(baseProp) || baseSel.includes(baseProp))) {
    return true;
  }

  return false;
}

export function matchesNeighborhoodFilter(
  propertyDistrict: string,
  selectedDistricts: string[],
  selectedMunicipalDistrict: number | null,
  city: string
): boolean {
  const cleanedSelected = selectedDistricts.filter((d) => !isWildcardValue(d));
  if (cleanedSelected.length > 0) {
    return cleanedSelected.some((sel) => matchesSingleNeighborhood(propertyDistrict, sel));
  }

  if (
    typeof selectedMunicipalDistrict === "number" &&
    selectedMunicipalDistrict >= 1 &&
    selectedMunicipalDistrict <= 22 &&
    normalizePersianLocationText(city) === normalizePersianLocationText("تهران")
  ) {
    const dist = TEHRAN_DISTRICTS_DATA.find((d) => d.number === selectedMunicipalDistrict);
    if (!dist) return true;

    const normProp = normalizePersianLocationText(propertyDistrict);
    if (
      normProp.includes(`منطقه ${selectedMunicipalDistrict} `) ||
      normProp === `منطقه ${selectedMunicipalDistrict}` ||
      new RegExp(`منطقه\\s*${selectedMunicipalDistrict}(?!\\d)`).test(normProp)
    ) {
      return true;
    }

    return dist.neighborhoods.some((nb) => matchesSingleNeighborhood(propertyDistrict, nb));
  }

  return true;
}

function parseMunicipalDistrictValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 22) {
    return raw;
  }
  if (typeof raw === "string") {
    const lat = toLatinDigits(raw).trim();
    const numMatch = lat.match(/^(?:منطقه\s*)?(\d{1,2})$/);
    if (numMatch) {
      const n = Number(numMatch[1]);
      if (Number.isInteger(n) && n >= 1 && n <= 22) return n;
    }
  }
  return null;
}

function parseDealTypeValue(raw: unknown): SavedFilterDealType {
  if (typeof raw !== "string") return "all";
  const norm = raw.trim().toLowerCase();
  if (norm === "buy" || norm === "sale") return "sale";
  if (VALID_DEAL_TYPES.has(norm as SavedFilterDealType)) {
    return norm as SavedFilterDealType;
  }
  return "all";
}

function parseSortByValue(raw: unknown): SavedFilterSortBy {
  if (typeof raw !== "string") return "algorithmic";
  const norm = raw.trim();
  if (VALID_SORT_BY.has(norm as SavedFilterSortBy)) {
    return norm as SavedFilterSortBy;
  }
  return "algorithmic";
}

export function sanitizeAlertChannels(raw: unknown): AlertChannelId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_ALERT_CHANNELS];
  const validSet = new Set<string>(ALL_ALERT_CHANNEL_IDS);
  return Array.from(
    new Set(raw.map((c) => String(c).toLowerCase()).filter((c) => validSet.has(c)))
  ) as AlertChannelId[];
}

function dedupeStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed || isWildcardValue(trimmed)) continue;
    const key = normalizePersianLocationText(trimmed);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

export function normalizeSavedFilterCriteria(raw: unknown): SavedFilterCriteria {
  if (!raw || typeof raw !== "object") {
    return {
      dealType: "all",
      propertyType: "همه",
      districts: [],
      municipalDistrict: null,
      search: "",
      onlyVirtualTour: false,
      sortBy: "algorithmic"
    };
  }

  const obj = raw as Record<string, unknown>;

  const province = typeof obj.province === "string" && obj.province.trim() ? obj.province.trim() : undefined;
  const city = typeof obj.city === "string" && obj.city.trim() ? obj.city.trim() : undefined;

  let municipalDistrict = parseMunicipalDistrictValue(obj.municipalDistrict);
  const rawDistricts: string[] = [];

  if (Array.isArray(obj.districts)) {
    for (const entry of obj.districts) {
      if (typeof entry === "string") rawDistricts.push(entry);
    }
  }

  if (typeof obj.district === "string" && !isWildcardValue(obj.district)) {
    const maybeMun = parseMunicipalDistrictValue(obj.district);
    if (maybeMun && obj.district.trim().startsWith("منطقه") && !municipalDistrict) {
      municipalDistrict = maybeMun;
    } else {
      rawDistricts.push(obj.district);
    }
  }

  const districts = dedupeStrings(rawDistricts);
  // If explicit neighborhoods are selected, they take precedence over a broad municipal district selection
  if (districts.length > 0) {
    municipalDistrict = null;
  }

  const dealType = parseDealTypeValue(obj.dealType ?? obj.type);

  const rawPropType = obj.propertyType ?? obj.category;
  const propertyType =
    typeof rawPropType === "string" && rawPropType.trim() && !isWildcardValue(rawPropType)
      ? rawPropType.trim()
      : "همه";

  const rawSearch = obj.search ?? obj.q ?? obj.query;
  const search = typeof rawSearch === "string" ? rawSearch.trim() : "";

  const onlyVirtualTour = Boolean(
    obj.onlyVirtualTour === true ||
      obj.onlyVirtualTour === "true" ||
      obj.virtualTour === true ||
      obj.virtualTour === "true"
  );
  const sortBy = parseSortByValue(obj.sortBy);

  const toOptionalNumber = (v: unknown): number | undefined => {
    if (v === null || v === undefined || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  const toOptionalStringArray = (v: unknown): string[] | undefined => {
    if (!Array.isArray(v)) return undefined;
    const arr = v.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
    return arr.length > 0 ? Array.from(new Set(arr)) : undefined;
  };

  const numKeys = [
    "minMeters",
    "maxMeters",
    "minPrice",
    "maxPrice",
    "minPricePerMeter",
    "maxPricePerMeter",
    "minDeposit",
    "maxDeposit",
    "minRent",
    "maxRent",
    "minBedrooms",
    "maxBedrooms",
    "minAge",
    "maxAge",
    "minFloor",
    "maxFloor",
    "minTotalFloors",
    "maxTotalFloors",
    "maxUnitsPerFloor",
    "minFrontageMeters",
    "maxFrontageMeters",
    "minStreetWidth",
    "maxStreetWidth",
    "minOwnerSharePercent",
    "maxOwnerSharePercent",
    "minBelaAvaz",
    "maxBelaAvaz",
    "minNetAreaMeters",
    "maxNetAreaMeters",
    "minPermittedFloors",
    "maxProjectDurationMonths",
  ] as const;

  const boolKeys = [
    "onlyFullMortgage",
    "onlyVerified",
    "onlyWithVideo",
    "onlyWithPhotos",
    "onlyDirectSwap",
    "onlyWornTexture",
    "onlyCanAggregate",
    "onlyHasUtmMap",
    "onlyHasSoilTest",
    "onlyHasPartnershipDocs",
    "onlyFreeDeed",
  ] as const;

  const strArrayKeys = [
    "dealTypes",
    "propertyTypes",
    "deedStatuses",
    "orientations",
    "coolingSystems",
    "heatingSystems",
    "floorings",
    "amenities",
    "barterTargetAssets",
    "zoningCodes",
    "permitStatuses",
    "plotPositions",
    "landShapes",
    "landSlopes",
    "occupancyStatuses",
    "inheritanceStatuses",
    "requiredUtilities",
  ] as const;

  const extra: Record<string, unknown> = {};
  for (const k of numKeys) {
    const val = toOptionalNumber(obj[k]);
    if (val !== undefined) extra[k] = val;
  }
  for (const k of boolKeys) {
    if (obj[k] === true || obj[k] === "true") extra[k] = true;
  }
  for (const k of strArrayKeys) {
    const arr = toOptionalStringArray(obj[k]);
    if (arr) extra[k] = arr;
  }
  if (typeof obj.postKind === "string" && obj.postKind !== "all") extra.postKind = obj.postKind;
  if (typeof obj.postedWithin === "string" && obj.postedWithin !== "all") extra.postedWithin = obj.postedWithin;
  if (typeof obj.publisherType === "string" && obj.publisherType !== "all") extra.publisherType = obj.publisherType;
  if (typeof obj.locationVisibility === "string" && obj.locationVisibility !== "all") extra.locationVisibility = obj.locationVisibility;
  if (typeof obj.contactPreference === "string" && obj.contactPreference !== "all") extra.contactPreference = obj.contactPreference;

  return {
    ...(province ? { province } : {}),
    ...(city ? { city } : {}),
    municipalDistrict: municipalDistrict ?? null,
    ...(districts.length === 1
      ? { district: districts[0] }
      : municipalDistrict
      ? { district: `منطقه ${municipalDistrict}` }
      : { district: "همه" }),
    districts,
    dealType,
    propertyType,
    search,
    onlyVirtualTour,
    sortBy,
    ...(extra as Partial<SavedFilterCriteria>),
  };
}

export function serializeCriteriaForStorage(criteria: SavedFilterCriteria): Record<string, unknown> {
  const norm = normalizeSavedFilterCriteria(criteria);
  const districts = norm.districts || [];
  const municipalDistrict = norm.municipalDistrict ?? null;

  const payload: Record<string, unknown> = {
    ...compactUniversalFilter(norm),
    dealType: norm.dealType || "all",
    propertyType: norm.propertyType || "همه",
    district:
      districts.length > 0
        ? districts[0]
        : municipalDistrict
        ? `منطقه ${municipalDistrict}`
        : "همه",
    districts,
    municipalDistrict,
    search: norm.search || "",
    onlyVirtualTour: Boolean(norm.onlyVirtualTour),
    sortBy: norm.sortBy || "algorithmic"
  };

  if (norm.province) payload.province = norm.province;
  if (norm.city) payload.city = norm.city;

  return payload;
}

export function areFilterCriteriaEqual(
  a: SavedFilterCriteria,
  b: SavedFilterCriteria
): boolean {
  const na = normalizeSavedFilterCriteria(a);
  const nb = normalizeSavedFilterCriteria(b);

  if ((na.dealType || "all") !== (nb.dealType || "all")) return false;
  if (
    normalizePersianLocationText(na.propertyType || "همه") !==
    normalizePersianLocationText(nb.propertyType || "همه")
  ) {
    return false;
  }
  if (Boolean(na.onlyVirtualTour) !== Boolean(nb.onlyVirtualTour)) return false;
  if (
    normalizePersianLocationText(na.search || "") !==
    normalizePersianLocationText(nb.search || "")
  ) {
    return false;
  }
  if ((na.municipalDistrict ?? null) !== (nb.municipalDistrict ?? null)) return false;

  if (na.city && nb.city && normalizePersianLocationText(na.city) !== normalizePersianLocationText(nb.city)) {
    return false;
  }
  if (
    na.province &&
    nb.province &&
    normalizePersianLocationText(na.province) !== normalizePersianLocationText(nb.province)
  ) {
    return false;
  }

  const da = (na.districts || []).map(normalizePersianLocationText).sort();
  const db = (nb.districts || []).map(normalizePersianLocationText).sort();
  if (da.length !== db.length) return false;
  for (let i = 0; i < da.length; i++) {
    if (da[i] !== db[i]) return false;
  }

  if ((na.sortBy || "algorithmic") !== (nb.sortBy || "algorithmic")) return false;

  const stripBase = (obj: SavedFilterCriteria) => {
    const rest = { ...compactUniversalFilter(obj) } as Record<string, unknown>;
    delete rest.province;
    delete rest.city;
    delete rest.district;
    delete rest.districts;
    delete rest.municipalDistrict;
    delete rest.dealType;
    delete rest.propertyType;
    delete rest.search;
    delete rest.onlyVirtualTour;
    delete rest.sortBy;
    return JSON.stringify(rest, Object.keys(rest).sort());
  };

  if (stripBase(na) !== stripBase(nb)) return false;

  return true;
}

export function hasActiveFilterCriteria(criteria: SavedFilterCriteria): boolean {
  const n = normalizeSavedFilterCriteria(criteria);
  return countActiveUniversalFilters(n) > 0;
}

export function getDealTypeLabel(dealType?: SavedFilterDealType | string): string {
  switch (dealType) {
    case "sale":
    case "buy":
      return "خرید و فروش";
    case "rent":
      return "رهن و اجاره";
    case "barter":
      return "تهاتر";
    case "partnership":
      return "مشارکت در ساخت";
    case "demand":
      return "درخواست متقاضی";
    default:
      return "همه معاملات";
  }
}

export function getSortByLabel(sortBy?: SavedFilterSortBy | string): string {
  switch (sortBy) {
    case "newest":
      return "جدیدترین‌ها";
    case "price_asc":
      return "ارزان‌ترین";
    case "price_desc":
      return "گران‌ترین";
    case "ppm_asc":
      return "ارزان‌ترین قیمت متری";
    case "ppm_desc":
      return "گران‌ترین قیمت متری";
    case "meters_desc":
      return "بیشترین متراژ";
    case "meters_asc":
      return "کمترین متراژ";
    case "age_asc":
      return "نوسازترین";
    case "views_desc":
      return "پربازدیدترین";
    default:
      return "عدالت شایسته‌محور";
  }
}

export function buildSavedFilterTitle(
  criteria: SavedFilterCriteria,
  fallbackCity?: string
): string {
  const n = normalizeSavedFilterCriteria(criteria);
  const parts: string[] = [];

  if (n.dealType && n.dealType !== "all") {
    parts.push(getDealTypeLabel(n.dealType));
  }
  if (n.propertyType && n.propertyType !== "همه") {
    parts.push(n.propertyType);
  }

  const cityLabel = n.city || fallbackCity || "تهران";
  if (n.districts && n.districts.length > 0) {
    if (n.districts.length === 1) {
      parts.push(n.districts[0]);
    } else if (n.districts.length === 2) {
      parts.push(`${n.districts[0]}، ${n.districts[1]}`);
    } else {
      parts.push(`${n.districts[0]} و ${toPersianDigits(n.districts.length - 1)} محله دیگر`);
    }
  } else if (n.municipalDistrict) {
    parts.push(`منطقه ${toPersianDigits(n.municipalDistrict)} ${cityLabel}`);
  } else if (cityLabel) {
    parts.push(`کل ${cityLabel}`);
  }

  if (n.onlyVirtualTour) {
    parts.push("تور ۳۶۰°");
  }
  if (n.search && n.search.trim()) {
    const shortQ = n.search.trim().slice(0, 24);
    parts.push(`«${shortQ}»`);
  }

  const title = parts.join(" • ");
  return title ? title.slice(0, 120) : `جستجوی املاک ${cityLabel}`;
}

export function getLocationHeadingLabel(
  activeCity: string,
  selectedDistricts: string[],
  selectedMunicipalDistrict: number | null
): string {
  const clean = selectedDistricts.filter((d) => !isWildcardValue(d));
  if (clean.length === 1) {
    return clean[0];
  }
  if (clean.length === 2) {
    return `${clean[0]} و ${clean[1]}`;
  }
  if (clean.length > 2) {
    return `${clean[0]}، ${clean[1]} و ${toPersianDigits(clean.length - 2)} محله دیگر`;
  }
  if (
    typeof selectedMunicipalDistrict === "number" &&
    selectedMunicipalDistrict >= 1 &&
    selectedMunicipalDistrict <= 22
  ) {
    return `منطقه ${toPersianDigits(selectedMunicipalDistrict)} ${activeCity}`;
  }
  return `کل ${activeCity}`;
}

export function filterPropertiesByCriteria<T extends FilterableProperty>(
  properties: T[],
  criteria: SavedFilterCriteria,
  activeCity: string
): T[] {
  const n = normalizeSavedFilterCriteria(criteria);
  const districts = n.districts || [];
  const municipalDistrict = n.municipalDistrict ?? null;

  return properties.filter((item) => {
    if (!matchesNeighborhoodFilter(item.district, districts, municipalDistrict, activeCity)) {
      return false;
    }
    return matchesUniversalPropertyFilter(item, n);
  });
}

export function serializeCriteriaToUrlParams(
  criteria: SavedFilterCriteria
): URLSearchParams {
  const n = normalizeSavedFilterCriteria(criteria);
  const params = new URLSearchParams();

  if (n.province) params.set("province", n.province);
  if (n.city) params.set("city", n.city);
  if (n.dealType && n.dealType !== "all") params.set("dealType", n.dealType);
  if (n.propertyType && n.propertyType !== "همه") params.set("propertyType", n.propertyType);

  if (n.districts && n.districts.length > 0) {
    params.set("districts", n.districts.join(","));
  } else if (n.municipalDistrict) {
    params.set("municipalDistrict", String(n.municipalDistrict));
  }

  if (n.search && n.search.trim()) params.set("search", n.search.trim());
  if (n.onlyVirtualTour) params.set("virtualTour", "true");
  if (n.sortBy && n.sortBy !== "algorithmic") params.set("sortBy", n.sortBy);

  const adv = { ...compactUniversalFilter(n) } as Record<string, unknown>;
  delete adv.province;
  delete adv.city;
  delete adv.district;
  delete adv.districts;
  delete adv.municipalDistrict;
  delete adv.dealType;
  delete adv.propertyType;
  delete adv.search;
  delete adv.onlyVirtualTour;
  delete adv.sortBy;
  if (Object.keys(adv).length > 0) {
    params.set("adv", JSON.stringify(adv));
  }

  return params;
}

export function parseCriteriaFromUrlParams(
  params: URLSearchParams
): SavedFilterCriteria {
  let raw: Record<string, unknown> = {};

  const advParam = params.get("adv");
  if (advParam) {
    try {
      const parsed = JSON.parse(advParam);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        raw = { ...(parsed as Record<string, unknown>) };
      }
    } catch {
      // ignore malformed adv json
    }
  }

  const province = params.get("province");
  const city = params.get("city");
  const dealType = params.get("dealType") || params.get("type");
  const propertyType = params.get("propertyType") || params.get("category");
  const districtsParam = params.get("districts");
  const districtParam = params.get("district");
  const municipalDistrictParam = params.get("municipalDistrict");
  const search = params.get("search") || params.get("q");
  const virtualTour = params.get("virtualTour");
  const sortBy = params.get("sortBy");

  if (province) raw.province = province;
  if (city) raw.city = city;
  if (dealType) raw.dealType = dealType;
  if (propertyType) raw.propertyType = propertyType;
  if (districtsParam) {
    raw.districts = districtsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (districtParam) raw.district = districtParam;
  if (municipalDistrictParam) raw.municipalDistrict = municipalDistrictParam;
  if (search) raw.search = search;
  if (virtualTour === "true") raw.onlyVirtualTour = true;
  if (sortBy) raw.sortBy = sortBy;

  return normalizeSavedFilterCriteria(raw);
}

export const GUEST_SAVED_FILTERS_KEY = "yekhoone_guest_saved_filters_v1";

export function loadGuestSavedFilters(): SavedFilterRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_SAVED_FILTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === "object" && typeof item.id === "string")
      .map((item) => ({
        id: String(item.id),
        title: typeof item.title === "string" && item.title.trim() ? item.title.trim() : "فیلتر ذخیره‌شده",
        filters: normalizeSavedFilterCriteria(item.filters),
        isAlertEnabled: false,
        notifyChannels: [] as AlertChannelId[],
        createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString(),
        updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : undefined,
        source: "local" as const
      }));
  } catch {
    return [];
  }
}

export function saveGuestSavedFilters(items: SavedFilterRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_SAVED_FILTERS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}
