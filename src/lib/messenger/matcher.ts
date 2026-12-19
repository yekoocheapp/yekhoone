import { TEHRAN_DISTRICTS_DATA } from "@/data/tehranDistricts";
import {
  normalizePersianText,
  parseStringArray,
  parseTomansNumber,
  toLatinDigits
} from "./formatter";
import type { ParsedSavedSearchFilters, PropertyAlertSubject } from "./types";

function stripParenthetical(name: string): string {
  return name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

function isWildcard(value?: string | null): boolean {
  if (!value) return true;
  const norm = normalizePersianText(value);
  return (
    !norm ||
    norm === "all" ||
    norm === "همه" ||
    norm.startsWith("همه محله") ||
    norm.startsWith("همه دسته") ||
    norm === "ایران"
  );
}

export function parseSavedSearchFilters(
  raw: string | Record<string, unknown> | null | undefined
): ParsedSavedSearchFilters {
  if (!raw) return {};
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") obj = parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  } else if (typeof raw === "object") {
    obj = raw;
  }

  const num = (v: unknown): number | undefined => {
    if (v === null || v === undefined || v === "") return undefined;
    const n = typeof v === "number" ? v : parseTomansNumber(String(v));
    return n !== null && Number.isFinite(n) ? n : undefined;
  };

  const str = (v: unknown): string | undefined => {
    if (typeof v !== "string") return undefined;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };

  const districts = Array.isArray(obj.districts)
    ? obj.districts
        .map((d) => (typeof d === "string" ? d.trim() : ""))
        .filter((d) => d.length > 0 && !isWildcard(d))
    : undefined;

  const rawMun = obj.municipalDistrict;
  let municipalDistrict: number | undefined;
  if (typeof rawMun === "number" && Number.isInteger(rawMun) && rawMun >= 1 && rawMun <= 22) {
    municipalDistrict = rawMun;
  } else if (typeof rawMun === "string" && rawMun.trim()) {
    const parsedMun = Number(toLatinDigits(rawMun).replace(/[^\d]/g, ""));
    if (Number.isInteger(parsedMun) && parsedMun >= 1 && parsedMun <= 22) {
      municipalDistrict = parsedMun;
    }
  }

  return {
    province: str(obj.province),
    city: str(obj.city),
    district: str(obj.district),
    ...(districts && districts.length > 0 ? { districts } : {}),
    ...(municipalDistrict !== undefined ? { municipalDistrict } : {}),
    dealType: str(obj.dealType || obj.type),
    propertyType: str(obj.propertyType || obj.category),
    search: str(obj.search || obj.query || obj.q),
    minMeters: num(obj.minMeters),
    maxMeters: num(obj.maxMeters),
    minPrice: num(obj.minPrice),
    maxPrice: num(obj.maxPrice),
    minBedrooms: num(obj.minBedrooms),
    onlyVirtualTour: Boolean(obj.onlyVirtualTour || obj.virtualTour === true || obj.virtualTour === "true"),
    postKind: str(obj.postKind)
  };
}

function matchesDealType(property: PropertyAlertSubject, dealType?: string): boolean {
  if (isWildcard(dealType)) return true;
  const norm = normalizePersianText(dealType);
  if (norm === "buy" || norm === "sale" || norm === "خرید" || norm === "فروش") {
    return (
      property.postKind !== "buyer_request" &&
      (property.type === "sale" || property.type === "buy")
    );
  }
  if (norm === "rent" || norm === "رهن" || norm === "اجاره" || norm === "رهن و اجاره") {
    return property.postKind !== "buyer_request" && property.type === "rent";
  }
  if (norm === "barter" || norm === "تهاتر" || norm === "معاوضه") {
    return property.type === "barter" || Boolean(property.isBarter);
  }
  if (norm === "partnership" || norm === "مشارکت" || norm === "مشارکت در ساخت") {
    return property.type === "partnership" || Boolean(property.isPartnership);
  }
  if (norm === "demand" || norm === "buyer_request" || norm === "درخواست") {
    return property.postKind === "buyer_request";
  }
  return normalizePersianText(property.type) === norm;
}

