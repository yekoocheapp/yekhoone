import crypto from "node:crypto";
import prisma from "./prisma";
import { recordAuditLog } from "./admin";
import { checkModuleAccess } from "./modules/moduleService";
import {
  NSFW_CRITICAL_THRESHOLD,
  NSFW_FLAG_THRESHOLD,
  scanPropertyImagesForNsfw
} from "./aiVisionNsfw";

export const MODERATION_ENGINE_VERSION = "v1.1-lite+nsfw";

export type ModerationVerdict = "approve" | "review" | "hold_soft" | "block_pending_review";
export type ReasonSeverity = "info" | "low" | "medium" | "high" | "critical";

export interface ModerationReason {
  code: string;
  severity: ReasonSeverity;
  weight: number;
  labelFa: string;
  detailFa: string;
}

export interface RejectionTemplate {
  key: string;
  label: string;
  text: string;
  suggestedStatus: "rejected" | "suspended" | "pending";
}

export const REJECTION_TEMPLATES: readonly RejectionTemplate[] = [
  {
    key: "unrealistic_price",
    label: "قیمت غیرواقعی / اشتباه",
    text: "قیمت اعلام‌شده با عرف محدوده و مشخصات ملک همخوانی ندارد. لطفاً قیمت واقعی را اصلاح و مجدداً ثبت نمایید.",
    suggestedStatus: "rejected"
  },
  {
    key: "irrelevant_image",
    label: "تصویر نامرتبط یا بنر",
    text: "تصاویر بارگذاری‌شده مرتبط با ملک نیستند یا حاوی بنر/کارت ویزیت تبلیغاتی هستند. لطفاً تصویر واقعی ملک را درج کنید.",
    suggestedStatus: "rejected"
  },
  {
    key: "duplicate_listing",
    label: "آگهی تکراری",
    text: "این فایل پیش‌تر در سامانه ثبت شده است. برای جلوگیری از تکرار، لطفاً از به‌روزرسانی آگهی قبلی استفاده کنید.",
    suggestedStatus: "rejected"
  },
  {
    key: "suspected_fraud",
    label: "مشکوک به کلاهبرداری",
    text: "آگهی جهت بررسی‌های تکمیلی و امنیتی موقتاً تعلیق شد. در صورت مالکیت واقعی، می‌توانید از طریق پشتیبانی اقدام کنید.",
    suggestedStatus: "suspended"
  },
  {
    key: "inappropriate_content",
    label: "محتوای نامناسب",
    text: "متن یا تصاویر آگهی مغایر با قوانین و شئونات سامانه یه‌خونه است و امکان انتشار آن وجود ندارد.",
    suggestedStatus: "suspended"
  },
  {
    key: "incomplete_specs",
    label: "نقص یا تناقض مشخصات",
    text: "برخی از مشخصات ثبت‌شده (مانند متراژ، تعداد خواب یا طبقه) با متن توضیحات تناقض دارد. لطفاً اطلاعات را اصلاح فرمایید.",
    suggestedStatus: "pending"
  }
] as const;

// ==================== PERSIAN NORMALIZATION ====================

const ARABIC_TO_PERSIAN_DIGITS: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"
};

const SPOKEN_DIGIT_MAP: Record<string, string> = {
  "صفر": "0", "یک": "1", "یه": "1", "دو": "2", "سه": "3", "چهار": "4",
  "چار": "4", "پنج": "5", "شش": "6", "شیش": "6", "هفت": "7", "هشت": "8", "نه": "9",
  "ده": "10", "یازده": "11", "دوازده": "12", "سیزده": "13", "چهارده": "14", "پانزده": "15",
  "شانزده": "16", "هفده": "17", "هجده": "18", "نوزده": "19",
  "بیست": "20", "سی": "30", "چهل": "40", "پنجاه": "50", "شصت": "60", "هفتاد": "70", "هشتاد": "80", "نود": "90",
  "صد": "100", "دویست": "200", "سیصد": "300", "چهارصد": "400", "پانصد": "500",
  "ششصد": "600", "هفتصد": "700", "هشتصد": "800", "نهصد": "900"
};

/**
 * Normalizes Persian/Arabic text for deterministic moderation matching:
 * - Unifies Yeh/Kaf/Heh variants
 * - Strips diacritics, tatweel, and invisible zero-width characters
 * - Converts Persian & Arabic digits to ASCII
 * - Collapses obfuscated single-letter spacing (e.g. "ک ل ا ه" -> "کلاه")
 */
