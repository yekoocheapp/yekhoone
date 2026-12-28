export type ModuleStatus = "enabled" | "readonly" | "disabled";

export type ModuleCategory =
  | "communications"
  | "marketplace"
  | "tools"
  | "operations";

export type ModulePlatform = "web" | "api" | "mobile";

export type ModuleId =
  | "neshasst"
  | "liveChat"
  | "messengerBots"
  | "propertySubmission"
  | "barter"
  | "partnership"
  | "agencies"
  | "mapAtlas"
  | "favorites"
  | "savedSearches"
  | "mortgageCalculator"
  | "reportsAndModeration"
  | "supportTickets"
  | "payments"
  | "classicAuth"
  | "appDownloadPromo"
  | "aiModeration";

export interface CoreKernelItem {
  id: string;
  label: string;
  description: string;
}

export interface ModuleDefinition {
  id: ModuleId;
  label: string;
  description: string;
  category: ModuleCategory;
  supportsReadOnly: boolean;
  defaultDisabledMessage: string;
  defaultReadOnlyMessage?: string;
  platforms: readonly ModulePlatform[];
  softDependencies?: readonly ModuleId[];
  legacyCmsFlagKey?: string;
  impactWarning?: string;
}

export interface ModuleRuntimeState {
  id: ModuleId;
  status: ModuleStatus;
  customMessage: string | null;
  adminBypass: boolean;
  updatedAt: string | null;
  updatedByName?: string | null;
}

export type ModuleStateMap = Record<ModuleId, ModuleRuntimeState>;

export interface EffectiveModulesResponse {
  success: boolean;
  version: number;
  updatedAt: string;
  modules: ModuleStateMap;
}

export interface ModuleAccessResult {
  allowed: boolean;
  status: ModuleStatus;
  bypassedByAdmin: boolean;
  reason: string | null;
}

export const VALID_MODULE_STATUSES: readonly ModuleStatus[] = [
  "enabled",
  "readonly",
  "disabled",
] as const;

export const MODULE_CATEGORY_LABELS: Record<ModuleCategory, string> = {
  communications: "ارتباطات و تعاملات",
  marketplace: "بازار و معاملات",
  tools: "ابزارهای کاربر",
  operations: "پشتیبانی، پرداخت و امنیت",
};

export const CORE_KERNEL_MODULES: readonly CoreKernelItem[] = [
  {
    id: "kernel-auth",
    label: "احراز هویت پایه (OTP و نشست کاربری)",
    description: "ورود پیامکی یک‌بارمصرف، مدیریت نشست و توکن‌ها همیشه فعال می‌ماند.",
  },
  {
    id: "kernel-listings",
    label: "هسته نمایش و جستجوی آگهی‌ها",
    description: "مشاهده صفحه اصلی، جستجو و جزئیات فایل‌های منتشرشده همیشه در دسترس است.",
  },
  {
    id: "kernel-admin",
    label: "پنل مدیریت ارشد و ثبت وقایع",
    description: "دروازه مخفی مدیریت، AuditLog و مرکز کنترل ماژول‌ها ضدقفل‌شدن هستند.",
  },
  {
    id: "kernel-security",
    label: "امنیت پایه و سلامت سامانه",
    description: "محافظت CSRF، محدودسازی نرخ درخواست (Rate Limit) و مسیر سلامت سرور.",
  },
] as const;