export function doesPropertyMatchSearch(
  property: PropertyAlertSubject,
  filters: ParsedSavedSearchFilters
): boolean {
  // 1. Province check
  if (!isWildcard(filters.province)) {
    const targetProvince = normalizePersianText(filters.province);
    const propProvince = normalizePersianText(property.province);
    if (propProvince && !propProvince.includes(targetProvince) && !targetProvince.includes(propProvince)) {
      return false;
    }
  }

  // 2. City check
  if (!isWildcard(filters.city)) {
    const targetCity = normalizePersianText(filters.city);
    const propCity = normalizePersianText(property.city);
    if (propCity && !propCity.includes(targetCity) && !targetCity.includes(propCity)) {
      return false;
    }
  }

  // Build searchable corpus for fuzzy district & keyword matching
  const tags = parseStringArray(property.tags).join(" ");
  const locationCorpus = normalizePersianText(
    `${property.district} ${property.address} ${property.title} ${tags}`
  );
  const fullCorpus = normalizePersianText(
    `${property.title} ${property.province} ${property.city} ${property.district} ${property.address} ${property.propertyType} ${property.description || ""} ${tags}`
  );

  // 3. District / neighborhood check (supports multi-select districts, Tehran municipalDistrict, and token-aware fuzzy match)
  const matchesDistrictTarget = (target: string): boolean => {
    const normDistrict = normalizePersianText(target);
    if (!normDistrict) return true;
    if (locationCorpus.includes(normDistrict)) return true;

    const baseDistrict = normalizePersianText(stripParenthetical(target));
    if (baseDistrict && baseDistrict.length >= 2 && locationCorpus.includes(baseDistrict)) {
      return true;
    }

    const tokens = (baseDistrict || normDistrict).split(" ").filter((t) => t.length >= 2);
    return tokens.length > 0 && tokens.every((tok) => locationCorpus.includes(tok));
  };

  if (filters.districts && filters.districts.length > 0) {
    const matchedAny = filters.districts.some(matchesDistrictTarget);
    if (!matchedAny) return false;
  } else if (filters.municipalDistrict) {
    const distInfo = TEHRAN_DISTRICTS_DATA.find((d) => d.number === filters.municipalDistrict);
    const munPattern = new RegExp(`منطقه\\s*${filters.municipalDistrict}(?!\\d)`);
    const matchesMunLabel = munPattern.test(locationCorpus);
    const matchesAnyNb = distInfo
      ? distInfo.neighborhoods.some(matchesDistrictTarget)
      : false;
    if (!matchesMunLabel && !matchesAnyNb) return false;
  } else if (!isWildcard(filters.district)) {
    if (!matchesDistrictTarget(filters.district!)) return false;
  }

  // 4. Deal type check
  if (!matchesDealType(property, filters.dealType)) {
    return false;
  }

  // 5. Property type check
  if (!isWildcard(filters.propertyType)) {
    const normWanted = normalizePersianText(filters.propertyType);
    const normActual = normalizePersianText(property.propertyType);
    if (!normActual.includes(normWanted) && !normWanted.includes(normActual)) {
      return false;
    }
  }

  // 6. Post kind check (if explicitly requested)
  if (filters.postKind && property.postKind && filters.postKind !== property.postKind) {
    return false;
  }

  // 7. Numeric specs
  if (typeof filters.minMeters === "number" && property.meters < filters.minMeters) {
    return false;
  }
  if (typeof filters.maxMeters === "number" && property.meters > filters.maxMeters) {
    return false;
  }
  if (typeof filters.minBedrooms === "number" && property.bedrooms < filters.minBedrooms) {
    return false;
  }

  // 8. Price range (against totalPrice or deposit for rent)
  if (typeof filters.minPrice === "number" || typeof filters.maxPrice === "number") {
    const propPrice =
      property.type === "rent"
        ? parseTomansNumber(property.deposit)
        : parseTomansNumber(property.totalPrice);
    if (propPrice !== null) {
      if (typeof filters.minPrice === "number" && propPrice < filters.minPrice) return false;
      if (typeof filters.maxPrice === "number" && propPrice > filters.maxPrice) return false;
    }
  }

  // 9. Virtual tour
  if (filters.onlyVirtualTour && !property.hasVirtualTour) {
    return false;
  }

  // 10. Free-text keyword search
  if (!isWildcard(filters.search)) {
    const queryTokens = normalizePersianText(filters.search)
      .split(" ")
      .filter((t) => t.length >= 2);
    if (queryTokens.length > 0) {
      const matchedAll = queryTokens.every((tok) => fullCorpus.includes(tok));
      if (!matchedAll) return false;
    }
  }

  return true;
}