export function normalizePersianForModeration(input: string): string {
  if (!input) return "";
  let s = input
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, " ")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[يیىئ]/g, "ی")
    .replace(/[كک]/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[آأإ]/g, "ا")
    .replace(/[۰-۹٠-٩]/g, (ch) => ARABIC_TO_PERSIAN_DIGITS[ch] ?? ch)
    .toLowerCase();

  // Remove punctuation inserted between letters/digits inside words
  s = s.replace(/([ا-یa-z0-9])[._\-*+~`'"]+([ا-یa-z0-9])/g, "$1$2");

  // Collapse runs of 3+ single Persian/Latin characters separated by spaces
  s = s.replace(/(?:^|\s)([ا-یa-z0-9])(?:\s+([ا-یa-z0-9])){2,}(?=\s|$)/g, (match) =>
    " " + match.replace(/\s+/g, "")
  );

  return s.replace(/\s+/g, " ").trim();
}

function extractSpokenPhonePattern(normalized: string): boolean {
  const words = normalized.split(" ");
  let streak = "";
  for (const w of words) {
    if (w === "و" && streak.length > 0) continue;
    if (Object.prototype.hasOwnProperty.call(SPOKEN_DIGIT_MAP, w)) {
      streak += SPOKEN_DIGIT_MAP[w];
      if (streak.includes("09") && streak.length >= 6) return true;
    } else {
      streak = "";
    }
  }
  return false;
}

export function parseMoneyTomans(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : null;

  const cleaned = String(raw)
    .replace(/[۰-۹٠-٩]/g, (ch) => ARABIC_TO_PERSIAN_DIGITS[ch] ?? ch)
    .replace(/,/g, "")
    .replace(/،/g, "")
    .trim();

  if (!cleaned || /توافق/.test(cleaned)) return null;

  const numMatch = cleaned.match(/\d+(?:\.\d+)?/);
  if (!numMatch) return null;
  const num = Number(numMatch[0]);
  if (!Number.isFinite(num) || num <= 0) return null;

  if (/میلیارد|ملیارد|billion/i.test(cleaned)) return Math.round(num * 1_000_000_000);
  if (/میلیون|ملیون|million/i.test(cleaned)) return Math.round(num * 1_000_000);
  if (/هزار/.test(cleaned)) return Math.round(num * 1_000);
  return Math.round(num);
}

export function computeTextFingerprint(title: string, description: string): string {
  const normalized = normalizePersianForModeration(`${title} ${description}`);
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 24);
}

function toWordTokens(text: string): Set<string> {
  const tokens = normalizePersianForModeration(text)
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  return new Set(tokens);
}

export function computeTextSimilarity(a: string, b: string): number {
  const setA = toWordTokens(a);
  const setB = toWordTokens(b);
  if (setA.size < 4 || setB.size < 4) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

// ==================== PURE RULE + STATS ENGINE ====================

const SCAM_PATTERNS: Array<{ re: RegExp; code: string; weight: number; labelFa: string; detailFa: string }> = [
  {
    re: /(بیعانه|پیش\s*پرداخت|واریز|کارت\s*به\s*کارت).{0,35}(قبل\s*از\s*بازدید|بدون\s*بازدید|فوری|رزرو|نگه\s*دارم|اولویت|برگشت)/,
    code: "scam_deposit_request",
    weight: 60,
    labelFa: "درخواست مشکوک بیعانه یا واریز",
    detailFa: "الگوی درخواست واریز وجه قبل از بازدید در متن شناسایی شد."
  },
  {
    re: /(سود\s*تضمینی|درآمد\s*تضمینی|دو\s*برابر\s*شدن|بازگشت\s*قطعی\s*سرمایه|قرعه\s*کشی)/,
    code: "scam_guaranteed_profit",
    weight: 45,
    labelFa: "وعده سود یا بازگشت تضمینی",
    detailFa: "عبارت وعده سود غیرمتعارف/تضمینی در متن وجود دارد."
  },
  {
    re: /\b\d{4}[\s\-]?\d{4}[\s\-]?\d{4}[\s\-]?\d{4}\b|\bir\s?\d{24}\b/i,
    code: "scam_bank_card",
    weight: 50,
    labelFa: "شماره کارت یا شبا در توضیحات",
    detailFa: "درج شماره کارت بانکی یا شبا داخل متن آگهی پرریسک است."
  }
];

const SPAM_PATTERNS: Array<{ re: RegExp; code: string; weight: number; labelFa: string; detailFa: string }> = [
  {
    re: /(ارز\s*دیجیتال|بیت\s*کوین|تتر|فارکس|پراپ|سیگنال|فالوور|لایک|ممبر\s*تلگرام|وام\s*فوری\s*بدون\s*ضامن)/,
    code: "spam_non_real_estate",
    weight: 50,
    labelFa: "تبلیغ نامرتبط با املاک",
    detailFa: "کلمات کلیدی تبلیغات غیرملکی (ارز دیجیتال/وام غیربانکی/شبکه اجتماعی) شناسایی شد."
  },
  {
    re: /(https?:\/\/|www\.|bit\.ly|t\.me\/|chat\.whatsapp|wa\.me|rubika\.ir\/|eitaa\.com\/|ble\.ir\/)/i,
    code: "scam_suspicious_url",
    weight: 30,
    labelFa: "لینک خارجی در توضیحات",
    detailFa: "وجود لینک خارجی یا دعوت به خروج از پلتفرم در متن آگهی."
  }
];

const ABUSIVE_RE = /(کیر|کص|کوس|جنده|لاشی|مادرجنده|کسکش|کونی|قرمساق|حرومزاده|fuck|bitch|porn|xxx|سکس|صیغه|ماساژ\s*ویژه)/i;

const PHONE_RE = /(?<!\d)0?9\d{9}(?!\d)|(?<!\d)09\d{2}[\s\-]?\d{3}[\s\-]?\d{4}(?!\d)/;
const MESSENGER_ID_RE = /(?:^|\s)@[a-zA-Z][a-zA-Z0-9_]{4,31}/;

const DISTRICT_KEYWORD_LIST = [
  "پونک", "سعادت اباد", "شهرک غرب", "ونک", "جردن", "ولنجک", "فرمانیه", "زعفرانیه",
  "نیاوران", "الهیه", "پاسداران", "هروی", "تهرانپارس", "نارمک", "پیروزی", "یوسف اباد",
  "امیر اباد", "صادقیه", "مرزداران", "جنت اباد", "اکباتان", "چیتگر", "ستارخان", "گیشا",
  "میرداماد", "قیطریه", "دروس", "اقدسیه", "کامرانیه", "قیام"
];

export interface PureListingInput {
  title: string;
  description: string;
  type: string; // sale | rent | barter | partnership
  propertyType: string;
  meters: number;
  bedrooms: number;
  floor: number;
  totalFloors: number;
  totalPrice?: string | number | null;
  deposit?: string | number | null;
  rent?: string | number | null;
  district?: string;
  city?: string;
  isBuyerRequest?: boolean;
  partnershipTerms?: {
    ownerSharePercent?: number | null;
    builderSharePercent?: number | null;
    netAreaMeters?: number | null;
  } | null;
  marketStats?: {
    sampleCount: number;
    medianPricePerMeter: number | null;
    medianDeposit: number | null;
    scopeLabel?: string; // e.g. "محله پونک" or "شهر تهران"
  } | null;
  duplicateMatch?: {
    propertyId: number;
    sameUser: boolean;
    similarity: number;
  } | null;
  trustScore?: number; // 0..100 (default 50)
}

export interface PureAnalysisResult {
  riskScore: number;
  verdict: ModerationVerdict;
  reasons: ModerationReason[];
  adminSummaryFa: string;
  userHintFa: string | null;
  textHash: string;
}

export function analyzeListingPure(input: PureListingInput): PureAnalysisResult {
  const reasons: ModerationReason[] = [];
  let hardVeto = false;
  let userHintFa: string | null = null;

  const combinedRaw = `${input.title || ""} ${input.description || ""}`;
  const normalized = normalizePersianForModeration(combinedRaw);
  const textHash = computeTextFingerprint(input.title || "", input.description || "");
  const trustScore = typeof input.trustScore === "number" ? Math.max(0, Math.min(100, Math.round(input.trustScore))) : 50;

  // 1. Abusive / Explicit text (Hard Veto)
  if (ABUSIVE_RE.test(normalized) || ABUSIVE_RE.test(combinedRaw)) {
    hardVeto = true;
    reasons.push({
      code: "abusive_language",
      severity: "critical",
      weight: 85,
      labelFa: "الفاظ نامناسب یا غیراخلاقی",
      detailFa: "محتوای نامناسب یا الفاظ غیرمجاز در عنوان یا توضیحات شناسایی شد."
    });
  }

  // 2. Scam patterns
  for (const pat of SCAM_PATTERNS) {
    if (pat.re.test(normalized) || pat.re.test(combinedRaw)) {
      if (pat.weight >= 60) hardVeto = true;
      reasons.push({
        code: pat.code,
        severity: pat.weight >= 55 ? "critical" : "high",
        weight: pat.weight,
        labelFa: pat.labelFa,
        detailFa: pat.detailFa
      });
    }
  }

  // 3. Spam & suspicious external links
  for (const pat of SPAM_PATTERNS) {
    if (pat.re.test(normalized) || pat.re.test(combinedRaw)) {
      reasons.push({
        code: pat.code,
        severity: "high",
        weight: pat.weight,
        labelFa: pat.labelFa,
        detailFa: pat.detailFa
      });
    }
  }

  // 4. Keyword stuffing (lots of Tehran districts packed into one description)
  let districtMentions = 0;
  for (const d of DISTRICT_KEYWORD_LIST) {
    if (normalized.includes(d)) districtMentions++;
  }
  if (districtMentions >= 6) {
    reasons.push({
      code: "keyword_stuffing",
      severity: "medium",
      weight: 28,
      labelFa: "پرکردن متن با نام محله‌های نامربوط",
      detailFa: `${districtMentions} نام محله مختلف در متن این آگهی تکرار شده است.`
    });
  }

  // 5. Off-platform phone / messenger ID (soft hint per agreed product rule!)
  const hasPhone =
    PHONE_RE.test(combinedRaw.replace(/[۰-۹٠-٩]/g, (c) => ARABIC_TO_PERSIAN_DIGITS[c] ?? c)) ||
    extractSpokenPhonePattern(normalized);
  const hasMessengerId = MESSENGER_ID_RE.test(combinedRaw);
  if (hasPhone || hasMessengerId) {
    reasons.push({
      code: "off_platform_contact_hint",
      severity: "low",
      weight: 10,
      labelFa: "درج شماره یا آیدی در متن",
      detailFa: "اطلاعات تماس مستقیم در توضیحات نوشته شده است (هشدار نرم)."
    });
    if (!userHintFa) {
      userHintFa = "برای امنیت و رعایت ساعت پاسخ‌گویی، بهتر است شماره تماس را به‌جای متن توضیحات در تنظیمات تماس آگهی قرار دهید.";
    }
  }

  // 6. Spec consistency checks (skip buyer requests where ranges differ)
  if (!input.isBuyerRequest) {
    if (input.meters > 0 && input.meters < 40 && input.bedrooms >= 3) {
      reasons.push({
        code: "spec_bedroom_meter_mismatch",
        severity: "medium",
        weight: 24,
        labelFa: "تناقض متراژ و تعداد خواب",
        detailFa: `متراژ ${input.meters} متر با ${input.bedrooms} اتاق خواب غیرمنطقی به نظر می‌رسد.`
      });
    }
    if (input.totalFloors > 0 && input.floor > input.totalFloors) {
      reasons.push({
        code: "spec_floor_mismatch",
        severity: "low",
        weight: 15,
        labelFa: "تناقض شماره طبقه",
        detailFa: `طبقه ${input.floor} از کل طبقات (${input.totalFloors}) بیشتر است.`
      });
    }
  }

  // 7. Partnership (JV) math sanity
  if (input.type === "partnership" && input.partnershipTerms) {
    const owner = Number(input.partnershipTerms.ownerSharePercent);
    const builder = Number(input.partnershipTerms.builderSharePercent);
    if (Number.isFinite(owner) && Number.isFinite(builder) && (owner > 0 || builder > 0)) {
      if (Math.abs(owner + builder - 100) > 2) {
        reasons.push({
          code: "jv_share_sum_invalid",
          severity: "medium",
          weight: 22,
          labelFa: "عدم جمع ۱۰۰ درصدی قدرالسهم مشارکت",
          detailFa: `مجموع درصد مالک (${owner}٪) و سازنده (${builder}٪) برابر ${owner + builder}٪ است.`
        });
      }
    }
    const netArea = Number(input.partnershipTerms.netAreaMeters);
    if (Number.isFinite(netArea) && netArea > 0 && input.meters > 0 && netArea > input.meters * 1.02) {
      reasons.push({
        code: "jv_net_area_exceeds_total",
        severity: "medium",
        weight: 22,
        labelFa: "مساحت خالص بزرگ‌تر از مساحت زمین",
        detailFa: `مساحت خالص پس از اصلاحی (${netArea} متر) از کل زمین (${input.meters} متر) بیشتر است.`
      });
    }
  }

  // 8. Market Price Outlier + Zero-Typo Helper
  if (input.marketStats && input.marketStats.sampleCount >= 5 && input.meters > 0) {
    const scope = input.marketStats.scopeLabel || input.district || "منطقه";
    if (input.type === "sale" && input.marketStats.medianPricePerMeter && input.marketStats.medianPricePerMeter > 0) {
      const total = parseMoneyTomans(input.totalPrice);
      if (total && total > 0) {
        const ppm = total / input.meters;
        const ratio = ppm / input.marketStats.medianPricePerMeter;
        if (ratio >= 0.06 && ratio <= 0.16) {
          reasons.push({
            code: "price_zero_typo_hint",
            severity: "medium",
            weight: 25,
            labelFa: "احتمال جاماندن یک صفر در قیمت",
            detailFa: `قیمت هر متر (${Math.round(ppm / 1_000_000)} م) حدود یک‌دهم میانه ${scope} است.`
          });
          userHintFa = `به نظر می‌رسد یکی از صفرهای قیمت کل جا مانده است (قیمت هر متر نسبت به میانگین ${scope} بسیار پایین است). لطفاً عدد را بررسی کنید.`;
        } else if (ratio < 0.45) {
          reasons.push({
            code: "price_outlier_low",
            severity: "medium",
            weight: 32,
            labelFa: "قیمت به‌شدت پایین‌تر از عرف",
            detailFa: `قیمت هر متر حدود ${Math.round((1 - ratio) * 100)}٪ پایین‌تر از میانه ${scope} (${input.marketStats.sampleCount} آگهی) است.`
          });
        } else if (ratio > 3.2) {
          reasons.push({
            code: "price_outlier_high",
            severity: "low",
            weight: 20,
            labelFa: "قیمت بسیار بالاتر از عرف",
            detailFa: `قیمت هر متر حدود ${ratio.toFixed(1)} برابر میانه ${scope} است.`
          });
        }
      }
    } else if (input.type === "rent" && input.marketStats.medianDeposit && input.marketStats.medianDeposit > 0) {
      const dep = parseMoneyTomans(input.deposit);
      if (dep && dep > 0) {
        const ratio = dep / input.marketStats.medianDeposit;
        if (ratio >= 0.06 && ratio <= 0.16 && !parseMoneyTomans(input.rent)) {
          reasons.push({
            code: "price_zero_typo_hint",
            severity: "medium",
            weight: 22,
            labelFa: "احتمال جاماندن یک صفر در رهن",
            detailFa: `مبلغ رهن حدود یک‌دهم میانه ${scope} است.`
          });
          userHintFa = `به نظر می‌رسد یکی از صفرهای مبلغ رهن جا مانده است. لطفاً مبلغ را بررسی کنید.`;
        }
      }
    }
  }

  // 9. Duplicate text match
  if (input.duplicateMatch && input.duplicateMatch.similarity >= 0.78) {
    const pct = Math.round(input.duplicateMatch.similarity * 100);
    if (input.duplicateMatch.sameUser) {
      reasons.push({
        code: "duplicate_text_same_user",
        severity: "medium",
        weight: 30,
        labelFa: "بازنشر آگهی تکراری توسط همین کاربر",
        detailFa: `متن با آگهی #${input.duplicateMatch.propertyId} (${pct}٪ شباهت) تقریباً یکسان است.`
      });
    } else {
      reasons.push({
        code: "duplicate_text_other_user",
        severity: "high",
        weight: 42,
        labelFa: "کپی متن آگهی کاربر دیگر",
        detailFa: `متن با آگهی #${input.duplicateMatch.propertyId} از حسابی دیگر (${pct}٪ شباهت) تطابق دارد.`
      });
    }
  }

  // Sum weights and apply modest Trust Score modifier (NEVER overrides hardVeto)
  let rawScore = reasons.reduce((sum, r) => sum + r.weight, 0);
  if (!hardVeto) {
    if (trustScore >= 80) {
      rawScore = Math.max(0, rawScore - 12);
    } else if (trustScore <= 25 && rawScore > 0) {
      rawScore = rawScore + 8;
    }
  }

  const riskScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  let verdict: ModerationVerdict = "approve";
  if (hardVeto || riskScore >= 75) {
    verdict = "block_pending_review";
  } else if (riskScore >= 50) {
    verdict = "hold_soft";
  } else if (riskScore >= 28) {
    verdict = "review";
  }

  const adminSummaryFa =
    reasons.length === 0
      ? `امتیاز ریسک ${riskScore}/100 — مورد مشکوکی در متن، مشخصات و قیمت مشاهده نشد (سالم).`
      : `امتیاز ریسک ${riskScore}/100 — ${reasons.length} مورد: ${reasons.map((r) => r.labelFa).join("، ")}.`;

  return {
    riskScore,
    verdict,
    reasons,
    adminSummaryFa,
    userHintFa,
    textHash
  };
}

