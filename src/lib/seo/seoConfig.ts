import { getSiteUrl } from "@/lib/env";
import { IRAN_PROVINCES, type IranProvinceData } from "@/data/iranLocations";

export const SEO_CACHE_TAG = "seo-listings";

export type DealSeoSlug = "sale" | "rent" | "barter" | "partnership";

export type GuideCategory =
  | "buying_guide"
  | "barter"
  | "partnership"
  | "rent"
  | "neighborhood"
  | "legal";

export interface DealSeoMeta {
  slug: DealSeoSlug;
  labelFa: string;
  shortLabelFa: string;
  titlePrefix: string;
  descriptionTemplate: (scopeLabel: string) => string;
  heroSubtitle: string;
  badgeClass: string;
}

export interface CityIntentMeta {
  slug: string;
  deal: DealSeoSlug;
  propertyType?: string;
  labelFa: string;
  titlePrefix: string;
  descriptionTemplate: (scopeLabel: string) => string;
}

export const CITY_INTENT_SLUGS: Record<string, CityIntentMeta> = {
  "خرید-آپارتمان": {
    slug: "خرید-آپارتمان",
    deal: "sale",
    propertyType: "آپارتمان",
    labelFa: "خرید آپارتمان",
    titlePrefix: "خرید آپارتمان",
    descriptionTemplate: (scope) =>
      `جدیدترین آگهی‌های خرید آپارتمان در ${scope} همراه با میانگین قیمت هر متر، مقایسه محله‌ها و فایل‌های تأییدشده در سامانه هوشمند یه خونه.`,
  },
  "خرید-ویلا": {
    slug: "خرید-ویلا",
    deal: "sale",
    propertyType: "ویلایی",
    labelFa: "خرید ویلایی",
    titlePrefix: "خرید خانه ویلایی و باغ",
    descriptionTemplate: (scope) =>
      `فایل‌های تأییدشده خرید خانه ویلایی و باغ‌ویلا در ${scope} با مشخصات متراژ، سن بنا و موقعیت دقیق محله در سامانه یه خونه.`,
  },
  "خرید-زمین": {
    slug: "خرید-زمین",
    deal: "sale",
    propertyType: "زمین",
    labelFa: "خرید زمین",
    titlePrefix: "خرید زمین و کلنگی",
    descriptionTemplate: (scope) =>
      `آگهی‌های فروش زمین مسکونی و کلنگی در ${scope} همراه با اطلاعات سند، متراژ و قیمت هر متر در سامانه هوشمند یه خونه.`,
  },
  "خرید-ملک": {
    slug: "خرید-ملک",
    deal: "sale",
    labelFa: "خرید ملک",
    titlePrefix: "خرید و فروش ملک",
    descriptionTemplate: (scope) =>
      `تمام آگهی‌های تأییدشده خرید و فروش ملک در ${scope} همراه با شاخص زنده قیمت هر متر در سامانه یه خونه.`,
  },
  "رهن-و-اجاره": {
    slug: "رهن-و-اجاره",
    deal: "rent",
    labelFa: "رهن و اجاره",
    titlePrefix: "رهن و اجاره ملک",
    descriptionTemplate: (scope) =>
      `به‌روزترین فایل‌های رهن کامل و رهن و اجاره در ${scope} با فیلتر دقیق ودیعه و اجاره ماهانه در سامانه هوشمند یه خونه.`,
  },
  "رهن-و-اجاره-آپارتمان": {
    slug: "رهن-و-اجاره-آپارتمان",
    deal: "rent",
    propertyType: "آپارتمان",
    labelFa: "اجاره آپارتمان",
    titlePrefix: "رهن و اجاره آپارتمان",
    descriptionTemplate: (scope) =>
      `جدیدترین آگهی‌های رهن و اجاره آپارتمان در ${scope} همراه با جزئیات ودیعه، اجاره، امکانات و محله در سامانه یه خونه.`,
  },
  "تهاتر": {
    slug: "تهاتر",
    deal: "barter",
    labelFa: "تهاتر و معاوضه",
    titlePrefix: "تهاتر و معاوضه ملک",
    descriptionTemplate: (scope) =>
      `فرصت‌های ویژه تهاتر و معاوضه ملک در ${scope} همراه با درج دارایی هدف و سقف سرک نقدی در سامانه یه خونه.`,
  },
  "مشارکت-در-ساخت": {
    slug: "مشارکت-در-ساخت",
    deal: "partnership",
    labelFa: "مشارکت در ساخت",
    titlePrefix: "مشارکت در ساخت و کلنگی",
    descriptionTemplate: (scope) =>
      `پروژه‌های کلنگی و مشارکت در ساخت در ${scope} همراه با سهم مالک و سازنده، مبلغ بلاعوض، بر ملک و عرض گذر در سامانه یه خونه.`,
  },
};

