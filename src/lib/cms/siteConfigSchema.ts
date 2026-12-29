import { sanitizeNextUrl, sanitizeSafeMediaOrWebUrl } from "@/lib/urlSafety";
import type { CmsConfigSectionKey } from "./permissions";

export type HeaderNavIcon =
  | "smartphone"
  | "bot"
  | "map"
  | "sparkles"
  | "building"
  | "shield"
  | "link";

export type HeaderNavAccent = "emerald" | "sky" | "amber" | "violet" | "slate";
export type HeaderNavVisibility = "all" | "desktop_md" | "desktop_lg";
export type AnnouncementTheme = "amber" | "emerald" | "sky" | "rose";
export type FooterLinkAccent = "default" | "emerald" | "sky" | "amber";

export interface CmsHeaderNavItem {
  id: string;
  label: string;
  href: string;
  title?: string;
  icon: HeaderNavIcon;
  accent: HeaderNavAccent;
  enabled: boolean;
  visibility: HeaderNavVisibility;
  openInNewTab: boolean;
}

export interface CmsFooterLinkItem {
  id: string;
  label: string;
  href: string;
  accent: FooterLinkAccent;
  enabled: boolean;
  openInNewTab: boolean;
}

export interface CmsProvinceHeroOverride {
  src: string;
  alt: string;
  landmark: string;
}

export interface CmsFeatureFlags {
  enablePropertySubmission: boolean;
  enableNeshasst: boolean;
  enableLiveChat: boolean;
  enableClassicAuth: boolean;
  enableMessengerBots: boolean;
  enableMapAtlas: boolean;
  enableBarter: boolean;
  enablePartnership: boolean;
  enableMortgageCalculator: boolean;
  enableAppDownloadPromo: boolean;
  enableSavedSearches: boolean;
}

export interface SiteConfigData {
  hero: {
    badgeTemplate: string;
    headlineLine1: string;
    headlineLine2: string;
    subtitleTemplate: string;
    showMapCta: boolean;
    mapCtaTitleTemplate: string;
    mapCtaSubtitle: string;
    mapCtaHref: string;
    provinceArtworkOverrides: Record<string, CmsProvinceHeroOverride>;
  };
  header: {
    brandName: string;
    brandTagline: string;
    logoUrl: string;
    primaryCtaLabelDefault: string;
    primaryCtaLabelBuyer: string;
    navItems: CmsHeaderNavItem[];
  };
  announcementBar: {
    enabled: boolean;
    badgeText: string;
    text: string;
    linkLabel: string;
    linkHref: string;
    theme: AnnouncementTheme;
    dismissible: boolean;
    startsAt: string | null;
    endsAt: string | null;
  };
  footer: {
    brandTitle: string;
    brandSubtitle: string;
    supportPhone: string;
    supportEmail: string;
    officeAddress: string;
    links: CmsFooterLinkItem[];
    socialLinks: {
      telegram: string;
      instagram: string;
      eitaa: string;
      bale: string;
      whatsapp: string;
    };
    copyrightText: string;
  };
  maintenance: {
    enabled: boolean;
    title: string;
    message: string;
    estimatedReturnText: string;
    supportPhone: string;
    allowAdminBypass: true;
  };
  featureFlags: CmsFeatureFlags;
  seo: {
    siteTitle: string;
    metaDescription: string;
    ogTitle: string;
    ogDescription: string;
    ogImageUrl: string;
    allowIndexing: boolean;
    googleSiteVerification: string;
  };
}

export const CMS_SECTION_LABELS: Record<CmsConfigSectionKey, string> = {
  hero: "هیرو و صفحه اصلی",
  header: "هدر و منوها",
  announcementBar: "نوار اعلان سراسری",
  footer: "فوتر و اطلاعات تماس",
  maintenance: "حالت تعمیرات",
  featureFlags: "کلیدهای قابلیت",
  seo: "سئو و متادیتا",
};

export interface FeatureFlagDescriptor {
  key: keyof CmsFeatureFlags;
  label: string;
  description: string;
  category: "core" | "marketplace" | "channels" | "tools";
  apiGuarded: boolean;
}

