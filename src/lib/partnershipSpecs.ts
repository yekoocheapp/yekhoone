/**
 * Comprehensive technical, zoning, geometry, legal, and contractual constants & pure helpers
 * for Iranian Construction Partnership (مشارکت در ساخت) listings & requests.
 */

export const PARTNERSHIP_PROPERTY_TYPES = [
  "ساختمان کلنگی",
  "زمین بایر / مسکونی",
  "ملک تجمیعی",
  "ویلایی قدیمی",
  "ملک تجاری / مختلط"
] as const;

export const PARTNERSHIP_WITH_EXISTING_BUILDING = new Set<string>([
  "ساختمان کلنگی",
  "ملک تجمیعی",
  "ویلایی قدیمی",
  "کلنگی",
  "کلنگی تجمیعی",
  "ویلایی / باغ‌ویلا"
]);

export function hasExistingBuildingForType(propertyType?: string | null): boolean {
  if (!propertyType) return true;
  return PARTNERSHIP_WITH_EXISTING_BUILDING.has(propertyType.trim());
}

export const ZONING_OPTIONS = [
  { value: "", label: "نامشخص / استعلام نشده" },
  { value: "R111", label: "R111 — مسکونی تراکم کم (۲ طبقه)" },
  { value: "R112", label: "R112 — مسکونی تراکم کم (۳ طبقه)" },
  { value: "R121", label: "R121 — مسکونی تراکم متوسط (۴ طبقه)" },
  { value: "R122", label: "R122 — مسکونی تراکم متوسط (۵ طبقه)" },
  { value: "R131", label: "R131 — مسکونی تراکم زیاد (۶ طبقه)" },
  { value: "R211", label: "R211 — مسکونی ارزشمند / باغ‌مسکونی" },
  { value: "R251", label: "R251 — مسکونی ویژه پهنه بافت" },
  { value: "M111", label: "M111 — مختلط (تجاری/اداری/مسکونی)" },
  { value: "M112", label: "M112 — مختلط محور اصلی" },
  { value: "S111", label: "S111 — فعالیت / تجاری-اداری" },
  { value: "S122", label: "S122 — محور تجاری و خدماتی" },
  { value: "other", label: "سایر پهنه‌ها (ذکر در توضیحات)" }
] as const;

export const LAND_SHAPE_OPTIONS = [
  { value: "", label: "انتخاب کنید" },
  { value: "rectangular", label: "مستطیل منظم" },
  { value: "square", label: "مربع" },
  { value: "irregular", label: "قناس / ذوزنقه" },
  { value: "l_shaped", label: "ال‌شکل (L)" },
  { value: "chamfered", label: "پخ‌دار" }
] as const;

export const PLOT_POSITION_OPTIONS = [
  { value: "", label: "انتخاب کنید" },
  { value: "middle", label: "میان‌قطعه (یک‌بر)" },
  { value: "corner_2", label: "دونبش" },
  { value: "corner_3", label: "سه‌نبش" },
  { value: "two_sided", label: "دوکله (شمالی-جنوبی)" },
  { value: "main_street", label: "بر خیابان اصلی" }
] as const;

export const LAND_SLOPE_OPTIONS = [
  { value: "", label: "انتخاب کنید" },
  { value: "flat", label: "هم‌سطح گذر" },
  { value: "uphill", label: "سربالا (مرتفع‌تر از گذر)" },
  { value: "downhill", label: "سرازیری (پایین‌تر از گذر)" }
] as const;

export const PERMIT_STATUS_OPTIONS = [
  { value: "نامشخص / استعلام نشده", label: "نامشخص / استعلام نشده" },
  { value: "دستور نقشه اخذ شده", label: "دستور نقشه اخذ شده" },
  { value: "نقشه معماری در دست تأیید", label: "نقشه معماری در دست تأیید" },
  { value: "پروانه ساخت آماده", label: "پروانه ساخت آماده" },
  { value: "بلامانع / در دست اقدام", label: "بلامانع / در دست اقدام" }
] as const;