export const ORDERED_CITY_INTENTS: readonly CityIntentMeta[] = Object.values(CITY_INTENT_SLUGS);

export const DEAL_SEO_META: Record<DealSeoSlug, DealSeoMeta> = {
  sale: {
    slug: "sale",
    labelFa: "خرید و فروش ملک",
    shortLabelFa: "فروش",
    titlePrefix: "خرید آپارتمان و ملک",
    descriptionTemplate: (scopeLabel) =>
      `جدیدترین آگهی‌های خرید و فروش آپارتمان، ویلایی و زمین در ${scopeLabel} همراه با میانگین قیمت هر متر، فیلتر محله و اطلاعات تأییدشده در سامانه یه خونه.`,
    heroSubtitle: "فایل‌های فروش قطعی بررسی‌شده با شفافیت قیمت هر متر و موقعیت محله",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
  rent: {
    slug: "rent",
    labelFa: "رهن و اجاره ملک",
    shortLabelFa: "رهن و اجاره",
    titlePrefix: "رهن و اجاره آپارتمان و ملک",
    descriptionTemplate: (scopeLabel) =>
      `به‌روزترین فایل‌های رهن کامل و رهن و اجاره آپارتمان، خانه و واحد اداری در ${scopeLabel} با فیلتر دقیق ودیعه، اجاره ماهانه و محله در سامانه یه خونه.`,
    heroSubtitle: "مقایسه شفاف ودیعه و اجاره در محله‌های فعال با امکان ارتباط امن",
    badgeClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/35",
  },
  barter: {
    slug: "barter",
    labelFa: "تهاتر و معاوضه ملک",
    shortLabelFa: "تهاتر",
    titlePrefix: "تهاتر و معاوضه ملک",
    descriptionTemplate: (scopeLabel) =>
      `فرصت‌های ویژه تهاتر و معاوضه آپارتمان، زمین، ویلا و کلنگی در ${scopeLabel} با درج سقف سرک نقدی و شرایط توافقی در سامانه هوشمند یه خونه.`,
    heroSubtitle: "تطبیق مستقیم فایل‌های تهاتر با شرایط شفاف سرک نقدی و دارایی هدف",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  partnership: {
    slug: "partnership",
    labelFa: "مشارکت در ساخت",
    shortLabelFa: "مشارکت",
    titlePrefix: "مشارکت در ساخت و کلنگی",
    descriptionTemplate: (scopeLabel) =>
      `آگهی‌های کلنگی و مشارکت در ساخت در ${scopeLabel} همراه با جزئیات سهم مالک و سازنده، مبلغ بلاعوض، بر ملک، عرض گذر و تراکم در سامانه یه خونه.`,
    heroSubtitle: "پروژه‌های مشارکتی با مشخصات مهندسی، درصد سهم و بلاعوض پیشنهادی",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
};

export const VALID_DEAL_SEO_SLUGS: readonly DealSeoSlug[] = [
  "sale",
  "rent",
  "barter",
  "partnership",
] as const;

export const GUIDE_CATEGORY_META: Record<
  GuideCategory,
  { labelFa: string; badgeClass: string; description: string }
> = {
  buying_guide: {
    labelFa: "راهنمای خرید",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    description: "نکات کلیدی انتخاب، کارشناسی قیمت و خرید مطمئن ملک",
  },
  barter: {
    labelFa: "تهاتر و معاوضه",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    description: "آموزش ارزش‌گذاری، تنظیم سرک نقدی و قرارداد امن تهاتر",
  },
  partnership: {
    labelFa: "مشارکت در ساخت",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    description: "بررسی سهم مالک و سازنده، بلاعوض، تراکم و تعهدات فنی",
  },
  rent: {
    labelFa: "رهن و اجاره",
    badgeClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    description: "اصول تبدیل رهن به اجاره، تنظیم اجاره‌نامه و حقوق طرفین",
  },
  neighborhood: {
    labelFa: "تحلیل محله",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
    description: "بررسی بازار مسکن محله‌ها، دسترسی‌ها و پتانسیل سرمایه‌گذاری",
  },
  legal: {
    labelFa: "حقوقی و سند",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    description: "استعلام سند، مبایعه‌نامه، کد رهگیری و پیشگیری از تخلف",
  },
};

export const VALID_GUIDE_CATEGORIES: readonly GuideCategory[] = [
  "buying_guide",
  "barter",
  "partnership",
  "rent",
  "neighborhood",
  "legal",
] as const;

export const VALID_PROPERTY_TYPES_SEO: readonly string[] = [
  "آپارتمان",
  "ویلایی",
  "زمین",
  "باغ",
  "کلنگی",
] as const;

export function getSeoSiteUrl(): string {
  return getSiteUrl("https://yekhoone.ir").replace(/\/+$/, "");
}

export function toAbsoluteUrl(pathOrUrl: string): string {
  const raw = String(pathOrUrl || "").trim();
  if (!raw) return getSeoSiteUrl();
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = getSeoSiteUrl();
  return `${base}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export function safeDecodeSegment(segment: string): string {
  const raw = String(segment || "").trim();
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw;
  }
}

export function normalizeGeoToken(input: string): string {
  return safeDecodeSegment(input)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f]/g, " ")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeSeoSlug(input: string): string {
  const cleaned = safeDecodeSegment(input)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f]/g, "-")
    .replace(/[^a-zA-Z0-9\u0600-\u06FF\s_-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return cleaned.slice(0, 120);
}

export function buildPropertySlug(
  title: string,
  district?: string | null,
  city?: string | null
): string {
  const parts = [title];
  const normTitle = normalizeSeoSlug(title);
  if (district && !normTitle.includes(normalizeSeoSlug(district))) {
    parts.push(district);
  }
  if (city && district && city !== district && !normTitle.includes(normalizeSeoSlug(city))) {
    parts.push(city);
  }
  const combined = normalizeSeoSlug(parts.filter(Boolean).join(" "));
  return combined.slice(0, 90) || "ملک";
}

export function toUrlSegment(name: string): string {
  const slugified = String(name || "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return encodeURIComponent(slugified);
}

export function resolveCityIntentSlug(raw: string): CityIntentMeta | null {
  const decoded = safeDecodeSegment(raw)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\u200f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
  return CITY_INTENT_SLUGS[decoded] || null;
}

export function resolveProvinceFromParam(raw: string): IranProvinceData | null {
  const target = normalizeGeoToken(raw);
  if (!target) return null;
  return (
    IRAN_PROVINCES.find(
      (p) =>
        normalizeGeoToken(p.name) === target ||
        normalizeGeoToken(p.name).replace(/\s+/g, "") === target.replace(/\s+/g, "")
    ) || null
  );
}

export function resolveCityFromParam(
  provinceData: IranProvinceData,
  raw: string
): string | null {
  const target = normalizeGeoToken(raw);
  if (!target) return null;
  return (
    provinceData.cities.find(
      (c) =>
        normalizeGeoToken(c) === target ||
        normalizeGeoToken(c).replace(/\s+/g, "") === target.replace(/\s+/g, "")
    ) || null
  );
}

export function resolveCityGloballyFromParam(
  raw: string
): { province: string; city: string } | null {
  const target = normalizeGeoToken(raw);
  if (!target) return null;
  for (const prov of IRAN_PROVINCES) {
    const match = prov.cities.find(
      (c) =>
        normalizeGeoToken(c) === target ||
        normalizeGeoToken(c).replace(/\s+/g, "") === target.replace(/\s+/g, "")
    );
    if (match) return { province: prov.name, city: match };
  }
  return null;
}

export function isValidDealSeoSlug(raw: string): raw is DealSeoSlug {
  return (VALID_DEAL_SEO_SLUGS as readonly string[]).includes(raw);
}

export function buildExploreProvinceUrl(province: string): string {
  return `/explore/${toUrlSegment(province)}`;
}

export function buildExploreCityUrl(
  province: string,
  city: string,
  query?: { deal?: string; propertyType?: string; page?: number }
): string {
  const base = `/explore/${toUrlSegment(province)}/${toUrlSegment(city)}`;
  if (!query) return base;
  const params = new URLSearchParams();
  if (query.deal && isValidDealSeoSlug(query.deal)) params.set("deal", query.deal);
  if (query.propertyType && query.propertyType.trim()) {
    params.set("propertyType", query.propertyType.trim());
  }
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildExploreIntentUrl(
  province: string,
  city: string,
  intentSlug: string
): string {
  return `/explore/${toUrlSegment(province)}/${toUrlSegment(city)}/${encodeURIComponent(intentSlug)}`;
}

export function buildExploreDistrictUrl(
  province: string,
  city: string,
  district: string,
  query?: { deal?: string; page?: number }
): string {
  const base = `/explore/${toUrlSegment(province)}/${toUrlSegment(city)}/${toUrlSegment(district)}`;
  if (!query) return base;
  const params = new URLSearchParams();
  if (query.deal && isValidDealSeoSlug(query.deal)) params.set("deal", query.deal);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function buildExploreDistrictIntentUrl(
  province: string,
  city: string,
  district: string,
  intentSlug: string
): string {
  return `/explore/${toUrlSegment(province)}/${toUrlSegment(city)}/${toUrlSegment(district)}/${encodeURIComponent(intentSlug)}`;
}

export function buildExploreDealUrl(dealType: DealSeoSlug): string {
  return `/explore/deal/${encodeURIComponent(dealType)}`;
}

export function buildPriceIndexUrl(city?: string): string {
  if (!city) return "/price-index";
  return `/price-index/${toUrlSegment(city)}`;
}

export function buildPropertyUrl(
  id: number,
  slugOrTitle?: string | null,
  district?: string | null,
  city?: string | null
): string {
  if (!slugOrTitle) return `/property/${id}`;
  const slug = buildPropertySlug(slugOrTitle, district, city);
  return `/property/${id}/${encodeURIComponent(slug)}`;
}

export function buildAgencyUrl(id: string): string {
  return `/agencies/${encodeURIComponent(id)}`;
}

export function buildGuideUrl(slug: string): string {
  return `/guide/${encodeURIComponent(slug)}`;
}

export function toFaDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function parsePublicImageUrls(imagesJson: string | null | undefined): string[] {
  if (!imagesJson) return [];
  try {
    const parsed = JSON.parse(imagesJson);
    if (!Array.isArray(parsed)) return [];
    const results: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith("data:") || trimmed.startsWith("javascript:")) continue;
      if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) {
        results.push(toAbsoluteUrl(trimmed));
      }
    }
    return Array.from(new Set(results)).slice(0, 8);
  } catch {
    return [];
  }
}

export function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());
  } catch {
    return [];
  }
}

export function formatTomansCompactFa(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "توافقی";
  if (amount >= 1_000_000_000) {
    const billions = amount / 1_000_000_000;
    const rounded = billions >= 10 ? Math.round(billions) : Number(billions.toFixed(1));
    return `${rounded.toLocaleString("fa-IR")} میلیارد تومان`;
  }
  if (amount >= 1_000_000) {
    const millions = Math.round(amount / 1_000_000);
    return `${millions.toLocaleString("fa-IR")} میلیون تومان`;
  }
  return `${Math.round(amount).toLocaleString("fa-IR")} تومان`;
}

export function buildExploreOgImageUrl(params: {
  province?: string;
  city?: string;
  district?: string;
  deal?: string;
  intent?: string;
  mode?: "price-index";
}): string {
  const qs = new URLSearchParams();
  if (params.province) qs.set("province", params.province);
  if (params.city) qs.set("city", params.city);
  if (params.district) qs.set("district", params.district);
  if (params.deal) qs.set("deal", params.deal);
  if (params.intent) qs.set("intent", params.intent);
  if (params.mode) qs.set("mode", params.mode);
  const s = qs.toString();
  return s ? `/api/og/explore?${s}` : "/api/og/explore";
}
