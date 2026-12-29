/**
 * Pure client-safe SEO title generator & quality scorer for YeKhoone property submissions.
 */

export interface TitleSuggesterInput {
  dealType: "sale" | "rent" | "barter" | "partnership";
  propertyType: string;
  meters?: string | number;
  bedrooms?: string | number;
  age?: string | number;
  district?: string;
  city?: string;
  hasParking?: boolean;
  hasElevator?: boolean;
  hasStorage?: boolean;
  isDemandMode?: boolean;
}

export interface TitleQualityResult {
  score: number; // 0..100
  level: "weak" | "good" | "great";
  hint: string;
}

function toFa(v: string | number): string {
  return String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function parsePositiveNum(v?: string | number): number {
  const n = Number(String(v ?? "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function suggestPropertySeoTitles(input: TitleSuggesterInput): string[] {
  const dealLabel = input.isDemandMode
    ? input.dealType === "rent"
      ? "متقاضی رهن و اجاره"
      : input.dealType === "barter"
      ? "متقاضی تهاتر"
      : input.dealType === "partnership"
      ? "سازنده متقاضی مشارکت"
      : "خریدار"
    : input.dealType === "rent"
    ? "رهن و اجاره"
    : input.dealType === "barter"
    ? "تهاتر"
    : input.dealType === "partnership"
    ? "مشارکت در ساخت"
    : "فروش";

  const propType = (input.propertyType || "آپارتمان").split("/")[0].trim();
  const meters = parsePositiveNum(input.meters);
  const bedrooms = parsePositiveNum(input.bedrooms);
  const ageNum = parsePositiveNum(input.age);
  const isNew = String(input.age ?? "") === "0";
  const loc = [input.district?.trim(), input.city?.trim() && input.city !== input.district ? input.city.trim() : ""]
    .filter(Boolean)
    .join(" ");

  const allFeatures = [input.hasParking, input.hasElevator, input.hasStorage].every(Boolean);
  const featureTag = allFeatures
    ? "فول‌امکانات"
    : input.hasParking && input.hasElevator
    ? "پارکینگ و آسانسور"
    : input.hasParking
    ? "پارکینگ‌دار"
    : "";

  const sizePart = meters > 0 ? `${toFa(meters)} متری` : "";
  const bedPart = bedrooms > 0 ? `${toFa(bedrooms)} خواب` : "";
  const agePart = isNew && input.dealType !== "partnership" ? "نوساز" : ageNum > 0 && ageNum <= 5 ? "کم‌سن" : "";
  const locPart = loc ? `در ${loc}` : "";

  const c1 = [dealLabel, propType, sizePart, bedPart, agePart, locPart]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const c2 = [propType, sizePart, featureTag || agePart, loc ? `محدوده ${loc}` : "", `(${dealLabel})`]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const c3 = input.dealType === "partnership"
    ? [`${dealLabel} ${propType}`, sizePart, locPart, "شرایط عالی"].filter(Boolean).join(" ")
    : [`${dealLabel} فوری ${propType}`, sizePart, bedPart, featureTag, locPart]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();

  return Array.from(new Set([c1, c2, c3].filter((s) => s.length >= 10))).slice(0, 3);
}

export function evaluateTitleSeoQuality(
  title: string,
  district?: string,
  meters?: string | number
): TitleQualityResult {
  const clean = String(title || "").trim();
  if (!clean) {
    return {
      score: 0,
      level: "weak",
      hint: "برای دیده‌شدن بهتر در گوگل، نوع ملک، متراژ و نام محله را در عنوان بیاورید.",
    };
  }

  let score = 20;
  const missing: string[] = [];

  if (clean.length >= 22 && clean.length <= 85) score += 25;
  else if (clean.length < 22) missing.push("کمی کامل‌تر کنید");
  else missing.push("کوتاه‌تر و دقیق‌تر کنید");

  const hasDealKeyword = /(فروش|خرید|رهن|اجاره|تهاتر|معاوضه|مشارکت|کلنگی)/.test(clean);
  if (hasDealKeyword) score += 20;
  else missing.push("نوع معامله");

  const mNum = parsePositiveNum(meters);
  const hasDigitsOrMeters = mNum > 0 ? /(\d|[۰-۹]|متر)/.test(clean) : true;
  if (hasDigitsOrMeters && /(\d|[۰-۹]|متر)/.test(clean)) score += 15;
  else if (mNum > 0) missing.push("متراژ");

  const distClean = (district || "").trim();
  if (distClean && clean.includes(distClean.split(" ")[0])) score += 20;
  else if (distClean) missing.push("نام محله");
  else score += 10;

  const finalScore = Math.min(100, score);
  if (finalScore >= 80) {
    return {
      score: finalScore,
      level: "great",
      hint: "عنوان عالی و کاملاً بهینه برای جستجوی گوگل و کاربران است.",
    };
  }
  if (finalScore >= 55) {
    return {
      score: finalScore,
      level: "good",
      hint: missing.length > 0 ? `خوب است؛ افزودن ${missing.join(" و ")} آن را حرفه‌ای‌تر می‌کند.` : "عنوان خوب است.",
    };
  }
  return {
    score: finalScore,
    level: "weak",
    hint: missing.length > 0 ? `پیشنهاد: ${missing.join("، ")} را به عنوان اضافه کنید.` : "عنوان را واضح‌تر بنویسید.",
  };
}