export const MODULE_REGISTRY: readonly ModuleDefinition[] = [
  {
    id: "neshasst",
    label: "اتاق نشست آنلاین قرارداد (WebRTC)",
    description:
      "ایجاد، شرکت و هماهنگی اتاق‌های نشست صوتی/تصویری میان مالک، متقاضی، مشاور و سرپرست آژانس.",
    category: "communications",
    supportsReadOnly: true,
    defaultDisabledMessage:
      "سرویس اتاق نشست آنلاین قرارداد به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است.",
    defaultReadOnlyMessage:
      "اتاق نشست در حالت فقط‌خواندنی است؛ مشاهده تاریخچه مجاز است اما ایجاد یا برقراری نشست جدید موقتاً متوقف شده است.",
    platforms: ["web", "api", "mobile"],
    softDependencies: ["liveChat"],
    legacyCmsFlagKey: "enableNeshasst",
    impactWarning:
      "با غیرفعال‌سازی این ماژول، اتاق‌های نشست زنده فعلی به‌صورت خودکار و تمیز قطع شده و تمام دکمه‌ها و مسیرهای ورود در وب و موبایل مخفی می‌شوند.",
  },
  {
    id: "liveChat",
    label: "چت و گفتگوی زنده درون‌سایتی",
    description:
      "آغاز گفتگو، ارسال پیام، پیوست فایل، ویرایش/حذف پیام و مسدودسازی مخاطب میان کاربران.",
    category: "communications",
    supportsReadOnly: true,
    defaultDisabledMessage:
      "سرویس گفتگوی زنده (چت) به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است.",
    defaultReadOnlyMessage:
      "چت زنده در حالت فقط‌خواندنی است؛ مشاهده تاریخچه گفتگوها باز است اما ارسال پیام یا آغاز گفتگوی جدید موقتاً متوقف شده است.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enableLiveChat",
    impactWarning:
      "با غیرفعال‌سازی چت، تب «چت» در اپلیکیشن موبایل مخفی و دریافت دوره‌ای پیام‌ها متوقف می‌شود؛ اعلان‌های رسمی سامانه همچنان فعال می‌مانند.",
  },
  {
    id: "messengerBots",
    label: "بات‌های پیام‌رسان",
    description:
      "اتصال و دریافت گوش‌به‌زنگ در تلگرام، بله، روبیکا، ایتا و واتساپ.",
    category: "communications",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "سرویس بات‌های پیام‌رسان به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است.",
    platforms: ["web", "api"],
    legacyCmsFlagKey: "enableMessengerBots",
    impactWarning:
      "بخش معرفی و اتصال ربات‌های پیام‌رسان مخفی شده و پردازش وب‌هوک‌ها متوقف می‌شود.",
  },
  {
    id: "propertySubmission",
    label: "ثبت، ویرایش و ارتقای آگهی ملکی",
    description:
      "ثبت فایل جدید، ویرایش آگهی‌های موجود و ارتقا/نردبان فایل‌ها توسط مالکان و مشاوران.",
    category: "marketplace",
    supportsReadOnly: true,
    defaultDisabledMessage:
      "ثبت و مدیریت فایل‌های ملکی جدید به‌صورت موقت توسط مدیریت سامانه متوقف شده است.",
    defaultReadOnlyMessage:
      "بخش ثبت آگهی در حالت فقط‌خواندنی است؛ نمایش و جستجوی آگهی‌های قبلی کاملاً باز است.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enablePropertySubmission",
    impactWarning:
      "جستجو و مشاهده آگهی‌های فعلی سالم می‌ماند، اما ثبت و ویرایش آگهی جدید متوقف می‌شود.",
  },
  {
    id: "barter",
    label: "بازار تهاتر و معاوضه ملک",
    description: "نمایش تب، فیلتر و پیشنهادهای تهاتر و معاوضه املاک.",
    category: "marketplace",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "بخش بازار تهاتر و معاوضه ملک به‌صورت موقت غیرفعال شده است.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enableBarter",
  },
  {
    id: "partnership",
    label: "مشارکت در ساخت و املاک کلنگی",
    description: "نمایش تب، فیلتر و فایل‌های مشارکت در ساخت.",
    category: "marketplace",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "بخش مشارکت در ساخت به‌صورت موقت غیرفعال شده است.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enablePartnership",
  },
  {
    id: "agencies",
    label: "آژانس‌ها، دپارتمان‌ها و مدیریت مشاوران",
    description: "مدیریت تیم مشاوران، ارسال دعوت‌نامه و عضویت در دپارتمان‌های املاک.",
    category: "marketplace",
    supportsReadOnly: true,
    defaultDisabledMessage:
      "بخش مدیریت آژانس‌ها و دعوت مشاوران به‌صورت موقت غیرفعال شده است.",
    defaultReadOnlyMessage:
      "بخش دپارتمان‌ها در حالت فقط‌خواندنی است؛ مشاهده لیست قبلی مجاز است اما افزودن/حذف مشاور متوقف شده است.",
    platforms: ["web", "api", "mobile"],
  },
  {
    id: "mapAtlas",
    label: "اطلس نقشه هوشمند ایران",
    description: "کاوش پلاک‌به‌پلاک املاک روی نقشه هوشمند ۲ بعدی در وب و موبایل.",
    category: "tools",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "اطلس نقشه هوشمند به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enableMapAtlas",
  },
  {
    id: "favorites",
    label: "نشان‌شده‌ها و علاقه‌مندی‌ها",
    description: "افزودن آگهی به لیست علاقه‌مندی‌ها و مشاهده صفحه نشان‌شده‌ها.",
    category: "tools",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "بخش نشان‌شده‌ها به‌صورت موقت غیرفعال شده است.",
    platforms: ["web", "api", "mobile"],
  },
  {
    id: "savedSearches",
    label: "ذخیره جستجو و گوش‌به‌زنگ هوشمند",
    description: "ذخیره فیلترهای جستجو و دریافت اعلان هنگام ثبت فایل مشابه.",
    category: "tools",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "سرویس ذخیره جستجو و گوش‌به‌زنگ هوشمند به‌صورت موقت غیرفعال شده است.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enableSavedSearches",
  },
  {
    id: "mortgageCalculator",
    label: "ماشین‌حساب تبدیل رهن و اجاره",
    description: "محاسبه‌گر هوشمند تبدیل ودیعه و اجاره در صفحه اصلی و جزئیات ملک.",
    category: "tools",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "ابزار ماشین‌حساب رهن و اجاره به‌صورت موقت غیرفعال شده است.",
    platforms: ["web", "mobile"],
    legacyCmsFlagKey: "enableMortgageCalculator",
  },
  {
    id: "reportsAndModeration",
    label: "گزارش تخلف و اعلام ناموجودی ملک",
    description: "ثبت گزارش تخلف روی آگهی/چت و یادآوری ناموجودی ملک توسط کاربران.",
    category: "operations",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "ثبت گزارش تخلف جدید به‌صورت موقت غیرفعال شده است.",
    platforms: ["web", "api", "mobile"],
  },
  {
    id: "supportTickets",
    label: "تیکت پشتیبانی و ثبت اعتراض (Appeal)",
    description: "ارسال تیکت عمومی و ثبت درخواست اعتراض به تعلیق حساب یا آگهی.",
    category: "operations",
    supportsReadOnly: true,
    defaultDisabledMessage:
      "سامانه تیکت پشتیبانی به‌صورت موقت غیرفعال شده است.",
    defaultReadOnlyMessage:
      "تیکت پشتیبانی در حالت فقط‌خواندنی است؛ مشاهده تیکت‌های قبلی باز است اما ثبت تیکت جدید متوقف شده است.",
    platforms: ["web", "api", "mobile"],
  },
  {
    id: "payments",
    label: "پرداخت آنلاین و درگاه بانکی",
    description: "فرایندهای پرداخت اینترنتی، فاکتورها و ارتقای پولی آگهی‌ها.",
    category: "operations",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "درگاه پرداخت آنلاین به‌صورت موقت توسط مدیریت سامانه غیرفعال شده است.",
    platforms: ["web", "api"],
    softDependencies: ["propertySubmission"],
  },
  {
    id: "classicAuth",
    label: "ورود و ثبت‌نام کلاسیک (رمز عبور)",
    description:
      "امکان ثبت‌نام و ورود با رمز عبور در کنار ورود پیامکی OTP (خاموش کردن آن سایت را به حالت صرفاً OTP می‌برد).",
    category: "operations",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "ورود با رمز عبور موقتاً غیرفعال است. لطفاً از ورود پیامکی (OTP) استفاده کنید.",
    platforms: ["web", "api", "mobile"],
    legacyCmsFlagKey: "enableClassicAuth",
  },
  {
    id: "appDownloadPromo",
    label: "معرفی و دانلود اپلیکیشن موبایل",
    description: "نمایش صفحه /app، دکمه دانلود اپ و بنرهای معرفی نسخه اندروید و iOS.",
    category: "operations",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "صفحه معرفی و دانلود اپلیکیشن موبایل به‌صورت موقت غیرفعال است.",
    platforms: ["web"],
    legacyCmsFlagKey: "enableAppDownloadPromo",
  },
  {
    id: "aiModeration",
    label: "موتور تحلیل و ممیزی هوشمند آگهی‌ها",
    description:
      "بررسی خودکار ریسک آگهی‌ها؛ در حالت خاموش، آگهی‌ها مستقیماً برای ممیزی دستی ادمین ارسال می‌شوند.",
    category: "operations",
    supportsReadOnly: false,
    defaultDisabledMessage:
      "موتور تحلیل هوشمند آگهی‌ها به‌صورت موقت غیرفعال است.",
    platforms: ["api"],
  },
] as const;

