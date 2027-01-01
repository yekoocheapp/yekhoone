import fs from "node:fs";
import path from "node:path";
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

let liveDevUrlCache: { value: string | null; checkedAt: number } = {
  value: null,
  checkedAt: 0
};

function isTryCloudflareHost(urlStr: string): boolean {
  try {
    return /\.trycloudflare\.com$/i.test(new URL(urlStr).hostname);
  } catch {
    return false;
  }
}

function readLiveDevMessengerUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  const now = Date.now();
  if (now - liveDevUrlCache.checkedAt < 1500) {
    return liveDevUrlCache.value;
  }

  let found: string | null = null;
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    const content = fs.readFileSync(/*turbopackIgnore: true*/ envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      if (!trimmed.startsWith("MESSENGER_PUBLIC_URL=")) continue;
      const rawVal = trimmed
        .slice("MESSENGER_PUBLIC_URL=".length)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (rawVal) found = rawVal;
      break;
    }
  } catch {
    found = null;
  }

  liveDevUrlCache = { value: found, checkedAt: now };
  return found;
}

export function getPublicSiteUrl(): string {
  const envMessengerUrl = process.env.MESSENGER_PUBLIC_URL?.trim() || "";
  if (process.env.NODE_ENV !== "production") {
    const liveUrl = readLiveDevMessengerUrl();
    if (liveUrl && (!envMessengerUrl || isTryCloudflareHost(envMessengerUrl))) {
      return liveUrl.replace(/\/+$/, "");
    }
  }

  const raw =
    envMessengerUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.SITE_URL ||
    "https://yekhoone.ir";
  return raw.replace(/\/+$/, "");
}

export function buildSmartOpenUrl(baseUrl: string, targetPath: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/open?to=${encodeURIComponent(targetPath)}`;
}

/**
 * Returns true only for publicly routable http(s) URLs with a dotted domain/IP.
 * Telegram rejects `localhost`, loopback/private IPs, and dotless hostnames in
 * inline keyboard `url` buttons and HTML `<a href>` tags.
 */
export function isPublicRoutableUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".local") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      !host.includes(".")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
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
  const propertyPath = `/property/${property.id}`;
  const mapPath = `/map?propertyId=${property.id}`;
  const propertyUrl = `${baseUrl}${propertyPath}`;
  const mapUrl = `${baseUrl}${mapPath}`;
  const openPropertyUrl = buildSmartOpenUrl(baseUrl, propertyPath);
  const openMapUrl = buildSmartOpenUrl(baseUrl, mapPath);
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
  const hasPublicUrls =
    isPublicRoutableUrl(openPropertyUrl) && isPublicRoutableUrl(openMapUrl);
  htmlLines.push(
    "",
    hasPublicUrls
      ? `🔗 <a href="${openPropertyUrl}">مشاهده کامل آگهی و تماس</a>`
      : `🔗 مشاهده آگهی: <code>${escapeHtml(openPropertyUrl)}</code>`,
    hasPublicUrls
      ? `🗺️ <a href="${openMapUrl}">مشاهده موقعیت روی نقشه</a>`
      : `🗺️ نقشه: <code>${escapeHtml(openMapUrl)}</code>`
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
  plainLines.push("", `🔗 مشاهده آگهی: ${openPropertyUrl}`, `🗺️ نقشه: ${openMapUrl}`);

  const buttons: InlineActionButton[][] = [
    [
      { text: "🔗 مشاهده کامل آگهی", url: openPropertyUrl },
      { text: "🗺️ نمایش روی نقشه", url: openMapUrl }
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
    openPropertyUrl,
    openMapUrl,
    buttons
  };
}