// ==================== DB-AWARE TRUST, SHADOW SCAN & REPORTS ====================

export async function computeUserTrustScore(userId: string | null | undefined): Promise<number> {
  if (!userId) return 35;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        isVerified: true,
        createdAt: true,
        agency: { select: { isVerified: true } },
        developerProfile: { select: { isVerifiedDeveloper: true } },
        properties: {
          select: { moderationStatus: true },
          take: 50
        }
      }
    });

    if (!user) return 35;

    let score = 45;
    if (user.role === "admin") return 95;
    if (user.role === "agency" && user.agency?.isVerified) score += 32;
    else if (user.role === "developer" && user.developerProfile?.isVerifiedDeveloper) score += 32;
    else if (user.role === "agent" && user.isVerified) score += 15;
    else if (user.isVerified) score += 10;

    const ageDays = (Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays >= 90) score += 12;
    else if (ageDays >= 30) score += 8;
    else if (ageDays >= 7) score += 4;
    else if (ageDays < 2) score -= 12;

    const approvedCount = user.properties.filter((p) => p.moderationStatus === "approved").length;
    const badCount = user.properties.filter((p) =>
      p.moderationStatus === "rejected" || p.moderationStatus === "suspended"
    ).length;

    score += Math.min(12, approvedCount * 2);
    score -= Math.min(45, badCount * 15);

    return Math.max(5, Math.min(100, Math.round(score)));
  } catch {
    return 45;
  }
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