export const FEATURE_FLAG_DESCRIPTORS: readonly FeatureFlagDescriptor[] = [
  {
    key: "enablePropertySubmission",
    label: "ثبت آگهی و فایل ملکی جدید",
    description:
      "نمایش دکمه ثبت ملک و پذیرش ثبت فایل جدید در API (در صورت خاموش بودن، تنها مدیران امکان ثبت دارند).",
    category: "core",
    apiGuarded: true,
  },
  {
    key: "enableClassicAuth",
    label: "ورود و ثبت‌نام کلاسیک (رمز عبور)",
    description:
      "امکان ثبت‌نام و ورود با رمز عبور در کنار ورود پیامکی OTP (خاموش کردن آن سایت را به حالت صرفاً OTP می‌برد).",
    category: "core",
    apiGuarded: true,
  },
  {
    key: "enableNeshasst",
    label: "اتاق نشست آنلاین قرارداد (۴ نفره)",
    description:
      "فعال‌سازی ایجاد و شرکت در اتاق‌های نشست آنلاین قرارداد میان مالک، متقاضی، مشاور و سرپرست آژانس.",
    category: "marketplace",
    apiGuarded: true,
  },
  {
    key: "enableLiveChat",
    label: "چت و گفتگوی زنده درون‌سایتی",
    description:
      "امکان آغاز گفتگو و ارسال پیام میان خریدار و آگهی‌دهنده در صفحه جزئیات ملک و پروفایل.",
    category: "marketplace",
    apiGuarded: true,
  },
  {
    key: "enableBarter",
    label: "بازار تهاتر و معاوضه ملک",
    description: "نمایش تب و فیلتر تهاتر در صفحه اصلی و دسترسی به پیشنهادهای تهاتر.",
    category: "marketplace",
    apiGuarded: false,
  },
  {
    key: "enablePartnership",
    label: "مشارکت در ساخت و املاک کلنگی",
    description: "نمایش تب و فیلتر مشارکت در ساخت در نوار جستجوی صفحه اصلی.",
    category: "marketplace",
    apiGuarded: false,
  },
  {
    key: "enableMapAtlas",
    label: "اطلس نقشه هوشمند ایران",
    description: "نمایش کارت دعوت اطلس نقشه در هیرو و سکشن معرفی نقشه ۲ بعدی در صفحه اصلی.",
    category: "tools",
    apiGuarded: false,
  },
  {
    key: "enableMortgageCalculator",
    label: "ماشین‌حساب تبدیل رهن و اجاره",
    description: "نمایش دکمه و پنجره محاسبه‌گر هوشمند تبدیل ودیعه و اجاره در نوار ابزار صفحه اصلی.",
    category: "tools",
    apiGuarded: false,
  },
  {
    key: "enableSavedSearches",
    label: "ذخیره فیلتر و گوش‌به‌زنگ هوشمند",
    description: "امکان ذخیره فیلترهای محله و دریافت اعلان خودکار هنگام ثبت فایل مشابه.",
    category: "tools",
    apiGuarded: true,
  },
  {
    key: "enableMessengerBots",
    label: "بات‌های پیام‌رسان (تلگرام، بله، روبیکا، ایتا)",
    description: "نمایش بخش معرفی و اتصال بات‌های هوشمند در هدر و سکشن اکوسیستم صفحه اصلی.",
    category: "channels",
    apiGuarded: true,
  },
  {
    key: "enableAppDownloadPromo",
    label: "معرفی و دانلود اپلیکیشن موبایل",
    description: "نمایش دکمه دانلود اپلیکیشن و سکشن معرفی نسخه اندروید/iOS در صفحه اصلی.",
    category: "channels",
    apiGuarded: false,
  },
] as const;