const PROPERTY_TYPE_KEYWORDS: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: "آپارتمان", patterns: [/آپارتمان/u, /اپارتمان/u, /واحد/u] },
  { canonical: "ویلایی", patterns: [/ویلایی/u, /ویلا/u, /خانه ویلایی/u] },
  { canonical: "کلنگی", patterns: [/کلنگی/u] },
  { canonical: "زمین", patterns: [/زمین/u] },
  { canonical: "باغ و باغچه", patterns: [/باغچه/u, /باغ/u] },
  { canonical: "تجاری", patterns: [/مغازه/u, /تجاری/u] },
  { canonical: "اداری", patterns: [/اداری/u, /دفتر کار/u] }
];

const DEAL_TYPE_KEYWORDS: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: "partnership", patterns: [/مشارکت\s+در\s+ساخت/u, /مشارکت/u] },
  { canonical: "barter", patterns: [/تهاتر/u, /معاوضه/u] },
  { canonical: "rent", patterns: [/رهن\s+و\s+اجاره/u, /رهن\s+کامل/u, /اجاره/u, /رهن/u] },
  { canonical: "sale", patterns: [/فروشی/u, /فروش/u, /خرید/u] }
];

/**
 * Parses a natural Persian alert query from a bot user, e.g.:
 * "آپارتمان فروشی در سازمان برنامه شمالی بالای 100 متر 2 خواب"
 * into structured SavedSearch filters + clean title.
 */
export function parseNaturalPersianAlertQuery(
  rawText: string,
  defaultCity?: string
): { title: string; filters: ParsedSavedSearchFilters } {
  const cleaned = toLatinDigits(rawText)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .trim();

  const filters: ParsedSavedSearchFilters = {};
  if (defaultCity) filters.city = defaultCity;

  let residual = cleaned;

  // Extract property type
  for (const entry of PROPERTY_TYPE_KEYWORDS) {
    const matched = entry.patterns.find((p) => p.test(residual));
    if (matched) {
      filters.propertyType = entry.canonical;
      residual = residual.replace(matched, " ");
      break;
    }
  }

  // Extract deal type
  for (const entry of DEAL_TYPE_KEYWORDS) {
    const matched = entry.patterns.find((p) => p.test(residual));
    if (matched) {
      filters.dealType = entry.canonical;
      residual = residual.replace(matched, " ");
      break;
    }
  }

  // Extract min meters: "بالای 100 متر" or "حداقل 100 متر" or "100 متری"
  const minMetersMatch = residual.match(/(?:بالای|حداقل|از)\s*(\d+)\s*متر(?:ی)?/u);
  if (minMetersMatch) {
    filters.minMeters = Number(minMetersMatch[1]);
    residual = residual.replace(minMetersMatch[0], " ");
  } else {
    const maxMetersMatch = residual.match(/(?:زیر|حداکثر|تا)\s*(\d+)\s*متر(?:ی)?/u);
    if (maxMetersMatch) {
      filters.maxMeters = Number(maxMetersMatch[1]);
      residual = residual.replace(maxMetersMatch[0], " ");
    }
  }

  // Extract bedrooms: "2 خواب" / "۳ خوابه"
  const bedroomsMatch = residual.match(/(\d+)\s*خواب(?:ه)?/u);
  if (bedroomsMatch) {
    filters.minBedrooms = Number(bedroomsMatch[1]);
    residual = residual.replace(bedroomsMatch[0], " ");
  }

  // Extract max budget: "تا 15 میلیارد" / "زیر 800 میلیون"
  const maxPriceMatch = residual.match(
    /(?:تا|زیر|حداکثر)\s*(\d+(?:\.\d+)?)\s*(میلیارد|میلیون)/u
  );
  if (maxPriceMatch) {
    const parsed = parseTomansNumber(`${maxPriceMatch[1]} ${maxPriceMatch[2]}`);
    if (parsed) filters.maxPrice = parsed;
    residual = residual.replace(maxPriceMatch[0], " ");
  }

  // Remove filler prepositions (Unicode-safe boundaries since JS \b is ASCII-only)
  const fillerWords = new Set([
    "در",
    "توی",
    "حوالی",
    "محدوده",
    "محله",
    "منطقه",
    "نزدیک",
    "اطراف",
    "فقط",
    "با",
    "برای",
    "ملک"
  ]);
  const districtCandidate = residual
    .replace(/[،,؛;!؟?]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 0 && !fillerWords.has(token))
    .join(" ")
    .trim();

  if (districtCandidate.length >= 2) {
    filters.district = districtCandidate;
  }

  const title = cleaned.length > 0 ? cleaned.slice(0, 120) : "گوش‌به‌زنگ هوشمند یه خونه";
  return { title, filters };
}
