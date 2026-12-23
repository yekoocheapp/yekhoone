/**
 * Shared technical, zoning, geometry, legal, and contractual constants & pure helpers
 * for Iranian Construction Partnership (مشارکت در ساخت) listings & requests.
 * Used identically across Next.js web and Expo React Native mobile (Android & iOS).
 */

export const PARTNERSHIP_PROPERTY_TYPES = [
  "ساختمان کلنگی",
  "زمین بایر / مسکونی",
  "ملک تجمیعی",
  "ویلایی قدیمی",
  "ملک تجاری / مختلط",
] as const;

export const PARTNERSHIP_WITH_EXISTING_BUILDING = new Set<string>([
  "ساختمان کلنگی",
  "ملک تجمیعی",
  "ویلایی قدیمی",
  "کلنگی",
  "کلنگی تجمیعی",
  "ویلایی / باغ‌ویلا",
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
  { value: "other", label: "سایر پهنه‌ها (در توضیحات)" },
] as const;

export const LAND_SHAPE_OPTIONS = [
  { value: "", label: "نامشخص" },
  { value: "rectangular", label: "مستطیل گونیا" },
  { value: "square", label: "مربع" },
  { value: "l_shaped", label: "ال‌شکل (L)" },
  { value: "chamfered", label: "پخ‌دار" },
  { value: "irregular", label: "قناس / نامنظم" },
] as const;

export const PLOT_POSITION_OPTIONS = [
  { value: "", label: "نامشخص" },
  { value: "middle", label: "میانی (یک‌بر)" },
  { value: "corner_2", label: "دونبش" },
  { value: "corner_3", label: "سه‌نبش" },
  { value: "two_sided", label: "دوکله (شمالی و جنوبی)" },
  { value: "main_street", label: "بر خیابان اصلی" },
] as const;

export const LAND_SLOPE_OPTIONS = [
  { value: "", label: "نامشخص" },
  { value: "flat", label: "مسطح / هم‌سطح گذر" },
  { value: "uphill", label: "شیب رو به بالا" },
  { value: "downhill", label: "شیب رو به پایین (گود)" },
] as const;

export const PERMIT_STATUS_OPTIONS = [
  { value: "نامشخص / استعلام نشده", label: "نامشخص / استعلام نشده" },
  { value: "دستور نقشه اخذ شده", label: "دستور نقشه اخذ شده" },
  { value: "پروانه ساخت آماده", label: "پروانه / جواز ساخت آماده" },
  { value: "در حال اخذ دستور نقشه", label: "در حال اخذ دستور نقشه" },
  { value: "فاقد دستور نقشه", label: "فاقد دستور نقشه" },
] as const;

export const OCCUPANCY_STATUS_OPTIONS = [
  { value: "", label: "نامشخص" },
  { value: "vacant", label: "تخلیه کامل (آماده تحویل)" },
  { value: "owner_occupied", label: "سکونت مالک (تخلیه توافقی)" },
  { value: "tenant", label: "مستأجر دارد" },
  { value: "commercial_goodwill", label: "دارای واحد تجاری / سرقفلی" },
] as const;

export const INHERITANCE_STATUS_OPTIONS = [
  { value: "none", label: "ورثه‌ای نیست" },
  { value: "ready", label: "ورثه‌ای — انحصار وراثت و وکالت آماده" },
  { value: "pending", label: "ورثه‌ای — در دست اقدام" },
] as const;

export const PARTNERSHIP_DEED_OPTIONS = [
  { value: "سند تک‌برگ شخصی", label: "سند تک‌برگ شخصی" },
  { value: "سند منگوله‌دار", label: "سند منگوله‌دار" },
  { value: "مشاعی", label: "مشاعی" },
  { value: "سند اوقافی", label: "سند اوقافی" },
  { value: "سند بنیاد / ستاد", label: "سند بنیاد / ستاد" },
  { value: "ورثه‌ای", label: "ورثه‌ای" },
  { value: "در دست تفکیک / اقدام", label: "در دست تفکیک / اقدام" },
] as const;

export const CONSTRAINT_OPTIONS = [
  { value: "none", label: "بدون محدودیت خاص" },
  { value: "article7_trees", label: "درخت / کمیسیون ماده ۷ (باغ)" },
  { value: "fault_zone", label: "حریم گسل" },
  { value: "metro_buffer", label: "حریم مترو / مسیل / دکل" },
  { value: "cultural_heritage", label: "حریم میراث فرهنگی" },
  { value: "historical_facade", label: "محدودیت ارتفاع / دید" },
  { value: "air_route", label: "حریم پروازی / فرودگاه" },
] as const;

export const UTILITY_OPTIONS = [
  { value: "water", label: "انشعاب آب" },
  { value: "electricity", label: "انشعاب برق" },
  { value: "electricity_3phase", label: "برق سه‌فاز" },
  { value: "gas", label: "انشعاب گاز" },
  { value: "phone", label: "خط تلفن ثابت" },
  { value: "sewage", label: "فاضلاب شهری (اگو)" },
] as const;

export const LEGAL_ISSUE_OPTIONS = [
  { value: "free", label: "سند آزاد و بدون معارض" },
  { value: "bank_mortgage", label: "در رهن بانک" },
  { value: "seized", label: "بازداشت / توقیف" },
  { value: "dispute", label: "دارای معارض / پرونده حقوقی" },
  { value: "commercial_keymoney", label: "دارای سرقفلی / حق کسب" },
  { value: "tax_debt", label: "بدهی مالیاتی / دارایی" },
  { value: "municipality_debt", label: "بدهی شهرداری / نوسازی" },
] as const;

export const PARTNERSHIP_DOC_KINDS = [
  { value: "dastoor_naghsh", label: "دستور نقشه شهرداری" },
  { value: "utm_map", label: "نقشه UTM / بروکف" },
  { value: "permit", label: "پروانه / جواز ساخت" },
  { value: "other_doc", label: "سایر مدارک فنی" },
] as const;

export interface PartnershipDocumentItem {
  filename: string;
  label: string;
  kind: "dastoor_naghsh" | "utm_map" | "permit" | "other_doc";
  mime: string;
  size: number;
}

const VALID_DOC_FILENAME_RE = /^jvdoc_\d+_[a-f0-9]{16,40}\.(pdf|jpg|png|webp|gif)$/;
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
    const label =
      typeof obj.label === "string" && obj.label.trim()
        ? obj.label.trim().slice(0, 80)
        : getOptionLabel(PARTNERSHIP_DOC_KINDS, kind);
    const mime = typeof obj.mime === "string" ? obj.mime.slice(0, 60) : "application/octet-stream";
    const size =
      Number.isFinite(Number(obj.size)) && Number(obj.size) > 0 ? Math.round(Number(obj.size)) : 0;
    valid.push({ filename, label, kind, mime, size });
  }
  return valid.slice(0, 10);
}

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