export const DEFAULT_SITE_CONFIG: SiteConfigData = {
  hero: {
    badgeTemplate: "پلتفرم یکپارچه معاملات مسکن، تهاتر و مشارکت در سراسر ایران ({city})",
    headlineLine1: "فراتر از یک جست‌وجو،",
    headlineLine2: "یک نقشه از فرصت‌ها",
    subtitleTemplate:
      "دسترسی بی‌واسطه به فایل‌های کارشناسی‌شده {city} با قابلیت کاوش پلاک‌به‌پلاک روی نقشه هوشمند، تور ویدیویی ۳۶۰ درجه، بازار تهاتر و قراردادهای مشارکت در ساخت.",
    showMapCta: true,
    mapCtaTitleTemplate: "اطلس نقشه هوشمند {city}",
    mapCtaSubtitle: "کاوش پلاک‌به‌پلاک و موقعیت زنده",
    mapCtaHref: "/map",
    provinceArtworkOverrides: {},
  },
  header: {
    brandName: "یه خونه",
    brandTagline: "سامانه هوشمند معاملات مسکن ایران",
    logoUrl: "/logo.jpg",
    primaryCtaLabelDefault: "ثبت ملک",
    primaryCtaLabelBuyer: "ثبت درخواست",
    navItems: [
      {
        id: "nav-app",
        label: "دانلود اپ",
        href: "/app",
        title: "دانلود اپلیکیشن اندروید و iOS یه خونه",
        icon: "smartphone",
        accent: "emerald",
        enabled: true,
        visibility: "desktop_md",
        openInNewTab: false,
      },
      {
        id: "nav-bots",
        label: "بات‌های هوشمند",
        href: "/#messenger-bots",
        title: "آموزش و اتصال بات‌های تلگرام، بله، روبیکا و ایتا",
        icon: "bot",
        accent: "sky",
        enabled: true,
        visibility: "desktop_lg",
        openInNewTab: false,
      },
    ],
  },
  announcementBar: {
    enabled: false,
    badgeText: "اطلاعیه",
    text: "",
    linkLabel: "",
    linkHref: "",
    theme: "amber",
    dismissible: true,
    startsAt: null,
    endsAt: null,
  },
  footer: {
    brandTitle: "یه خونه (YeKhoone)",
    brandSubtitle: "سامانه هوشمند معاملات مسکن و نقشه سراسر ایران",
    supportPhone: "",
    supportEmail: "",
    officeAddress: "",
    links: [
      {
        id: "ft-home",
        label: "صفحه اصلی",
        href: "/",
        accent: "default",
        enabled: true,
        openInNewTab: false,
      },
      {
        id: "ft-map",
        label: "اطلس نقشه",
        href: "/map",
        accent: "default",
        enabled: true,
        openInNewTab: false,
      },
      {
        id: "ft-apps",
        label: "اپلیکیشن موبایل",
        href: "/#mobile-apps",
        accent: "emerald",
        enabled: true,
        openInNewTab: false,
      },
      {
        id: "ft-bots",
        label: "بات‌های پیام‌رسان",
        href: "/#messenger-bots",
        accent: "sky",
        enabled: true,
        openInNewTab: false,
      },
      {
        id: "ft-algo",
        label: "الگوریتم عادلانه",
        href: "/#algorithm",
        accent: "default",
        enabled: true,
        openInNewTab: false,
      },
    ],
    socialLinks: {
      telegram: "",
      instagram: "",
      eitaa: "",
      bale: "",
      whatsapp: "",
    },
    copyrightText: "© ۱۴۰۵ کلیه حقوق برای پلتفرم «یه خونه» (yekhoone.ir) محفوظ است.",
  },
  maintenance: {
    enabled: false,
    title: "سامانه یه خونه در حال به‌روزرسانی فنی است",
    message:
      "تیم مهندسی یه خونه در حال ارتقای زیرساخت و بهبود کیفیت سرویس است. لطفاً دقایقی دیگر مجدداً تلاش فرمایید.",
    estimatedReturnText: "به‌زودی بازمی‌گردیم",
    supportPhone: "",
    allowAdminBypass: true,
  },
  featureFlags: {
    enablePropertySubmission: true,
    enableNeshasst: true,
    enableLiveChat: true,
    enableClassicAuth: true,
    enableMessengerBots: true,
    enableMapAtlas: true,
    enableBarter: true,
    enablePartnership: true,
    enableMortgageCalculator: true,
    enableAppDownloadPromo: true,
    enableSavedSearches: true,
  },
  seo: {
    siteTitle: "یه خونه | سامانه هوشمند املاک و نقشه سراسر ایران (YeKhoone)",
    metaDescription:
      "سامانه هوشمند و یکپارچه معاملات مسکن در ۳۱ استان و تمامی شهرها و شهرستان‌های ایران با نقشه هوشمند ۲ بعدی، تور مجازی املاک و اتاق نشست آنلاین قرارداد.",
    ogTitle: "یه خونه | سامانه هوشمند املاک سراسر ایران",
    ogDescription:
      "سامانه هوشمند معاملات مسکن در سراسر ایران با نقشه ۲ بعدی، تور مجازی ۳۶۰ درجه و عدالت شایسته‌محور.",
    ogImageUrl: "/tehran-night-hero.jpg",
    allowIndexing: true,
    googleSiteVerification: "",
  },
};