async function computeMarketStats(
  city: string,
  district: string,
  propertyType: string,
  type: string,
  excludeId: number
) {
  const candidates = await prisma.property.findMany({
    where: {
      id: { not: excludeId },
      moderationStatus: "approved",
      postKind: "property_listing",
      propertyType,
      type,
      district
    },
    select: { meters: true, totalPrice: true, deposit: true },
    take: 100
  });

  const rows = candidates.length >= 5
    ? candidates
    : await prisma.property.findMany({
        where: {
          id: { not: excludeId },
          moderationStatus: "approved",
          postKind: "property_listing",
          propertyType,
          type,
          city
        },
        select: { meters: true, totalPrice: true, deposit: true },
        take: 120
      });

  const scopeLabel = candidates.length >= 5 ? `محله ${district}` : `شهر ${city}`;
  if (rows.length < 5) {
    return { sampleCount: rows.length, medianPricePerMeter: null, medianDeposit: null, scopeLabel };
  }

  const ppms: number[] = [];
  const deps: number[] = [];
  for (const r of rows) {
    if (type === "sale" && r.meters > 0) {
      const total = parseMoneyTomans(r.totalPrice);
      if (total && total > 0) ppms.push(total / r.meters);
    } else if (type === "rent") {
      const dep = parseMoneyTomans(r.deposit);
      if (dep && dep > 0) deps.push(dep);
    }
  }

  return {
    sampleCount: type === "sale" ? ppms.length : deps.length,
    medianPricePerMeter: medianOf(ppms),
    medianDeposit: medianOf(deps),
    scopeLabel
  };
}

