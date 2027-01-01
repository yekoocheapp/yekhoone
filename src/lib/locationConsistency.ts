import { ALL_TEHRAN_NEIGHBORHOODS } from "@/data/tehranDistricts";
import { MAJOR_CITY_NEIGHBORHOODS } from "@/data/iranLocations";

/**
 * Comprehensive approximate centers for 75+ major Tehran neighborhoods (0ms offline lookup).
 * Merged from LocationMapPicker's TEHRAN_DISTRICT_CENTERS and /api/geocode/search's index.
 */
export const TEHRAN_NEIGHBORHOOD_CENTERS: Record<string, { lat: number; lng: number }> = {
  // منطقه ۱
  "تجریش": { lat: 35.8065, lng: 51.4307 },
  "نیاوران": { lat: 35.8165, lng: 51.4694 },
  "فرمانیه": { lat: 35.8022, lng: 51.4622 },
  "زعفرانیه": { lat: 35.8065, lng: 51.4168 },
  "ولنجک": { lat: 35.8058, lng: 51.3991 },
  "قیطریه": { lat: 35.7924, lng: 51.4446 },
  "الهیه": { lat: 35.7942, lng: 51.4258 },
  "محمودیه": { lat: 35.7995, lng: 51.4152 },
  "کامرانیه": { lat: 35.8048, lng: 51.4665 },
  "اقدسیه": { lat: 35.7988, lng: 51.4848 },
  "دزاشیب": { lat: 35.8076, lng: 51.4487 },
  "چیذر": { lat: 35.7959, lng: 51.4535 },
  "ازگل": { lat: 35.7957, lng: 51.5011 },
  "مینی‌سیتی": { lat: 35.8012, lng: 51.5191 },
  "اندرزگو": { lat: 35.8005, lng: 51.4525 },
  "کاشانک": { lat: 35.8128, lng: 51.4785 },
  "دارآباد": { lat: 35.8112, lng: 51.4918 },
  "صاحبقرانیه": { lat: 35.8085, lng: 51.4682 },
  "سوهانک": { lat: 35.8035, lng: 51.5315 },
  "اوین": { lat: 35.7946, lng: 51.3915 },
  "درکه": { lat: 35.8068, lng: 51.3842 },
  // منطقه ۲
  "سعادت‌آباد": { lat: 35.7876, lng: 51.3734 },
  "شهرک غرب": { lat: 35.7582, lng: 51.3756 },
  "مرزداران": { lat: 35.7368, lng: 51.3471 },
  "گیشا (کوی نصر)": { lat: 35.7302, lng: 51.3774 },
  "گیشا": { lat: 35.7302, lng: 51.3774 },
  "صادقیه": { lat: 35.7219, lng: 51.3358 },
  "ستارخان": { lat: 35.7161, lng: 51.3638 },
  "شهرآرا": { lat: 35.7215, lng: 51.3712 },
  "طرشت": { lat: 35.7069, lng: 51.3444 },
  "فرحزاد": { lat: 35.7852, lng: 51.3526 },
  "مدیریت": { lat: 35.7744, lng: 51.3742 },
  "بلوار دریا": { lat: 35.7712, lng: 51.3705 },
  "درختی": { lat: 35.7689, lng: 51.3612 },
  // منطقه ۳
  "جردن": { lat: 35.7695, lng: 51.4192 },
  "ونک": { lat: 35.7574, lng: 51.4099 },
  "میرداماد": { lat: 35.7604, lng: 51.4342 },
  "ظفر": { lat: 35.7662, lng: 51.4342 },
  "پاسداران": { lat: 35.7725, lng: 51.4664 },
  "دروس": { lat: 35.7748, lng: 51.4549 },
  "قلهک": { lat: 35.7741, lng: 51.4437 },
  "دولت": { lat: 35.7793, lng: 51.4508 },
  "اختیاریه": { lat: 35.7848, lng: 51.4628 },
  // منطقه ۴
  "تهرانپارس": { lat: 35.7385, lng: 51.5295 },
  "هروی": { lat: 35.7687, lng: 51.4828 },
  "لویزان": { lat: 35.7746, lng: 51.4988 },
  "حکیمیه": { lat: 35.7351, lng: 51.5646 },
  "مجیدیه": { lat: 35.7393, lng: 51.4654 },
  "سیدخندان": { lat: 35.7448, lng: 51.4488 },
  "شمس‌آباد": { lat: 35.7572, lng: 51.4712 },
  "مبارک‌آباد": { lat: 35.7665, lng: 51.4728 },
  "قنات کوثر": { lat: 35.7505, lng: 51.5475 },
  // منطقه ۵
  "پونک": { lat: 35.7641, lng: 51.3318 },
  "جنت‌آباد": { lat: 35.7575, lng: 51.3042 },
  "جنت‌آباد شمالی": { lat: 35.7689, lng: 51.3008 },
  "جنت‌آباد مرکزی": { lat: 35.7568, lng: 51.3016 },
  "جنت‌آباد جنوبی": { lat: 35.7442, lng: 51.3025 },
  "سازمان برنامه شمالی": { lat: 35.7369, lng: 51.2981 },
  "سازمان برنامه جنوبی": { lat: 35.7273, lng: 51.2984 },
  "باغ فیض": { lat: 35.7495, lng: 51.3189 },
  "شهران": { lat: 35.7629, lng: 51.2877 },
  "شهران شمالی": { lat: 35.7675, lng: 51.2872 },
  "شهران جنوبی": { lat: 35.7558, lng: 51.2882 },
  "شهر زیبا": { lat: 35.7444, lng: 51.2827 },
  "بلوار فردوس": { lat: 35.7259, lng: 51.3142 },
  "بلوار فردوس شرق": { lat: 35.7255, lng: 51.3205 },
  "بلوار فردوس غرب": { lat: 35.7258, lng: 51.3038 },
  "اکباتان": { lat: 35.7069, lng: 51.3069 },
  "آیت‌الله کاشانی": { lat: 35.7275, lng: 51.3177 },
  "اباذر": { lat: 35.7295, lng: 51.3248 },
  "کوهسار": { lat: 35.7751, lng: 51.2821 },
  "سردار جنگل": { lat: 35.7579, lng: 51.3275 },
  // منطقه ۶
  "یوسف‌آباد": { lat: 35.7322, lng: 51.4048 },
  "امیرآباد": { lat: 35.7278, lng: 51.3886 },
  "فاطمی": { lat: 35.7192, lng: 51.3999 },
  "ولیعصر": { lat: 35.7117, lng: 51.4071 },
  "کریم‌خان": { lat: 35.7158, lng: 51.4256 },
  // منطقه ۷ و ۸
  "عباس‌آباد": { lat: 35.7272, lng: 51.4309 },
  "سهروردی": { lat: 35.7244, lng: 51.4416 },
  "نارمک": { lat: 35.7317, lng: 51.4912 },
  // منطقه ۹ تا ۱۲
  "میدان آزادی": { lat: 35.6997, lng: 51.3381 },
  "سلسبیل": { lat: 35.6894, lng: 51.3702 },
  "میدان انقلاب": { lat: 35.7011, lng: 51.3912 },
  "منیریه": { lat: 35.6817, lng: 51.3982 },
  "بهارستان": { lat: 35.6869, lng: 51.4308 },
  // منطقه ۱۳ تا ۲۲
  "پیروزی": { lat: 35.6929, lng: 51.4712 },
  "نازی‌آباد": { lat: 35.6438, lng: 51.4046 },
  "شهرری": { lat: 35.5935, lng: 51.4368 },
  "چیتگر": { lat: 35.7478, lng: 51.2095 },
  "شهرک گلستان": { lat: 35.7524, lng: 51.2422 },
  "دهکده المپیک": { lat: 35.7556, lng: 51.2582 },
  "وردآورد": { lat: 35.7365, lng: 51.1489 },
  "تهرانسر": { lat: 35.6968, lng: 51.2584 }
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function normalizeLocationName(input: string): string {
  if (!input) return "";
  return toLatinDigits(String(input))
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ة/g, "ه")
    .replace(/أ|إ|آ/g, "ا")
    .replace(/شهرک\s*قدس\s*\(غرب\)/g, "شهرک غرب")
    .replace(/شهرک\s*قدس/g, "شهرک غرب")
    .replace(/[\u200c\u200f\u064b-\u065f]/g, " ")
    .replace(/[،,؛;:._/\\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function stripParenthetical(name: string): string {
  return String(name || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractParentheticalAlias(name: string): string[] {
  const matches = String(name || "").match(/\(([^)]+)\)/g);
  if (!matches) return [];
  return matches
    .map((m) => m.slice(1, -1).trim())
    .filter((m) => m.length >= 2);
}

const DIRECTIONAL_WORDS = new Set(["شمالی", "جنوبی", "شرقی", "غربی", "مرکزی"]);

export function extractDirectionalTokens(norm: string): string[] {
  if (!norm) return [];
  return norm
    .split(" ")
    .filter((tok) => DIRECTIONAL_WORDS.has(tok));
}

function hasTokenSequence(haystack: string[], needle: string[]): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  for (let i = 0; i <= haystack.length - needle.length; i++) {
    let ok = true;
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function getAllNormalizedVariants(raw: string): string[] {
  const out = new Set<string>();
  const full = normalizeLocationName(raw);
  if (full) out.add(full);
  const base = normalizeLocationName(stripParenthetical(raw));
  if (base) out.add(base);
  for (const alias of extractParentheticalAlias(raw)) {
    const na = normalizeLocationName(alias);
    if (na && !na.startsWith("منطقه ") && na !== "شرق" && na !== "غرب") {
      out.add(na);
    }
  }
  return Array.from(out);
}

export function areDistrictsEquivalent(a: string, b: string): boolean {
  const normA = normalizeLocationName(a);
  const normB = normalizeLocationName(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const baseA = normalizeLocationName(stripParenthetical(a));
  const baseB = normalizeLocationName(stripParenthetical(b));
  if (baseA && baseB && baseA === baseB) return true;

  // Enforce strict directional qualifiers when both sides explicitly specify one
  const dirA = extractDirectionalTokens(baseA || normA);
  const dirB = extractDirectionalTokens(baseB || normB);
  if (dirA.length > 0 && dirB.length > 0) {
    const sameDirs =
      dirA.length === dirB.length && dirA.every((d) => dirB.includes(d));
    if (!sameDirs) return false;
  }

  const variantsA = getAllNormalizedVariants(a);
  const variantsB = getAllNormalizedVariants(b);
  for (const va of variantsA) {
    for (const vb of variantsB) {
      if (va === vb) return true;
      const tokA = va.split(" ").filter(Boolean);
      const tokB = vb.split(" ").filter(Boolean);
      // Allow token containment only if it's a whole sub-phrase (e.g. "سازمان برنامه" vs "سازمان برنامه شمالی")
      if (
        (hasTokenSequence(tokA, tokB) && tokB.length >= 1) ||
        (hasTokenSequence(tokB, tokA) && tokA.length >= 1)
      ) {
        // Re-check directional conflict against exact matched variants
        const vDirA = extractDirectionalTokens(va);
        const vDirB = extractDirectionalTokens(vb);
        if (vDirA.length > 0 && vDirB.length > 0) {
          const same =
            vDirA.length === vDirB.length && vDirA.every((d) => vDirB.includes(d));
          if (!same) continue;
        }
        return true;
      }
    }
  }

  return false;
}

const GENERIC_NON_NEIGHBORHOOD_RE =
  /^(تهران|استان تهران|شهر تهران|منطقه\s*\d+|ناحیه\s*\d+|بخش\s*\d+|ایران)$/;

function cleanAreaPrefix(raw: string): string {
  return String(raw || "")
    .replace(/^(محله|کوی|محدوده)\s+/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchCanonicalNeighborhood(
  rawArea: string,
  city: string
): string | null {
  const cleaned = cleanAreaPrefix(rawArea);
  const norm = normalizeLocationName(cleaned);
  if (!norm || norm.length < 2) return null;
  if (GENERIC_NON_NEIGHBORHOOD_RE.test(norm)) return null;

  const isTehran = normalizeLocationName(city) === "تهران" || !city.trim();
  const candidates: string[] = isTehran
    ? ALL_TEHRAN_NEIGHBORHOODS.map((n) => n.name)
    : MAJOR_CITY_NEIGHBORHOODS[city] || [];

  if (candidates.length > 0) {
    // Pass 1: exact normalized match on full name or base name
    for (const c of candidates) {
      const cFull = normalizeLocationName(c);
      const cBase = normalizeLocationName(stripParenthetical(c));
      if (norm === cFull || norm === cBase) return c;
    }

    // Pass 2: exact match against parenthetical alias
    for (const c of candidates) {
      for (const alias of extractParentheticalAlias(c)) {
        if (norm === normalizeLocationName(alias)) return c;
      }
    }

    // Pass 3: longest token-sequence containment respecting directional tokens
    const inputTokens = norm.split(" ").filter(Boolean);
    const inputDirs = extractDirectionalTokens(norm);
    let best: { name: string; score: number } | null = null;

    for (const c of candidates) {
      const cBase = normalizeLocationName(stripParenthetical(c));
      if (!cBase || cBase.length < 3) continue;
      const cTokens = cBase.split(" ").filter(Boolean);
      const cDirs = extractDirectionalTokens(cBase);

      if (inputDirs.length > 0 && cDirs.length > 0) {
        const same =
          inputDirs.length === cDirs.length && inputDirs.every((d) => cDirs.includes(d));
        if (!same) continue;
      }

      if (hasTokenSequence(inputTokens, cTokens)) {
        const score = cTokens.length * 100 + cBase.length;
        if (!best || score > best.score) best = { name: c, score };
      } else if (hasTokenSequence(cTokens, inputTokens) && inputTokens.length >= 2) {
        // Avoid mapping "سازمان برنامه" blindly to a wrong directional child unless exact match
        if (cDirs.length === 0 || inputDirs.length > 0) {
          const score = inputTokens.length * 60 - Math.abs(cTokens.length - inputTokens.length);
          if (!best || score > best.score) best = { name: c, score };
        }
      }
    }

    if (best) return best.name;
    if (isTehran) return null;
  }

  // For non-Tehran cities without curated match, keep a clean short Persian name
  if (!isTehran && cleaned.length >= 2 && cleaned.length <= 45) {
    return cleaned;
  }

  return null;
}

export function findNearestTehranNeighborhood(
  lat: number,
  lng: number,
  maxDistanceMeters = 1800
): { name: string; distanceMeters: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // Rough Tehran metro bounding box
  if (lat < 35.52 || lat > 35.86 || lng < 51.08 || lng > 51.65) {
    return null;
  }

  const cosLat = Math.cos((lat * Math.PI) / 180);
  const mPerDegLng = 111320 * cosLat;
  const mPerDegLat = 110574;

  let best: { key: string; dist: number } | null = null;
  for (const [key, center] of Object.entries(TEHRAN_NEIGHBORHOOD_CENTERS)) {
    const dx = (lng - center.lng) * mPerDegLng;
    const dy = (lat - center.lat) * mPerDegLat;
    const dist = Math.hypot(dx, dy);
    if (!best || dist < best.dist) {
      best = { key, dist };
    }
  }

  if (!best || best.dist > maxDistanceMeters) return null;
  const canonical = matchCanonicalNeighborhood(best.key, "تهران") || best.key;
  return { name: canonical, distanceMeters: Math.round(best.dist) };
}

export function getNeighborhoodCenterCoords(
  province: string,
  city: string,
  district: string
): { lat: number; lng: number } | null {
  const normCity = normalizeLocationName(city);
  const normProv = normalizeLocationName(province);
  if (!district.trim()) return null;
  if (normCity !== "تهران" && normProv !== "تهران") return null;
  if (normCity && normCity !== "تهران") return null;

  // 1. Direct exact hit
  if (TEHRAN_NEIGHBORHOOD_CENTERS[district]) {
    return TEHRAN_NEIGHBORHOOD_CENTERS[district];
  }

  // 2. Normalized / base-name match
  const normTarget = normalizeLocationName(district);
  const baseTarget = normalizeLocationName(stripParenthetical(district));
  for (const [key, coords] of Object.entries(TEHRAN_NEIGHBORHOOD_CENTERS)) {
    const nk = normalizeLocationName(key);
    if (nk === normTarget || (baseTarget && nk === baseTarget)) {
      return coords;
    }
  }

  // 3. Parenthetical alias match (e.g. "گیشا (کوی نصر)" -> "گیشا")
  for (const alias of extractParentheticalAlias(district)) {
    const na = normalizeLocationName(alias);
    for (const [key, coords] of Object.entries(TEHRAN_NEIGHBORHOOD_CENTERS)) {
      if (normalizeLocationName(key) === na) return coords;
    }
  }

  return null;
}

// Common Persian words that double as Tehran neighborhood names; require a location preposition
const AMBIGUOUS_PROSE_NAMES = new Set(
  [
    "باغ",
    "بهار",
    "فردوس",
    "نور",
    "امام",
    "مرکز",
    "فجر",
    "قدس",
    "ازادی",
    "انقلاب",
    "دولت",
    "حکمت",
    "مدیریت",
    "پرواز",
    "درختی",
    "فراز",
    "نفت",
    "مهر",
    "ارم",
    "لاله",
    "صدف",
    "گلستان",
    "شقایق",
    "میدان",
    "بلوار",
    "خیابان",
    "ابشار",
    "کوهسار",
    "بوستان",
    "پلیس",
    "مجید",
    "نواب",
    "اراج",
    "توحید",
    "استقلال",
    "پیروزی",
    "شاهد",
    "فرهنگ",
    "سرباز",
    "دانشگاه",
    "شهرک"
  ].map(normalizeLocationName)
);

const LOCATION_PREPOSITION_RE =
  /(?:^|\s)(در|محله|محدوده|حوالی|بلوار|خیابان|میدان|شهرک|منطقه)\s*$/;

const PROXIMITY_PREFIX_RE =
  /(?:^|\s)(نزدیک|نزدیک به|دسترسی به|دسترسی عالی به|دسترسی سریع به|دسترسی راحت به|فاصله تا|روبروی|رو به|ویو|دید به|مترو|متروی|بزرگراه|اتوبان|ایستگاه مترو|ایستگاه متروی)\s*$/;

function buildSearchableNeighborhoodEntries(city: string): Array<{
  canonical: string;
  term: string;
  normTerm: string;
}> {
  const isTehran = normalizeLocationName(city) === "تهران" || !city.trim();
  const names = isTehran
    ? ALL_TEHRAN_NEIGHBORHOODS.map((n) => n.name)
    : MAJOR_CITY_NEIGHBORHOODS[city] || [];

  const entries: Array<{ canonical: string; term: string; normTerm: string }> = [];
  const seen = new Set<string>();

  const push = (canonical: string, term: string) => {
    const clean = term.trim();
    const normTerm = normalizeLocationName(clean);
    if (!normTerm || normTerm.length < 3) return;
    if (GENERIC_NON_NEIGHBORHOOD_RE.test(normTerm)) return;
    const key = `${canonical}::${normTerm}`;
    if (seen.has(key)) return;
    seen.add(key);
    entries.push({ canonical, term: clean, normTerm });
  };

  for (const name of names) {
    push(name, name);
    const base = stripParenthetical(name);
    if (base && base !== name) push(name, base);
  }

  // Sort longest normalized terms first so "سازمان برنامه شمالی" beats "سازمان برنامه"
  entries.sort((a, b) => b.normTerm.length - a.normTerm.length);
  return entries;
}

function isWordBoundaryChar(ch: string | undefined): boolean {
  if (!ch) return true;
  return /[\s،,؛;:.!?()\[\]{}\-_/\\]/.test(ch);
}

/**
 * Scans free text (listing title or description) for known neighborhoods in `city`.
 * Ignores proximity phrases ("دسترسی عالی به مترو صادقیه") and ambiguous prose words
 * unless preceded by a location preposition.
 */
export function detectNeighborhoodsInText(text: string, city: string): string[] {
  const normText = normalizeLocationName(text);
  if (!normText || normText.length < 3) return [];

  const entries = buildSearchableNeighborhoodEntries(city);
  if (entries.length === 0) return [];

  const matchedRanges: Array<{ start: number; end: number }> = [];
  const results: string[] = [];

  for (const entry of entries) {
    const term = entry.normTerm;
    let searchFrom = 0;

    while (searchFrom <= normText.length - term.length) {
      const idx = normText.indexOf(term, searchFrom);
      if (idx === -1) break;
      const endIdx = idx + term.length;
      searchFrom = idx + 1;

      // Enforce Persian word boundaries
      const beforeChar = idx > 0 ? normText[idx - 1] : undefined;
      const afterChar = endIdx < normText.length ? normText[endIdx] : undefined;
      if (!isWordBoundaryChar(beforeChar) || !isWordBoundaryChar(afterChar)) {
        continue;
      }

      // Skip if this span overlaps an already-matched longer neighborhood
      if (matchedRanges.some((r) => idx < r.end && endIdx > r.start)) {
        continue;
      }

      const prefix = normText.slice(Math.max(0, idx - 32), idx);

      // Ignore proximity/transit mentions ("دسترسی عالی به مترو صادقیه")
      if (PROXIMITY_PREFIX_RE.test(prefix)) {
        continue;
      }

      // Ambiguous prose words only count when preceded by a location preposition
      if (AMBIGUOUS_PROSE_NAMES.has(term) && !LOCATION_PREPOSITION_RE.test(prefix)) {
        continue;
      }

      matchedRanges.push({ start: idx, end: endIdx });
      if (!results.some((existing) => areDistrictsEquivalent(existing, entry.canonical))) {
        results.push(entry.canonical);
      }
      break;
    }
  }

  return results;
}

export interface LocationConsistencyIssue {
  code:
    | "map_district_mismatch"
    | "title_district_mismatch"
    | "description_district_mismatch";
  severity: "blocking" | "warning";
  message: string;
  detectedNeighborhood: string;
  currentDistrict: string;
}

export interface LocationConsistencyResult {
  blockingIssues: LocationConsistencyIssue[];
  softIssues: LocationConsistencyIssue[];
  allIssues: LocationConsistencyIssue[];
  hasBlockingMismatch: boolean;
  hasAnyMismatch: boolean;
}

export function evaluateLocationConsistency(input: {
  title: string;
  description: string;
  city: string;
  district: string;
  mapDetectedDistrict?: string | null;
  hasMapLocation: boolean;
}): LocationConsistencyResult {
  const blockingIssues: LocationConsistencyIssue[] = [];
  const softIssues: LocationConsistencyIssue[] = [];

  const currentDistrict = (input.district || "").trim();
  const city = (input.city || "تهران").trim();

  // 1. Map vs Dropdown mismatch (blocking)
  const mapDist = (input.mapDetectedDistrict || "").trim();
  if (
    input.hasMapLocation &&
    mapDist &&
    currentDistrict &&
    !areDistrictsEquivalent(mapDist, currentDistrict)
  ) {
    blockingIssues.push({
      code: "map_district_mismatch",
      severity: "blocking",
      detectedNeighborhood: mapDist,
      currentDistrict,
      message: `موقعیت انتخاب‌شده روی نقشه در «${mapDist}» قرار دارد، اما محله انتخابی در فرم «${currentDistrict}» است. لطفاً یکی را با دیگری همگام کنید.`
    });
  }

  // 2. Title vs Dropdown mismatch (blocking)
  const titleMatches = detectNeighborhoodsInText(input.title || "", city);
  if (titleMatches.length > 0) {
    const matchesCurrent =
      currentDistrict.length > 0 &&
      titleMatches.some((m) => areDistrictsEquivalent(m, currentDistrict));
    if (!matchesCurrent) {
      const firstMismatch = titleMatches[0];
      blockingIssues.push({
        code: "title_district_mismatch",
        severity: "blocking",
        detectedNeighborhood: firstMismatch,
        currentDistrict,
        message: currentDistrict
          ? `در عنوان آگهی نام محله «${firstMismatch}» ذکر شده، اما محله انتخابی در فرم «${currentDistrict}» است. لطفاً قبل از ثبت آگهی این مغایرت را برطرف کنید.`
          : `در عنوان آگهی نام محله «${firstMismatch}» ذکر شده است، اما هنوز محله‌ای انتخاب نشده است.`
      });
    }
  }

  // 3. Description vs Dropdown mismatch (soft warning — user may confirm if intentional)
  const descMatches = detectNeighborhoodsInText(input.description || "", city);
  if (descMatches.length > 0) {
    const descMatchesCurrent =
      currentDistrict.length > 0 &&
      descMatches.some((m) => areDistrictsEquivalent(m, currentDistrict));
    const alreadyFlagged = blockingIssues.some((issue) =>
      areDistrictsEquivalent(issue.detectedNeighborhood, descMatches[0])
    );
    if (!descMatchesCurrent && !alreadyFlagged) {
      const firstDesc = descMatches[0];
      softIssues.push({
        code: "description_district_mismatch",
        severity: "warning",
        detectedNeighborhood: firstDesc,
        currentDistrict,
        message: currentDistrict
          ? `در توضیحات آگهی نام محله «${firstDesc}» دیده می‌شود که با محله انتخابی «${currentDistrict}» متفاوت است.`
          : `در توضیحات آگهی نام محله «${firstDesc}» دیده می‌شود، اما محله‌ای در فرم انتخاب نشده است.`
      });
    }
  }

  const allIssues = [...blockingIssues, ...softIssues];
  return {
    blockingIssues,
    softIssues,
    allIssues,
    hasBlockingMismatch: blockingIssues.length > 0,
    hasAnyMismatch: allIssues.length > 0
  };
}

export function distanceMetersBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const midLatRad = (((lat1 + lat2) / 2) * Math.PI) / 180;
  const dx = (lng2 - lng1) * 111320 * Math.cos(midLatRad);
  const dy = (lat2 - lat1) * 110574;
  return Math.hypot(dx, dy);
}

/**
 * Server-safe spatial mismatch guard for Tehran listings.
 * Returns the nearest canonical neighborhood when a pin is far (`>= minMismatchDistanceMeters`)
 * from the selected neighborhood's center AND sits cleanly inside a different known neighborhood.
 */
export function detectFarMapDistrictMismatch(input: {
  province: string;
  city: string;
  district: string;
  lat: number;
  lng: number;
  minMismatchDistanceMeters?: number;
}): string | null {
  const normCity = normalizeLocationName(input.city);
  if (normCity !== "تهران") return null;
  if (
    !Number.isFinite(input.lat) ||
    !Number.isFinite(input.lng) ||
    input.lat === 0 ||
    input.lng === 0
  ) {
    return null;
  }

  const selectedCenter = getNeighborhoodCenterCoords(
    input.province,
    input.city,
    input.district
  );
  if (!selectedCenter) return null;

  const nearest = findNearestTehranNeighborhood(input.lat, input.lng, 1500);
  if (!nearest || areDistrictsEquivalent(nearest.name, input.district)) {
    return null;
  }

  const distFromSelected = distanceMetersBetween(
    input.lat,
    input.lng,
    selectedCenter.lat,
    selectedCenter.lng
  );
  const threshold = input.minMismatchDistanceMeters ?? 3500;
  if (distFromSelected >= threshold) {
    return nearest.name;
  }

  return null;
}