const VALID_HEADER_ICONS = new Set<HeaderNavIcon>([
  "smartphone",
  "bot",
  "map",
  "sparkles",
  "building",
  "shield",
  "link",
]);
const VALID_HEADER_ACCENTS = new Set<HeaderNavAccent>([
  "emerald",
  "sky",
  "amber",
  "violet",
  "slate",
]);
const VALID_HEADER_VISIBILITIES = new Set<HeaderNavVisibility>([
  "all",
  "desktop_md",
  "desktop_lg",
]);
const VALID_ANNOUNCEMENT_THEMES = new Set<AnnouncementTheme>([
  "amber",
  "emerald",
  "sky",
  "rose",
]);
const VALID_FOOTER_ACCENTS = new Set<FooterLinkAccent>([
  "default",
  "emerald",
  "sky",
  "amber",
]);

function cloneDefaults(): SiteConfigData {
  return JSON.parse(JSON.stringify(DEFAULT_SITE_CONFIG)) as SiteConfigData;
}

function cleanText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== "string") return fallback;
  // Strip ASCII control characters while preserving Persian text & normal whitespace
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

function cleanOptionalIsoDate(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw !== "string") return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/**
 * Validates a CMS image path (only safe relative paths like `/uploads/...`, `/province-heroes/...`, `/logo.jpg`
 * or strictly `https://images.unsplash.com/...` matching next.config.ts CSP/remotePatterns).
 */
export function sanitizeCmsImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (/[\u0000-\u001f\u007f<>\\]/.test(trimmed)) return null;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }

  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" && u.hostname.toLowerCase() === "images.unsplash.com") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

function validateLinkUrl(
  raw: unknown,
  fieldLabel: string,
  errors: string[],
  allowEmpty = false
): string {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") {
    errors.push(`نشانی اینترنتی در بخش «${fieldLabel}» نامعتبر است.`);
    return "";
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    if (allowEmpty) return "";
    errors.push(`نشانی اینترنتی در بخش «${fieldLabel}» نمی‌تواند خالی باشد.`);
    return "/";
  }
  const safe = sanitizeSafeMediaOrWebUrl(trimmed);
  if (!safe) {
    errors.push(
      `نشانی «${trimmed.slice(0, 60)}» در بخش «${fieldLabel}» ناامن یا نامعتبر است (فقط مسیر داخلی با / یا پروتکل http/https مجاز است).`
    );
    return "";
  }
  return safe;
}

/**
 * Validates and normalizes an untrusted SiteConfig payload against defaults (or an existing baseline).
 * Returns both normalized `data` and an `errors` list (non-empty when explicitly invalid/unsafe values are sent).
 */
