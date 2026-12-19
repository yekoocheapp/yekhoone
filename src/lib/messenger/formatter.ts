import type {
  FormattedPropertyMessage,
  InlineActionButton,
  PropertyAlertSubject
} from "./types";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

export function normalizePersianText(input: string | null | undefined): string {
  if (!input) return "";
  return toLatinDigits(String(input))
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ة/g, "ه")
    .replace(/أ|إ|آ/g, "ا")
    .replace(/[\u200c\u200f\u064b-\u065f]/g, " ")
    .replace(/(^|\s)فارس(?=\s|$)/g, "$1پارس")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function parseTomansNumber(value?: string | number | null): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;

  const normalized = toLatinDigits(String(value))
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[,،_\s]+/g, " ")
    .trim();
  if (!normalized) return null;

  // Handle "12.5 میلیارد" / "850 میلیون"
  const billionMatch = normalized.match(/(\d+(?:\.\d+)?)\s*میلیارد/);
  const millionMatch = normalized.match(/(\d+(?:\.\d+)?)\s*میلیون/);
  if (billionMatch || millionMatch) {
    let total = 0;
    if (billionMatch) total += parseFloat(billionMatch[1]) * 1_000_000_000;
    if (millionMatch) total += parseFloat(millionMatch[1]) * 1_000_000;
    return Number.isFinite(total) && total > 0 ? Math.round(total) : null;
  }

  const digitsOnly = normalized.replace(/[^0-9.]/g, "");
  if (!digitsOnly) return null;
  const parsed = Number(digitsOnly);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function formatTomansPretty(value?: string | number | null): string {
  if (value === null || value === undefined || value === "") return "توافقی";
  const raw = String(value).trim();
  if (/میلیارد|میلیون|تومان|توافقی|بلاعوض/i.test(raw)) {
    return raw.includes("تومان") ? raw : `${raw} تومان`;
  }
  const num = parseTomansNumber(raw);
  if (!num) return raw;
  if (num >= 1_000_000_000) {
    const billions = num / 1_000_000_000;
    const formatted = Number.isInteger(billions)
      ? billions.toLocaleString("fa-IR")
      : billions.toLocaleString("fa-IR", { maximumFractionDigits: 2 });
    return `${formatted} میلیارد تومان`;
  }
  if (num >= 1_000_000) {
    const millions = num / 1_000_000;
    const formatted = Number.isInteger(millions)
      ? millions.toLocaleString("fa-IR")
      : millions.toLocaleString("fa-IR", { maximumFractionDigits: 1 });
    return `${formatted} میلیون تومان`;
  }
  return `${num.toLocaleString("fa-IR")} تومان`;
}

export function getPublicSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    "https://yekhoone.ir";
  return raw.replace(/\/+$/, "");
}

export function parseStringArray(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
  } catch {
    // ignore invalid json
  }
  return [];
}