export const OCCUPANCY_STATUS_OPTIONS = [
  { value: "", label: "انتخاب کنید" },
  { value: "vacant", label: "خالی و آماده تحویل" },
  { value: "owner_occupied", label: "مالک ساکن (تخلیه در زمان قرارداد)" },
  { value: "tenant", label: "دارای مستأجر (زمان تخلیه مشخص)" },
  { value: "commercial_goodwill", label: "دارای مغازه / سرقفلی فعال" }
] as const;

export const INHERITANCE_STATUS_OPTIONS = [
  { value: "none", label: "نیاز ندارد (مالک در قید حیات)" },
  { value: "ready", label: "گواهی انحصار وراثت اخذ و آماده امضا" },
  { value: "pending", label: "در حال اخذ انحصار وراثت" }
] as const;

export const TARGET_TIER_OPTIONS = [
  { value: "", label: "توافقی در لیست متریال" },
  { value: "standard", label: "اقتصادی و استاندارد" },
  { value: "premium", label: "درجه یک / ممتاز" },
  { value: "luxury", label: "لوکس / برند" },
  { value: "negotiable", label: "توافقی" }
] as const;

export const PARTNERSHIP_DEED_OPTIONS = [
  "سند تک‌برگ شش‌دانگ",
  "سند منگوله‌دار",
  "مبایعه‌نامه / قولنامه‌ای",
  "اوقافی",
  "ستاد اجرایی / تعاونی",
  "در دست اقدام"
] as const;

export const CONSTRAINT_OPTIONS = [
  { value: "none", label: "بدون محدودیت خاص" },
  { value: "article7_trees", label: "درخت ریشه‌دار / ماده ۷ باغات" },
  { value: "fault_line", label: "حریم گسل" },
  { value: "metro_qanat", label: "حریم مترو یا قنات" },
  { value: "power_line", label: "حریم دکل / شبکه برق" },
  { value: "neighbor_reinforce", label: "نیاز به مقاوم‌سازی مجاور" },
  { value: "new_widening", label: "طرح تعریض جدید" },
  { value: "heritage", label: "محدوده میراث فرهنگی" }
] as const;

export const UTILITY_OPTIONS = [
  { value: "water", label: "آب شهری" },
  { value: "power", label: "برق" },
  { value: "power_3phase", label: "برق سه‌فاز" },
  { value: "gas", label: "گاز" },
  { value: "phone", label: "تلفن" },
  { value: "sewage", label: "فاضلاب شهری" }
] as const;

export const LEGAL_ISSUE_OPTIONS = [
  { value: "free", label: "سند آزاد و بدون بدهی" },
  { value: "mortgage", label: "در رهن بانک" },
  { value: "seized", label: "بازداشت / توقیف قضایی" },
  { value: "dispute", label: "معارض ثبتی / همسایه" },
  { value: "goodwill", label: "دارای سرقفلی تجاری" },
  { value: "tax_debt", label: "بدهی عوارض شهرداری / مالیات" }
] as const;

export const TARGET_AMENITY_OPTIONS = [
  { value: "lobby", label: "لابی و لابی‌من" },
  { value: "roof_garden", label: "روف‌گاردن" },
  { value: "pool_spa", label: "استخر، سونا و جکوزی" },
  { value: "gathering_hall", label: "سالن اجتماعات" },
  { value: "gym", label: "سالن ورزشی (Gym)" },
  { value: "double_elevator", label: "آسانسور دوبل / برند" },
  { value: "smart_bms", label: "سیستم هوشمند (BMS)" },
  { value: "extra_parking", label: "پارکینگ مهمان / مازاد" }
] as const;

export const PARTNERSHIP_DOC_KINDS = [
  { value: "dastoor_naghsh", label: "دستور نقشه شهرداری" },
  { value: "utm_map", label: "نقشه UTM / بروکف" },
  { value: "permit", label: "پروانه / جواز ساخت" },
  { value: "other_doc", label: "سایر مدارک فنی" }
] as const;

export interface PartnershipDocumentItem {
  filename: string;
  label: string;
  kind: "dastoor_naghsh" | "utm_map" | "permit" | "other_doc";
  mime: string;
  size: number;
}

const VALID_DOC_FILENAME_RE = /^jvdoc_\d+_[a-f0-9]{16,40}\.(pdf|jpg|png|webp|gif)$/;