export const MODULE_BY_ID: Record<ModuleId, ModuleDefinition> = MODULE_REGISTRY.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ModuleId, ModuleDefinition>
);

export const LEGACY_FLAG_TO_MODULE_ID: Record<string, ModuleId> = MODULE_REGISTRY.reduce(
  (acc, item) => {
    if (item.legacyCmsFlagKey) {
      acc[item.legacyCmsFlagKey] = item.id;
    }
    return acc;
  },
  {} as Record<string, ModuleId>
);

export const DEFAULT_MODULE_STATES: ModuleStateMap = MODULE_REGISTRY.reduce(
  (acc, item) => {
    acc[item.id] = {
      id: item.id,
      status: "enabled",
      customMessage: null,
      adminBypass: true,
      updatedAt: null,
      updatedByName: null,
    };
    return acc;
  },
  {} as ModuleStateMap
);

export function isValidModuleId(value: unknown): value is ModuleId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MODULE_BY_ID, value);
}

export function isValidModuleStatus(value: unknown): value is ModuleStatus {
  return (
    typeof value === "string" &&
    (VALID_MODULE_STATUSES as readonly string[]).includes(value)
  );
}

export function evaluateModuleAccess(
  modules: Partial<ModuleStateMap> | null | undefined,
  moduleId: ModuleId,
  options?: { isAdmin?: boolean; write?: boolean }
): ModuleAccessResult {
  const def = MODULE_BY_ID[moduleId];
  const state = modules?.[moduleId];
  const status: ModuleStatus =
    state && isValidModuleStatus(state.status) ? state.status : "enabled";
  const adminBypass = state ? Boolean(state.adminBypass) : true;
  const customMessage = state?.customMessage?.trim() || null;

  if (status === "enabled") {
    return { allowed: true, status, bypassedByAdmin: false, reason: null };
  }

  if (options?.isAdmin && adminBypass) {
    return { allowed: true, status, bypassedByAdmin: true, reason: null };
  }

  if (status === "readonly") {
    if (options?.write) {
      return {
        allowed: false,
        status,
        bypassedByAdmin: false,
        reason:
          customMessage ||
          def.defaultReadOnlyMessage ||
          def.defaultDisabledMessage,
      };
    }
    return { allowed: true, status, bypassedByAdmin: false, reason: null };
  }

  return {
    allowed: false,
    status,
    bypassedByAdmin: false,
    reason: customMessage || def.defaultDisabledMessage,
  };
}

export function isModuleEnabled(
  modules: Partial<ModuleStateMap> | null | undefined,
  moduleId: ModuleId,
  options?: { isAdmin?: boolean; write?: boolean }
): boolean {
  return evaluateModuleAccess(modules, moduleId, options).allowed;
}

export function canWriteModule(
  modules: Partial<ModuleStateMap> | null | undefined,
  moduleId: ModuleId,
  options?: { isAdmin?: boolean }
): boolean {
  return evaluateModuleAccess(modules, moduleId, { ...options, write: true }).allowed;
}