export function checkLandIrregularity(
  totalMeters: unknown,
  frontageMeters: unknown,
  landLengthMeters: unknown
): { isLikelyIrregular: boolean; rectArea: number; diffPercent: number } | null {
  const total = Number(totalMeters);
  const frontage = Number(frontageMeters);
  const length = Number(landLengthMeters);
  if (
    !Number.isFinite(total) ||
    total <= 0 ||
    !Number.isFinite(frontage) ||
    frontage <= 0 ||
    !Number.isFinite(length) ||
    length <= 0
  ) {
    return null;
  }
  const rectArea = Math.round(frontage * length * 10) / 10;
  const diffPercent = Math.round((Math.abs(rectArea - total) / total) * 100);
  return {
    isLikelyIrregular: diffPercent > 5,
    rectArea,
    diffPercent,
  };
}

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
    {
      ok:
        input.correctionMeters !== undefined &&
        input.correctionMeters !== null &&
        input.correctionMeters !== "" &&
        Number(input.correctionMeters) >= 0,
      hint: "متراژ بر اصلاحی",
    },
    { ok: Boolean(input.landShape), hint: "شکل هندسی زمین" },
    { ok: Boolean(input.plotPosition), hint: "موقعیت قطعه (نبش/دوکله)" },
    { ok: Boolean(input.zoningCode), hint: "کد پهنه طرح تفصیلی" },
    {
      ok: Boolean(input.permitStatus && input.permitStatus !== "نامشخص / استعلام نشده"),
      hint: "وضعیت دستور نقشه",
    },
    { ok: hasPos(input.permittedFloors), hint: "طبقات مجاز" },
    { ok: hasPos(input.occupancyPercent), hint: "سطح اشغال مجاز" },
    { ok: typeof input.isWornTexture === "boolean", hint: "وضعیت بافت فرسوده" },
    { ok: Boolean(input.deedStatus), hint: "وضعیت سند" },
    { ok: hasPos(input.ownersCount), hint: "تعداد مالکین" },
    { ok: hasPos(input.ownerSharePercent), hint: "درصد سهم طرفین" },
    { ok: Boolean(input.belaAvazTomans && String(input.belaAvazTomans).trim()), hint: "مبلغ بلاعوض" },
    { ok: hasPos(input.projectDurationMonths), hint: "مدت ساخت" },
    { ok: Boolean(input.hasDocuments), hint: "آپلود دستور نقشه / UTM" },
  ];
  const filled = checks.filter((c) => c.ok).length;
  const total = checks.length;
  const missingHints = checks.filter((c) => !c.ok).map((c) => c.hint).slice(0, 4);
  return {
    score: Math.round((filled / total) * 100),
    filled,
    total,
    missingHints,
  };
}