export function resolvePropertyPhotoUrl(property: PropertyAlertSubject): string | null {
  const baseUrl = getPublicSiteUrl();
  const images = parseStringArray(property.images);
  const firstRaster = images.find((img) => {
    const lower = img.toLowerCase();
    if (lower.endsWith(".svg") || lower.startsWith("data:")) return false;
    return true;
  });

  if (firstRaster) {
    if (/^https?:\/\//i.test(firstRaster)) return firstRaster;
    if (firstRaster.startsWith("/")) return `${baseUrl}${firstRaster}`;
  }

  // Fallback to dynamic OpenGraph JPEG/PNG card endpoint
  return `${baseUrl}/api/og/property/${property.id}`;
}

export function getDealTypeLabel(property: PropertyAlertSubject): string {
  if (property.postKind === "buyer_request") return "درخواست متقاضی";
  if (property.type === "partnership" || property.isPartnership) return "مشارکت در ساخت";
  if (property.type === "barter" || property.isBarter) return "تهاتر و معاوضه";
  if (property.type === "rent") return "رهن و اجاره";
  return "فروش";
}

function buildPriceSummary(property: PropertyAlertSubject): string {
  if (property.type === "rent") {
    const deposit = property.deposit ? formatTomansPretty(property.deposit) : "توافقی";
    const rent = property.rent ? formatTomansPretty(property.rent) : "رهن کامل";
    return `ودیعه: ${deposit} | اجاره: ${rent}`;
  }
  if ((property.type === "partnership" || property.isPartnership) && property.partnershipTerms) {
    const owner = property.partnershipTerms.ownerSharePercent ?? 60;
    const builder = property.partnershipTerms.builderSharePercent ?? 40;
    const bela = property.partnershipTerms.belaAvazTomans
      ? ` | بلاعوض: ${formatTomansPretty(property.partnershipTerms.belaAvazTomans)}`
      : "";
    return `سهم مالک ${owner.toLocaleString("fa-IR")}٪ / سازنده ${builder.toLocaleString("fa-IR")}٪${bela}`;
  }
  if ((property.type === "barter" || property.isBarter) && property.barterTerms?.targetAssetLabel) {
    const basePrice = property.totalPrice ? ` (${formatTomansPretty(property.totalPrice)})` : "";
    return `تهاتر با ${property.barterTerms.targetAssetLabel}${basePrice}`;
  }
  return formatTomansPretty(property.totalPrice);
}

export function formatPropertyPostCard(
  property: PropertyAlertSubject,
  options?: {
    matchedSearchTitle?: string;
    savedSearchId?: string;
    isChannelBroadcast?: boolean;
  }
): FormattedPropertyMessage {
  const baseUrl = getPublicSiteUrl();
  const propertyUrl = `${baseUrl}/property/${property.id}`;
  const mapUrl = `${baseUrl}/map?propertyId=${property.id}`;
  const photoUrl = resolvePropertyPhotoUrl(property);
  const dealLabel = getDealTypeLabel(property);
  const priceLine = buildPriceSummary(property);

  const locationParts = [property.province, property.city, property.district].filter(Boolean);
  // Deduplicate adjacent identical province/city (e.g. تهران، تهران)
  const uniqueLocation = locationParts.filter(
    (part, idx) => idx === 0 || part !== locationParts[idx - 1]
  );
  const locationText = uniqueLocation.join("، ");

  const specs: string[] = [];
  if (property.meters > 0) specs.push(`📐 ${property.meters.toLocaleString("fa-IR")} متر`);
  if (property.bedrooms > 0) specs.push(`🛏️ ${property.bedrooms.toLocaleString("fa-IR")} خواب`);
  if (typeof property.floor === "number" && property.floor > 0) {
    const total = property.totalFloors && property.totalFloors > 0
      ? ` از ${property.totalFloors.toLocaleString("fa-IR")}`
      : "";
    specs.push(`🏢 طبقه ${property.floor.toLocaleString("fa-IR")}${total}`);
  }
  if (typeof property.age === "number") {
    specs.push(
      property.age === 0
        ? "✨ نوساز"
        : `🗓️ ${property.age.toLocaleString("fa-IR")} سال ساخت`
    );
  }

  const amenities: string[] = [];
  if (property.hasParking) amenities.push("🚗 پارکینگ");
  if (property.hasElevator) amenities.push("🛗 آسانسور");
  if (property.hasStorage) amenities.push("📦 انباری");
  if (property.hasBalcony) amenities.push("☀️ بالکن");
  if (property.hasVirtualTour) amenities.push("🌐 تور ۳۶۰ درجه");

  const headerLine = options?.isChannelBroadcast
    ? `🏡 آگهی جدید در یه خونه | ${dealLabel}`
    : options?.matchedSearchTitle
      ? `🔔 آگهی جدید مطابق گوش‌به‌زنگ «${options.matchedSearchTitle}»`
      : `🔔 آگهی جدید مطابق جستجوی شما در یه خونه`;

  const descriptionSnippet = property.description
    ? property.description.replace(/\s+/g, " ").trim().slice(0, 150) +
      (property.description.length > 150 ? "..." : "")
    : "";

  const htmlLines: string[] = [
    `<b>${escapeHtml(headerLine)}</b>`,
    "",
    `🏠 <b>${escapeHtml(property.title)}</b>`,
    `📍 ${escapeHtml(locationText)}`,
    `🏷️ <b>${escapeHtml(dealLabel)}</b> | ${escapeHtml(property.propertyType)}`,
    `💰 <b>${escapeHtml(priceLine)}</b>`
  ];

  if (specs.length > 0) htmlLines.push(escapeHtml(specs.join("  •  ")));
  if (amenities.length > 0) htmlLines.push(escapeHtml(amenities.join("  ")));
  if (property.isVerified) htmlLines.push("✅ <i>تأییدشده در سامانه یه خونه</i>");
  if (descriptionSnippet) {
    htmlLines.push("", `📝 ${escapeHtml(descriptionSnippet)}`);
  }
  htmlLines.push(
    "",
    `🔗 <a href="${propertyUrl}">مشاهده کامل آگهی و تماس</a>`,
    `🗺️ <a href="${mapUrl}">مشاهده موقعیت روی نقشه</a>`
  );

  const plainLines: string[] = [
    headerLine,
    "",
    `🏠 ${property.title}`,
    `📍 ${locationText}`,
    `🏷️ ${dealLabel} | ${property.propertyType}`,
    `💰 ${priceLine}`
  ];
  if (specs.length > 0) plainLines.push(specs.join(" • "));
  if (amenities.length > 0) plainLines.push(amenities.join("  "));
  if (property.isVerified) plainLines.push("✅ تأییدشده در سامانه یه خونه");
  if (descriptionSnippet) plainLines.push("", `📝 ${descriptionSnippet}`);
  plainLines.push("", `🔗 مشاهده آگهی: ${propertyUrl}`, `🗺️ نقشه: ${mapUrl}`);

  const buttons: InlineActionButton[][] = [
    [
      { text: "🔗 مشاهده کامل آگهی", url: propertyUrl },
      { text: "🗺️ نمایش روی نقشه", url: mapUrl }
    ]
  ];

  if (options?.savedSearchId && !options.isChannelBroadcast) {
    buttons.push([
      {
        text: "🔕 توقف این گوش‌به‌زنگ",
        callbackData: `pause_alert:${options.savedSearchId}`
      }
    ]);
  }

  return {
    title: property.title,
    captionHtml: htmlLines.join("\n"),
    captionPlain: plainLines.join("\n"),
    photoUrl,
    propertyUrl,
    mapUrl,
    buttons
  };
}
