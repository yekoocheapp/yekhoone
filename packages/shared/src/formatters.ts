import type { UserRole } from "./types";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function normalizeIranMobile(raw: string): string {
  const cleaned = toEnglishDigits(raw).replace(/[\s\-()]/g, "");
  if (cleaned.startsWith("+98")) return `0${cleaned.slice(3)}`;
  if (cleaned.startsWith("0098")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("98") && cleaned.length === 12) return `0${cleaned.slice(2)}`;
  if (cleaned.startsWith("9") && cleaned.length === 10) return `0${cleaned}`;
  return cleaned;
}

export function isValidIranMobile(raw: string): boolean {
  return /^09\d{9}$/.test(normalizeIranMobile(raw));
}

export function formatTomansShort(raw?: string | number | null): string {
  if (raw === null || raw === undefined || raw === "") return "توافقی";
  const digits = toEnglishDigits(String(raw)).replace(/[^\d.]/g, "");
  const num = Number(digits);
  if (!Number.isFinite(num) || num <= 0) return String(raw);

  if (num >= 1_000_000_000) {
    const b = num / 1_000_000_000;
    const formatted = Number.isInteger(b) ? b.toString() : b.toFixed(1).replace(/\.0$/, "");
    return `${toPersianDigits(formatted)} میلیارد`;
  }
  if (num >= 1_000_000) {
    const m = Math.round(num / 1_000_000);
    return `${toPersianDigits(m.toLocaleString("en-US"))} میلیون`;
  }
  return `${toPersianDigits(num.toLocaleString("en-US"))} تومان`;
}

export function parsePositiveTomans(raw?: string | number | null): number {
  if (raw === null || raw === undefined || raw === "") return 0;
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? raw : 0;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === "توافقی") return 0;
  const digits = toEnglishDigits(trimmed).replace(/[^0-9]/g, "");
  if (!digits) return 0;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export function getEffectivePricePerMeter(
  totalPrice?: string | number | null,
  meters?: number | null,
  explicitPricePerMeter?: string | number | null
): number {
  const explicit = parsePositiveTomans(explicitPricePerMeter);
  if (explicit > 0) return Math.round(explicit);
  const total = parsePositiveTomans(totalPrice);
  const m = Number(meters);
  if (total > 0 && Number.isFinite(m) && m > 0) {
    return Math.round(total / m);
  }
  return 0;
}

export function formatBelaAvazLabel(
  raw?: string | number | null,
  basis?: string | null
): string {
  if (raw === null || raw === undefined || raw === "") return "بدون بلاعوض";
  const str = String(raw).trim();
  if (!str) return "بدون بلاعوض";
  const num = parsePositiveTomans(str);
  if (num <= 0) {
    // Non-numeric text like "توافقی" — never append "تومان"
    const hasDigits = /[0-9۰-۹]/.test(str);
    return hasDigits ? "بدون بلاعوض" : str;
  }
  const suffix = basis === "per_meter" ? " تومان (هر متر)" : " تومان";
  return `${formatTomansShort(num)}${suffix}`;
}

export function formatPropertyPriceLabel(p: {
  type: string;
  postKind?: string;
  totalPrice?: string | null;
  deposit?: string | null;
  rent?: string | null;
  isBarter?: boolean;
  isPartnership?: boolean;
  partnershipTerms?: {
    ownerSharePercent?: number;
    builderSharePercent?: number;
  } | null;
}): string {
  if (p.isPartnership || p.type === "partnership") {
    const o = p.partnershipTerms?.ownerSharePercent;
    const b = p.partnershipTerms?.builderSharePercent;
    if (typeof o === "number" && typeof b === "number" && o > 0 && b > 0) {
      return `${toPersianDigits(o)}٪ مالک / ${toPersianDigits(b)}٪ سازنده`;
    }
    return p.totalPrice && parsePositiveTomans(p.totalPrice) > 0
      ? `مشارکت • ${formatTomansShort(p.totalPrice)}`
      : "مشارکت در ساخت";
  }
  if (p.type === "rent") {
    const dep = p.deposit ? `رهن ${formatTomansShort(p.deposit)}` : "";
    const rent = p.rent ? `اجاره ${formatTomansShort(p.rent)}` : "رهن کامل";
    return [dep, rent].filter(Boolean).join(" • ") || "رهن و اجاره توافقی";
  }
  if (p.totalPrice) {
    if (parsePositiveTomans(p.totalPrice) <= 0) return String(p.totalPrice).trim() || "قیمت توافقی";
    return `${formatTomansShort(p.totalPrice)} تومان`;
  }
  if (p.isBarter || p.type === "barter") return "تهاتر و معاوضه";
  return "قیمت توافقی";
}

export function formatRelativeTimeFa(isoDate?: string | null): string {
  if (!isoDate) return "امروز";
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    if (diffMs < 60_000) return "لحظاتی پیش";
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 60) return `${toPersianDigits(mins)} دقیقه پیش`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${toPersianDigits(hours)} ساعت پیش`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${toPersianDigits(days)} روز پیش`;
    const months = Math.floor(days / 30);
    return `${toPersianDigits(months)} ماه پیش`;
  } catch {
    return "اخیر";
  }
}

export function getRoleLabelFa(role: UserRole | string): string {
  switch (role) {
    case "buyer":
      return "متقاضی";
    case "seller":
      return "مالک";
    case "developer":
      return "سازنده";
    case "agent":
      return "مشاور";
    case "agency":
      return "آژانس املاک";
    case "admin":
      return "مدیریت";
    default:
      return "مهمان";
  }
}

export function getDealTypeLabelFa(type: string, postKind?: string): string {
  if (postKind === "buyer_request") return "درخواست متقاضی";
  switch (type) {
    case "sale":
      return "خرید و فروش";
    case "rent":
      return "رهن و اجاره";
    case "barter":
      return "تهاتر و معاوضه";
    case "partnership":
      return "مشارکت در ساخت";
    default:
      return "آگهی ملک";
  }
}