export function validateAndSanitizeSiteConfig(
  input: unknown,
  baseline?: SiteConfigData
): { data: SiteConfigData; errors: string[] } {
  const base = baseline ? (JSON.parse(JSON.stringify(baseline)) as SiteConfigData) : cloneDefaults();
  const errors: string[] = [];

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { data: base, errors: ["ساختار داده تنظیمات سایت نامعتبر است."] };
  }

  const obj = input as Record<string, unknown>;

  // 1. HERO
  if (obj.hero && typeof obj.hero === "object" && !Array.isArray(obj.hero)) {
    const h = obj.hero as Record<string, unknown>;
    if (h.badgeTemplate !== undefined) {
      base.hero.badgeTemplate = cleanText(h.badgeTemplate, base.hero.badgeTemplate, 180);
    }
    if (h.headlineLine1 !== undefined) {
      const val = cleanText(h.headlineLine1, base.hero.headlineLine1, 80);
      if (!val) errors.push("خط اول تیتر اصلی هیرو نمی‌تواند خالی باشد.");
      else base.hero.headlineLine1 = val;
    }
    if (h.headlineLine2 !== undefined) {
      base.hero.headlineLine2 = cleanText(h.headlineLine2, base.hero.headlineLine2, 80);
    }
    if (h.subtitleTemplate !== undefined) {
      base.hero.subtitleTemplate = cleanText(h.subtitleTemplate, base.hero.subtitleTemplate, 360);
    }
    if (typeof h.showMapCta === "boolean") {
      base.hero.showMapCta = h.showMapCta;
    }
    if (h.mapCtaTitleTemplate !== undefined) {
      base.hero.mapCtaTitleTemplate = cleanText(
        h.mapCtaTitleTemplate,
        base.hero.mapCtaTitleTemplate,
        100
      );
    }
    if (h.mapCtaSubtitle !== undefined) {
      base.hero.mapCtaSubtitle = cleanText(h.mapCtaSubtitle, base.hero.mapCtaSubtitle, 120);
    }
    if (h.mapCtaHref !== undefined) {
      const rawHref = typeof h.mapCtaHref === "string" ? h.mapCtaHref.trim() : "";
      if (rawHref) {
        const safeInternal = sanitizeNextUrl(rawHref, "");
        if (!safeInternal) {
          errors.push("لینک کارت اطلس نقشه باید یک مسیر داخلی معتبر (شروع با /) باشد.");
        } else {
          base.hero.mapCtaHref = safeInternal;
        }
      }
    }
    if (
      h.provinceArtworkOverrides &&
      typeof h.provinceArtworkOverrides === "object" &&
      !Array.isArray(h.provinceArtworkOverrides)
    ) {
      const entries = Object.entries(h.provinceArtworkOverrides as Record<string, unknown>).slice(
        0,
        35
      );
      const nextOverrides: Record<string, CmsProvinceHeroOverride> = {};
      for (const [provRaw, rawArtwork] of entries) {
        const prov = cleanText(provRaw, "", 40);
        if (!prov || !rawArtwork || typeof rawArtwork !== "object") continue;
        const art = rawArtwork as Record<string, unknown>;
        const safeSrc = sanitizeCmsImageUrl(art.src);
        if (!safeSrc) {
          errors.push(`نشانی تصویر پس‌زمینه استان «${prov}» نامعتبر یا خارج از مسیر مجاز است.`);
          continue;
        }
        nextOverrides[prov] = {
          src: safeSrc,
          alt: cleanText(art.alt, `نمای اختصاصی استان ${prov}`, 160),
          landmark: cleanText(art.landmark, prov, 100),
        };
      }
      base.hero.provinceArtworkOverrides = nextOverrides;
    }
  }

  // 2. HEADER
  if (obj.header && typeof obj.header === "object" && !Array.isArray(obj.header)) {
    const hd = obj.header as Record<string, unknown>;
    if (hd.brandName !== undefined) {
      const bn = cleanText(hd.brandName, base.header.brandName, 50);
      if (!bn) errors.push("نام برند در هدر نمی‌تواند خالی باشد.");
      else base.header.brandName = bn;
    }
    if (hd.brandTagline !== undefined) {
      base.header.brandTagline = cleanText(hd.brandTagline, base.header.brandTagline, 100);
    }
    if (hd.logoUrl !== undefined) {
      const safeLogo = sanitizeCmsImageUrl(hd.logoUrl);
      if (!safeLogo) {
        errors.push("نشانی تصویر لوگوی هدر نامعتبر است (تنها مسیر داخلی یا آپلود CMS مجاز است).");
      } else {
        base.header.logoUrl = safeLogo;
      }
    }
    if (hd.primaryCtaLabelDefault !== undefined) {
      base.header.primaryCtaLabelDefault = cleanText(
        hd.primaryCtaLabelDefault,
        base.header.primaryCtaLabelDefault,
        32
      );
    }
    if (hd.primaryCtaLabelBuyer !== undefined) {
      base.header.primaryCtaLabelBuyer = cleanText(
        hd.primaryCtaLabelBuyer,
        base.header.primaryCtaLabelBuyer,
        32
      );
    }
    if (Array.isArray(hd.navItems)) {
      const cleaned: CmsHeaderNavItem[] = [];
      for (let i = 0; i < Math.min(hd.navItems.length, 8); i++) {
        const item = hd.navItems[i];
        if (!item || typeof item !== "object") continue;
        const it = item as Record<string, unknown>;
        const label = cleanText(it.label, "", 40);
        if (!label) {
          errors.push(`عنوان آیتم شماره ${i + 1} منوی هدر نمی‌تواند خالی باشد.`);
          continue;
        }
        const href = validateLinkUrl(it.href, `منوی هدر (${label})`, errors, false);
        if (!href) continue;
        const icon = VALID_HEADER_ICONS.has(it.icon as HeaderNavIcon)
          ? (it.icon as HeaderNavIcon)
          : "link";
        const accent = VALID_HEADER_ACCENTS.has(it.accent as HeaderNavAccent)
          ? (it.accent as HeaderNavAccent)
          : "slate";
        const visibility = VALID_HEADER_VISIBILITIES.has(it.visibility as HeaderNavVisibility)
          ? (it.visibility as HeaderNavVisibility)
          : "desktop_md";
        cleaned.push({
          id: cleanText(it.id, `nav-${i + 1}`, 40) || `nav-${i + 1}`,
          label,
          href,
          title: cleanText(it.title, label, 120),
          icon,
          accent,
          enabled: typeof it.enabled === "boolean" ? it.enabled : true,
          visibility,
          openInNewTab: Boolean(it.openInNewTab),
        });
      }
      base.header.navItems = cleaned;
    }
  }

  // 3. ANNOUNCEMENT BAR
  if (
    obj.announcementBar &&
    typeof obj.announcementBar === "object" &&
    !Array.isArray(obj.announcementBar)
  ) {
    const ab = obj.announcementBar as Record<string, unknown>;
    if (typeof ab.enabled === "boolean") base.announcementBar.enabled = ab.enabled;
    if (ab.badgeText !== undefined) {
      base.announcementBar.badgeText = cleanText(ab.badgeText, "", 32);
    }
    if (ab.text !== undefined) {
      base.announcementBar.text = cleanText(ab.text, "", 240);
    }
    if (ab.linkLabel !== undefined) {
      base.announcementBar.linkLabel = cleanText(ab.linkLabel, "", 48);
    }
    if (ab.linkHref !== undefined) {
      base.announcementBar.linkHref = validateLinkUrl(
        ab.linkHref,
        "لینک نوار اعلان",
        errors,
        true
      );
    }
    if (ab.theme !== undefined && VALID_ANNOUNCEMENT_THEMES.has(ab.theme as AnnouncementTheme)) {
      base.announcementBar.theme = ab.theme as AnnouncementTheme;
    }
    if (typeof ab.dismissible === "boolean") base.announcementBar.dismissible = ab.dismissible;
    if (ab.startsAt !== undefined) base.announcementBar.startsAt = cleanOptionalIsoDate(ab.startsAt);
    if (ab.endsAt !== undefined) base.announcementBar.endsAt = cleanOptionalIsoDate(ab.endsAt);

    if (
      base.announcementBar.startsAt &&
      base.announcementBar.endsAt &&
      new Date(base.announcementBar.endsAt) <= new Date(base.announcementBar.startsAt)
    ) {
      errors.push("زمان پایان نمایش نوار اعلان باید بعد از زمان شروع آن باشد.");
    }
    if (base.announcementBar.enabled && !base.announcementBar.text) {
      errors.push("هنگام فعال بودن نوار اعلان سراسری، وارد کردن متن اعلان الزامی است.");
    }
  }

  // 4. FOOTER
  if (obj.footer && typeof obj.footer === "object" && !Array.isArray(obj.footer)) {
    const ft = obj.footer as Record<string, unknown>;
    if (ft.brandTitle !== undefined) {
      base.footer.brandTitle = cleanText(ft.brandTitle, base.footer.brandTitle, 80);
    }
    if (ft.brandSubtitle !== undefined) {
      base.footer.brandSubtitle = cleanText(ft.brandSubtitle, base.footer.brandSubtitle, 160);
    }
    if (ft.supportPhone !== undefined) {
      base.footer.supportPhone = cleanText(ft.supportPhone, "", 32);
    }
    if (ft.supportEmail !== undefined) {
      base.footer.supportEmail = cleanText(ft.supportEmail, "", 100);
    }
    if (ft.officeAddress !== undefined) {
      base.footer.officeAddress = cleanText(ft.officeAddress, "", 200);
    }
    if (ft.copyrightText !== undefined) {
      base.footer.copyrightText = cleanText(ft.copyrightText, base.footer.copyrightText, 180);
    }
    if (Array.isArray(ft.links)) {
      const cleanedLinks: CmsFooterLinkItem[] = [];
      for (let i = 0; i < Math.min(ft.links.length, 12); i++) {
        const item = ft.links[i];
        if (!item || typeof item !== "object") continue;
        const it = item as Record<string, unknown>;
        const label = cleanText(it.label, "", 48);
        if (!label) {
          errors.push(`عنوان لینک شماره ${i + 1} فوتر نمی‌تواند خالی باشد.`);
          continue;
        }
        const href = validateLinkUrl(it.href, `لینک فوتر (${label})`, errors, false);
        if (!href) continue;
        const accent = VALID_FOOTER_ACCENTS.has(it.accent as FooterLinkAccent)
          ? (it.accent as FooterLinkAccent)
          : "default";
        cleanedLinks.push({
          id: cleanText(it.id, `ft-${i + 1}`, 40) || `ft-${i + 1}`,
          label,
          href,
          accent,
          enabled: typeof it.enabled === "boolean" ? it.enabled : true,
          openInNewTab: Boolean(it.openInNewTab),
        });
      }
      base.footer.links = cleanedLinks;
    }
    if (ft.socialLinks && typeof ft.socialLinks === "object" && !Array.isArray(ft.socialLinks)) {
      const sl = ft.socialLinks as Record<string, unknown>;
      const keys: Array<keyof SiteConfigData["footer"]["socialLinks"]> = [
        "telegram",
        "instagram",
        "eitaa",
        "bale",
        "whatsapp",
      ];
      for (const k of keys) {
        if (sl[k] !== undefined) {
          base.footer.socialLinks[k] = validateLinkUrl(
            sl[k],
            `شبکه اجتماعی ${k}`,
            errors,
            true
          );
        }
      }
    }
  }

  // 5. MAINTENANCE
  if (obj.maintenance && typeof obj.maintenance === "object" && !Array.isArray(obj.maintenance)) {
    const mt = obj.maintenance as Record<string, unknown>;
    if (typeof mt.enabled === "boolean") base.maintenance.enabled = mt.enabled;
    if (mt.title !== undefined) {
      base.maintenance.title = cleanText(mt.title, base.maintenance.title, 120);
    }
    if (mt.message !== undefined) {
      base.maintenance.message = cleanText(mt.message, base.maintenance.message, 500);
    }
    if (mt.estimatedReturnText !== undefined) {
      base.maintenance.estimatedReturnText = cleanText(mt.estimatedReturnText, "", 80);
    }
    if (mt.supportPhone !== undefined) {
      base.maintenance.supportPhone = cleanText(mt.supportPhone, "", 32);
    }
    // Security invariant: admins are ALWAYS allowed to bypass Maintenance Mode
    base.maintenance.allowAdminBypass = true;
  }

  // 6. FEATURE FLAGS
  if (obj.featureFlags && typeof obj.featureFlags === "object" && !Array.isArray(obj.featureFlags)) {
    const ff = obj.featureFlags as Record<string, unknown>;
    const flagKeys = Object.keys(DEFAULT_SITE_CONFIG.featureFlags) as Array<keyof CmsFeatureFlags>;
    for (const k of flagKeys) {
      if (typeof ff[k] === "boolean") {
        base.featureFlags[k] = ff[k] as boolean;
      }
    }
  }

  // 7. SEO
  if (obj.seo && typeof obj.seo === "object" && !Array.isArray(obj.seo)) {
    const s = obj.seo as Record<string, unknown>;
    if (s.siteTitle !== undefined) {
      const val = cleanText(s.siteTitle, base.seo.siteTitle, 140);
      if (!val) errors.push("عنوان اصلی سئوی سایت (Title) نمی‌تواند خالی باشد.");
      else base.seo.siteTitle = val;
    }
    if (s.metaDescription !== undefined) {
      base.seo.metaDescription = cleanText(s.metaDescription, base.seo.metaDescription, 320);
    }
    if (s.ogTitle !== undefined) {
      base.seo.ogTitle = cleanText(s.ogTitle, base.seo.ogTitle, 140);
    }
    if (s.ogDescription !== undefined) {
      base.seo.ogDescription = cleanText(s.ogDescription, base.seo.ogDescription, 320);
    }
    if (s.ogImageUrl !== undefined) {
      const safeOg = sanitizeCmsImageUrl(s.ogImageUrl);
      if (!safeOg) {
        errors.push("نشانی تصویر OpenGraph نامعتبر است (فقط مسیر داخلی یا آپلود CMS مجاز است).");
      } else {
        base.seo.ogImageUrl = safeOg;
      }
    }
    if (typeof s.allowIndexing === "boolean") {
      base.seo.allowIndexing = s.allowIndexing;
    }
    if (s.googleSiteVerification !== undefined) {
      const rawCode = String(s.googleSiteVerification ?? "").trim();
      base.seo.googleSiteVerification = rawCode
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 120);
    }
  }

  return { data: base, errors };
}