const CONSTRAINT_SET = new Set<string>(CONSTRAINT_OPTIONS.map((o) => o.value));
const UTILITY_SET = new Set<string>(UTILITY_OPTIONS.map((o) => o.value));
const LEGAL_SET = new Set<string>(LEGAL_ISSUE_OPTIONS.map((o) => o.value));
const AMENITY_SET = new Set<string>(TARGET_AMENITY_OPTIONS.map((o) => o.value));
const DOC_KIND_SET = new Set<string>(PARTNERSHIP_DOC_KINDS.map((o) => o.value));

export function getOptionLabel(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string | null | undefined
): string {
  if (!value) return "";
  return options.find((o) => o.value === value)?.label || value;
}

export function parseSafeStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function parseSafePartnershipDocs(raw: unknown): PartnershipDocumentItem[] {
  let list: unknown = raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const valid: PartnershipDocumentItem[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const filename = typeof obj.filename === "string" ? obj.filename.trim() : "";
    if (!VALID_DOC_FILENAME_RE.test(filename)) continue;
    const kindRaw = typeof obj.kind === "string" ? obj.kind : "other_doc";
    const kind = (DOC_KIND_SET.has(kindRaw) ? kindRaw : "other_doc") as PartnershipDocumentItem["kind"];
    const label = typeof obj.label === "string" && obj.label.trim()
      ? obj.label.trim().slice(0, 80)
      : getOptionLabel(PARTNERSHIP_DOC_KINDS, kind);
    const mime = typeof obj.mime === "string" ? obj.mime.slice(0, 60) : "application/octet-stream";
    const size = Number.isFinite(Number(obj.size)) && Number(obj.size) > 0 ? Math.round(Number(obj.size)) : 0;
    valid.push({ filename, label, kind, mime, size });
  }
  return valid.slice(0, 10);
}

export function filterWhitelisted(raw: unknown, allowed: Set<string>, maxItems = 12): string[] {
  return Array.from(new Set(parseSafeStringArray(raw).filter((item) => allowed.has(item)))).slice(0, maxItems);
}

export function whitelistConstraints(raw: unknown): string[] {
  return filterWhitelisted(raw, CONSTRAINT_SET, 10);
}

export function whitelistUtilities(raw: unknown): string[] {
  return filterWhitelisted(raw, UTILITY_SET, 8);
}

export function whitelistLegalIssues(raw: unknown): string[] {
  return filterWhitelisted(raw, LEGAL_SET, 8);
}

export function whitelistTargetAmenities(raw: unknown): string[] {
  return filterWhitelisted(raw, AMENITY_SET, 10);
}

/**
 * Computes net buildable area after municipality widening/correction line (اصلاحی).
 */
export function computeNetAreaAfterCorrection(
  totalMeters: unknown,
  correctionMeters: unknown
): number | null {
  const total = Number(totalMeters);
  if (!Number.isFinite(total) || total <= 0) return null;
  const corr = Number(correctionMeters);
  if (!Number.isFinite(corr) || corr < 0) return Math.round(total * 100) / 100;
  return Math.max(0, Math.round((total - corr) * 100) / 100);
}

/**
 * Checks if rectangular area (frontage * length) differs by more than 5% from deed area,
 * hinting that the plot may be irregular (قناس) and needs UTM verification.
 */
export function checkLandIrregularity(
  totalMeters: unknown,
  frontageMeters: unknown,
  landLengthMeters: unknown
): { isLikelyIrregular: boolean; rectArea: number; diffPercent: number } | null {
  const total = Number(totalMeters);
  const frontage = Number(frontageMeters);
  const length = Number(landLengthMeters);
  if (
    !Number.isFinite(total) || total <= 0 ||
    !Number.isFinite(frontage) || frontage <= 0 ||
    !Number.isFinite(length) || length <= 0
  ) {
    return null;
  }
  const rectArea = Math.round(frontage * length * 10) / 10;
  const diffPercent = Math.round((Math.abs(rectArea - total) / total) * 100);
  return {
    isLikelyIrregular: diffPercent > 5,
    rectArea,
    diffPercent
  };
}

/**
 * Computes a live completeness score (0-100) for a JV partnership listing so owners/agents
 * know which high-value technical items builders expect.
 */