/**
 * Runs the experimental lightweight AI moderation engine in SHADOW MODE for a single property.
 * NEVER alters moderationStatus and NEVER throws (safe for fire-and-forget & batch scans).
 */
export async function runShadowModerationForProperty(propertyId: number) {
  try {
    const access = await checkModuleAccess("aiModeration", { isAdmin: false });
    if (!access.allowed) return null;

    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      include: { partnershipTerms: true }
    });
    if (!property) return null;

    const [trustScore, marketStats, recentOthers, nsfwResult] = await Promise.all([
      computeUserTrustScore(property.userId),
      computeMarketStats(property.city, property.district, property.propertyType, property.type, property.id),
      prisma.property.findMany({
        where: {
          id: { not: property.id },
          moderationStatus: { in: ["approved", "pending"] }
        },
        select: { id: true, userId: true, title: true, description: true },
        orderBy: { createdAt: "desc" },
        take: 150
      }),
      scanPropertyImagesForNsfw(property.images)
    ]);

    const currentCombined = `${property.title} ${property.description}`;
    let duplicateMatch: PureListingInput["duplicateMatch"] = null;
    for (const other of recentOthers) {
      const sim = computeTextSimilarity(currentCombined, `${other.title} ${other.description}`);
      if (sim >= 0.78 && (!duplicateMatch || sim > duplicateMatch.similarity)) {
        duplicateMatch = {
          propertyId: other.id,
          sameUser: Boolean(property.userId && other.userId === property.userId),
          similarity: sim
        };
      }
    }

    const analysis = analyzeListingPure({
      title: property.title,
      description: property.description,
      type: property.type,
      propertyType: property.propertyType,
      meters: property.meters,
      bedrooms: property.bedrooms,
      floor: property.floor,
      totalFloors: property.totalFloors,
      totalPrice: property.totalPrice,
      deposit: property.deposit,
      rent: property.rent,
      district: property.district,
      city: property.city,
      isBuyerRequest: property.postKind === "buyer_request",
      partnershipTerms: property.partnershipTerms
        ? {
            ownerSharePercent: property.partnershipTerms.ownerSharePercent,
            builderSharePercent: property.partnershipTerms.builderSharePercent,
            netAreaMeters: property.partnershipTerms.netAreaMeters
          }
        : null,
      marketStats,
      duplicateMatch,
      trustScore
    });

    // Merge local Vision NSFW scan results (Hard Veto — Trust Score NEVER overrides NSFW!)
    let finalRiskScore = analysis.riskScore;
    let finalVerdict = analysis.verdict;
    const finalReasons = [...analysis.reasons];

    if (nsfwResult.flaggedImages.length > 0) {
      const pct = Math.round(nsfwResult.maxNsfwScore * 100);
      const isCritical = nsfwResult.maxNsfwScore >= NSFW_CRITICAL_THRESHOLD;
      finalReasons.unshift({
        code: isCritical ? "nsfw_image_explicit" : "nsfw_image_suspicious",
        severity: isCritical ? "critical" : "high",
        weight: isCritical ? 95 : 55,
        labelFa: isCritical ? "تصویر مستهجن یا غیراخلاقی" : "تصویر مشکوک به محتوای نامناسب",
        detailFa: `${nsfwResult.flaggedImages.length} تصویر با اطمینان ${pct}٪ حاوی محتوای نامناسب تشخیص داده شد.`
      });

      finalRiskScore = Math.max(finalRiskScore, isCritical ? Math.max(95, pct) : Math.max(60, pct));
      if (isCritical || finalRiskScore >= 75) {
        finalVerdict = "block_pending_review";
      } else if (finalVerdict === "approve" || finalVerdict === "review") {
        finalVerdict = "hold_soft";
      }
    } else if (!nsfwResult.available && nsfwResult.error) {
      finalReasons.push({
        code: "nsfw_scan_unavailable",
        severity: "info",
        weight: 0,
        labelFa: "اسکن تصویر در دسترس نبود",
        detailFa: `بررسی محلی تصویر انجام نشد: ${nsfwResult.error.slice(0, 120)}`
      });
    } else if (nsfwResult.scannedCount > 0 && nsfwResult.maxNsfwScore >= NSFW_FLAG_THRESHOLD * 0.7) {
      finalReasons.push({
        code: "nsfw_image_borderline",
        severity: "low",
        weight: 15,
        labelFa: "تصویر مرزی (بازبینی پیشنهادی)",
        detailFa: `احتمال نامناسب بودن تصویر ${Math.round(nsfwResult.maxNsfwScore * 100)}٪ است.`
      });
      finalRiskScore = Math.min(100, finalRiskScore + 15);
      if (finalVerdict === "approve" && finalRiskScore >= 28) {
        finalVerdict = "review";
      }
    }

    const activeReasons = finalReasons.filter((r) => r.weight > 0);
    const finalSummaryFa =
      activeReasons.length === 0
        ? `امتیاز ریسک ${finalRiskScore}/100 — مورد مشکوکی در متن، تصاویر، مشخصات و قیمت مشاهده نشد (سالم).`
        : `امتیاز ریسک ${finalRiskScore}/100 — ${activeReasons.length} مورد: ${activeReasons.map((r) => r.labelFa).join("، ")}.`;

    const saved = await prisma.moderationAnalysis.upsert({
      where: { propertyId: property.id },
      create: {
        propertyId: property.id,
        mode: "shadow",
        riskScore: finalRiskScore,
        verdict: finalVerdict,
        reasonsJson: JSON.stringify(finalReasons),
        adminSummaryFa: finalSummaryFa,
        userHintFa: analysis.userHintFa,
        textHash: analysis.textHash,
        trustScore,
        engineVersion: MODERATION_ENGINE_VERSION
      },
      update: {
        riskScore: finalRiskScore,
        verdict: finalVerdict,
        reasonsJson: JSON.stringify(finalReasons),
        adminSummaryFa: finalSummaryFa,
        userHintFa: analysis.userHintFa,
        textHash: analysis.textHash,
        trustScore,
        engineVersion: MODERATION_ENGINE_VERSION
      }
    });

    return saved;
  } catch (err) {
    console.error("runShadowModerationForProperty error:", err);
    return null;
  }
}