/**
 * Safely parses stored JSON from Prisma into a full SiteConfigData merged with defaults.
 */
export function parseStoredSiteConfig(rawJson?: string | null): SiteConfigData {
  if (!rawJson) return cloneDefaults();
  try {
    const parsed = JSON.parse(rawJson);
    return validateAndSanitizeSiteConfig(parsed).data;
  } catch {
    return cloneDefaults();
  }
}

/**
 * Computes which top-level CMS sections differ between two SiteConfigData objects.
 */
export function computeChangedSections(
  previous: SiteConfigData,
  next: SiteConfigData
): CmsConfigSectionKey[] {
  const keys: CmsConfigSectionKey[] = [
    "hero",
    "header",
    "announcementBar",
    "footer",
    "maintenance",
    "featureFlags",
    "seo",
  ];
  const changed: CmsConfigSectionKey[] = [];
  for (const key of keys) {
    if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) {
      changed.push(key);
    }
  }
  return changed;
}

export function interpolateCityTemplate(
  template: string,
  city: string,
  province: string
): string {
  return template.replace(/\{city\}/g, city).replace(/\{province\}/g, province);
}

export function isAnnouncementCurrentlyActive(
  bar: SiteConfigData["announcementBar"],
  now = new Date()
): boolean {
  if (!bar.enabled || !bar.text.trim()) return false;
  if (bar.startsAt) {
    const start = new Date(bar.startsAt);
    if (!Number.isNaN(start.getTime()) && now < start) return false;
  }
  if (bar.endsAt) {
    const end = new Date(bar.endsAt);
    if (!Number.isNaN(end.getTime()) && now > end) return false;
  }
  return true;
}