export function calculatePartnershipCompletenessScore(input: {
  meters?: unknown;
  frontageMeters?: unknown;
  landLengthMeters?: unknown;
  streetWidth?: unknown;
  correctionMeters?: unknown;
  landShape?: string | null;
  plotPosition?: string | null;
  zoningCode?: string | null;
  permitStatus?: string | null;
  permittedFloors?: unknown;
  occupancyPercent?: unknown;
  isWornTexture?: boolean | null;
  deedStatus?: string | null;
  ownersCount?: unknown;
  ownerSharePercent?: unknown;
  belaAvazTomans?: string | null;
  projectDurationMonths?: unknown;
  hasDocuments?: boolean;
}): { score: number; filled: number; total: number; missingHints: string[] } {
  const hasPos = (v: unknown) => Number.isFinite(Number(v)) && Number(v) > 0;
  const checks: Array<{ ok: boolean; hint: string }> = [
    { ok: hasPos(input.meters), hint: "مساحت سند" },
    { ok: hasPos(input.frontageMeters), hint: "طول بر زمین" },
    { ok: hasPos(input.landLengthMeters), hint: "عمق / طول زمین" },
    { ok: hasPos(input.streetWidth), hint: "عرض گذر اصلی" },
    { ok: input.correctionMeters !== undefined && input.correctionMeters !== null && input.correctionMeters !== "" && Number(input.correctionMeters) >= 0, hint: "متراژ بر اصلاحی" },
    { ok: Boolean(input.landShape), hint: "شکل هندسی زمین" },
    { ok: Boolean(input.plotPosition), hint: "موقعیت قطعه (نبش/دوکله)" },
    { ok: Boolean(input.zoningCode), hint: "کد پهنه طرح تفصیلی" },
    { ok: Boolean(input.permitStatus && input.permitStatus !== "نامشخص / استعلام نشده"), hint: "وضعیت دستور نقشه" },
    { ok: hasPos(input.permittedFloors), hint: "طبقات مجاز" },
    { ok: hasPos(input.occupancyPercent), hint: "سطح اشغال مجاز" },
    { ok: typeof input.isWornTexture === "boolean", hint: "وضعیت بافت فرسوده" },
    { ok: Boolean(input.deedStatus), hint: "وضعیت سند" },
    { ok: hasPos(input.ownersCount), hint: "تعداد مالکین" },
    { ok: hasPos(input.ownerSharePercent), hint: "درصد سهم طرفین" },
    { ok: Boolean(input.belaAvazTomans && String(input.belaAvazTomans).trim()), hint: "مبلغ بلاعوض" },
    { ok: hasPos(input.projectDurationMonths), hint: "مدت ساخت" },
    { ok: Boolean(input.hasDocuments), hint: "آپلود دستور نقشه / UTM" }
  ];
  const filled = checks.filter((c) => c.ok).length;
  const total = checks.length;
  const missingHints = checks.filter((c) => !c.ok).map((c) => c.hint).slice(0, 4);
  return {
    score: Math.round((filled / total) * 100),
    filled,
    total,
    missingHints
  };
}

function toOptPosFloat(val: unknown, max = 500_000): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n > max) return null;
  return Math.round(n * 100) / 100;
}

function toOptNonNegFloat(val: unknown, max = 500_000): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return Math.round(n * 100) / 100;
}

function toOptInt(val: unknown, min = 0, max = 1000): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = Math.floor(Number(val));
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function toOptBool(val: unknown): boolean | null {
  if (val === true || val === "true") return true;
  if (val === false || val === "false") return false;
  return null;
}

function toOptStr(val: unknown, maxLen = 500): string | null {
  if (typeof val !== "string") return null;
  const t = val.trim();
  return t ? t.slice(0, maxLen) : null;
}

/**
 * Validates and normalizes PartnershipTerms payload for safe Prisma persistence.
 * Shared across POST /api/properties and PUT /api/properties/[id].
 */