async function sendOptionalAdminTelegramAlert(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text
      })
    });
  } catch {
    // Non-critical notification; ignore network errors
  }
}

/**
 * Weighted anti-sabotage report scorer.
 * - Weights each open reporter by account age & verified status.
 * - Detects coordinated new-account raids so competitors cannot silence real agencies.
 * - Soft-suspends an approved property ONLY when weighted score crosses threshold and NOT a raid.
 */
export async function evaluatePropertyReports(propertyId: number): Promise<{
  openCount: number;
  weightedScore: number;
  suspectedRaid: boolean;
  autoSuspended: boolean;
}> {
  const result = { openCount: 0, weightedScore: 0, suspectedRaid: false, autoSuspended: false };
  try {
    const access = await checkModuleAccess("aiModeration", { isAdmin: false });
    if (!access.allowed) return result;

    const [property, reports] = await Promise.all([
      prisma.property.findUnique({ where: { id: propertyId }, select: { id: true, title: true, userId: true, moderationStatus: true } }),
      prisma.report.findMany({
        where: {
          targetType: "property",
          targetId: String(propertyId),
          status: { in: ["pending", "reviewing"] }
        },
        include: {
          reporter: {
            select: {
              id: true,
              role: true,
              isVerified: true,
              createdAt: true,
              agency: { select: { isVerified: true } },
              developerProfile: { select: { isVerifiedDeveloper: true } }
            }
          }
        }
      })
    ]);

    if (!property || reports.length === 0) return result;

    // Deduplicate by reporterId
    const seen = new Set<string>();
    let newAccountCount = 0;
    let weightedScore = 0;

    for (const r of reports) {
      if (seen.has(r.reporterId)) continue;
      seen.add(r.reporterId);

      const ageDays = (Date.now() - r.reporter.createdAt.getTime()) / (1000 * 60 * 60 * 24);
      let weight = 0.7;
      if (r.reporter.agency?.isVerified || r.reporter.developerProfile?.isVerifiedDeveloper) weight = 1.3;
      else if (r.reporter.isVerified || ageDays >= 30) weight = 1.0;
      else if (ageDays < 3) {
        weight = 0.25;
        newAccountCount++;
      }

      if (["fraud", "inappropriate"].includes(r.reason)) weight *= 1.15;
      weightedScore += weight;
    }

    const openCount = seen.size;
    const suspectedRaid = openCount >= 3 && newAccountCount / openCount >= 0.6;
    weightedScore = Math.round(weightedScore * 100) / 100;

    result.openCount = openCount;
    result.weightedScore = weightedScore;
    result.suspectedRaid = suspectedRaid;

    // Ensure analysis record exists & update report score
    await runShadowModerationForProperty(propertyId);
    await prisma.moderationAnalysis.updateMany({
      where: { propertyId },
      data: { reportScore: weightedScore, suspectedRaid }
    });

    // Soft-suspend ONLY when NOT a suspected raid and weighted score is strong
    if (!suspectedRaid && openCount >= 3 && weightedScore >= 2.2 && property.moderationStatus === "approved") {
      await prisma.property.update({
        where: { id: propertyId },
        data: {
          moderationStatus: "suspended",
          moderationComment: "به دلیل دریافت چند گزارش مستقل، آگهی جهت بررسی تکمیلی موقتاً تعلیق شد."
        }
      });

      await recordAuditLog({
        actorId: "system-ai-guard",
        actorName: "نگهبان هوشمند یه‌خونه (v1-lite)",
        actorRole: "system",
        action: "PROPERTY_MODERATE",
        targetType: "Property",
        targetId: String(propertyId),
        details: {
          propertyId,
          propertyTitle: property.title,
          reason: "auto_suspend_weighted_reports",
          openCount,
          weightedScore
        }
      });

      if (property.userId) {
        await prisma.notification.create({
          data: {
            userId: property.userId,
            type: "system",
            title: "تعلیق موقت آگهی جهت بررسی",
            message: `آگهی «${property.title}» به دلیل دریافت چند گزارش کاربری موقتاً در صف بررسی قرار گرفت. در صورت بروز خطا می‌توانید از بخش پشتیبانی درخواست بازبینی ثبت کنید.`,
            propertyId
          }
        }).catch(() => {});
      }

      void sendOptionalAdminTelegramAlert(
        `⚠️ تعلیق خودکار آگهی #${propertyId}\n«${property.title}»\nگزارش‌های مستقل: ${openCount} | امتیاز وزن‌دار: ${weightedScore}`
      );

      result.autoSuspended = true;
    } else if (suspectedRaid) {
      void sendOptionalAdminTelegramAlert(
        `🛡 هشدار خرابکاری احتمالی (Raid) روی آگهی #${propertyId}\n«${property.title}»\n${newAccountCount} از ${openCount} گزارش مربوط به حساب‌های تازه‌ساخته‌شده است (آگهی تعلیق نشد).`
      );
    }

    return result;
  } catch (err) {
    console.error("evaluatePropertyReports error:", err);
    return result;
  }
}