export function sanitizePartnershipTermsForDb(
  raw: Record<string, unknown>,
  totalMeters: number
) {
  const oShareRaw = Number(raw.ownerSharePercent);
  const ownerSharePercent = Number.isFinite(oShareRaw) && oShareRaw >= 1 && oShareRaw <= 99
    ? Math.round(oShareRaw)
    : 60;
  const bShareRaw = Number(raw.builderSharePercent);
  const builderSharePercent = Number.isFinite(bShareRaw) && bShareRaw >= 1 && bShareRaw <= 99
    ? Math.round(bShareRaw)
    : Math.max(1, 100 - ownerSharePercent);

  const correctionMeters = toOptNonNegFloat(raw.correctionMeters, totalMeters > 0 ? totalMeters : 500_000);
  const netAreaMeters = computeNetAreaAfterCorrection(totalMeters, correctionMeters ?? 0);

  const docs = parseSafePartnershipDocs(raw.documents ?? raw.documentsJson);
  const constraints = whitelistConstraints(raw.constraints ?? raw.constraintsJson);
  const utilities = whitelistUtilities(raw.utilities ?? raw.utilitiesJson);
  const legalIssues = whitelistLegalIssues(raw.legalIssues ?? raw.legalIssuesJson);
  const targetAmenities = whitelistTargetAmenities(raw.targetAmenities ?? raw.targetAmenitiesJson);
  const desiredDistricts = parseSafeStringArray(raw.desiredDistricts ?? raw.desiredDistrictsJson).slice(0, 20);

  return {
    ownerSharePercent,
    builderSharePercent,
    belaAvazTomans: raw.belaAvazTomans ? toOptStr(String(raw.belaAvazTomans), 100) : null,
    belaAvazBasis: raw.belaAvazBasis === "per_meter" ? "per_meter" : "total",
    housingDepositTomans: raw.housingDepositTomans ? toOptStr(String(raw.housingDepositTomans), 100) : null,
    housingRentTomans: raw.housingRentTomans ? toOptStr(String(raw.housingRentTomans), 100) : null,
    projectDurationMonths: toOptInt(raw.projectDurationMonths, 1, 240) ?? 24,
    permitDurationMonths: toOptInt(raw.permitDurationMonths, 1, 60),
    targetBuildingTier: toOptStr(raw.targetBuildingTier, 40),
    guaranteeTerms: toOptStr(raw.guaranteeTerms, 1000),
    builderReputationNotes: toOptStr(raw.builderReputationNotes, 1000),

    landLengthMeters: toOptPosFloat(raw.landLengthMeters, 5000),
    secondaryStreetWidth: toOptPosFloat(raw.secondaryStreetWidth, 200),
    correctionMeters,
    netAreaMeters,
    landShape: toOptStr(raw.landShape, 40),
    plotPosition: toOptStr(raw.plotPosition, 40),
    landSlope: toOptStr(raw.landSlope, 40),
    hasSoilTest: toOptBool(raw.hasSoilTest),

    permitStatus: toOptStr(raw.permitStatus, 100),
    zoningCode: toOptStr(raw.zoningCode, 40),
    permittedFloors: toOptInt(raw.permittedFloors, 1, 100),
    permittedBasements: toOptInt(raw.permittedBasements, 0, 20),
    occupancyPercent: toOptInt(raw.occupancyPercent, 10, 100),
    isWornTexture: toOptBool(raw.isWornTexture),
    canAggregate: toOptBool(raw.canAggregate),
    hasUtmMap: toOptBool(raw.hasUtmMap),
    constraintsJson: constraints.length ? JSON.stringify(constraints) : null,

    existingFloors: toOptInt(raw.existingFloors, 0, 50),
    existingUnits: toOptInt(raw.existingUnits, 0, 500),
    occupancyStatus: toOptStr(raw.occupancyStatus, 60),
    utilitiesJson: utilities.length ? JSON.stringify(utilities) : null,

    ownersCount: toOptInt(raw.ownersCount, 1, 200),
    inheritanceStatus: toOptStr(raw.inheritanceStatus, 40),
    legalIssuesJson: legalIssues.length ? JSON.stringify(legalIssues) : null,
    targetAmenitiesJson: targetAmenities.length ? JSON.stringify(targetAmenities) : null,

    documentsJson: docs.length ? JSON.stringify(docs) : null,

    desiredDistrictsJson: desiredDistricts.length ? JSON.stringify(desiredDistricts) : null,
    minDesiredMeters: toOptPosFloat(raw.minDesiredMeters, 500_000),
    maxDesiredMeters: toOptPosFloat(raw.maxDesiredMeters, 500_000)
  };
}
