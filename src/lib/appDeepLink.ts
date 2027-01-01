export const APP_URL_SCHEME = "yekhoone";
export const ANDROID_APP_PACKAGE = "ir.yekhoone.app";
export const IOS_BUNDLE_ID = "ir.yekhoone.app";

const ALLOWED_PATH_PREFIXES = [
  "/",
  "/property/",
  "/map",
  "/invite/",
  "/profile",
  "/explore",
  "/agencies",
  "/app",
  "/chat",
  "/neshasst"
] as const;

/**
 * Strictly sanitizes an internal target path to prevent open redirects.
 * Only relative paths starting with a single `/` matching whitelisted routes are allowed.
 */
export function sanitizeInternalTargetPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "/";
  const trimmed = raw.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return "/";
  }

  let pathname = trimmed;
  let search = "";
  try {
    const parsed = new URL(trimmed, "https://yekhoone.local");
    if (parsed.origin !== "https://yekhoone.local") return "/";
    pathname = parsed.pathname;
    search = parsed.search;
  } catch {
    return "/";
  }

  const isAllowed =
    pathname === "/" ||
    ALLOWED_PATH_PREFIXES.some(
      (prefix) => prefix !== "/" && (pathname === prefix || pathname.startsWith(prefix))
    );

  if (!isAllowed) return "/";
  return `${pathname}${search}`;
}

/**
 * Converts a sanitized web path to the corresponding Expo Router native app URL.
 * Normalizes `/property/23/some-slug` -> `yekhoone://property/23` to match `mobile/app/property/[id].tsx`.
 */
export function buildNativeAppUrl(internalPath: string): string {
  const safe = sanitizeInternalTargetPath(internalPath);
  const propMatch = safe.match(/^\/property\/(\d+)(?:\/[^?]*)?(\?.*)?$/);
  if (propMatch) {
    return `${APP_URL_SCHEME}://property/${propMatch[1]}${propMatch[2] || ""}`;
  }
  const stripped = safe.replace(/^\/+/, "");
  return `${APP_URL_SCHEME}://${stripped}`;
}

/**
 * Builds an Android `intent://` URI that opens the YeKhoone native app when installed,
 * or smoothly falls back to `webFallbackUrl` in the browser without `ERR_UNKNOWN_URL_SCHEME`.
 */
export function buildAndroidIntentUrl(
  internalPath: string,
  webFallbackUrl: string
): string {
  const nativeUrl = buildNativeAppUrl(internalPath);
  const withoutScheme = nativeUrl.slice(`${APP_URL_SCHEME}://`.length);
  return `intent://${withoutScheme}#Intent;scheme=${APP_URL_SCHEME};package=${ANDROID_APP_PACKAGE};S.browser_fallback_url=${encodeURIComponent(
    webFallbackUrl
  )};end`;
}

export function extractPropertyIdFromPath(internalPath: string): number | null {
  const safe = sanitizeInternalTargetPath(internalPath);
  const propMatch = safe.match(/^\/property\/(\d+)/);
  if (propMatch) {
    const id = Number(propMatch[1]);
    return Number.isInteger(id) && id > 0 ? id : null;
  }
  try {
    const u = new URL(safe, "https://yekhoone.local");
    if (u.pathname === "/map") {
      const qId = Number(u.searchParams.get("propertyId"));
      return Number.isInteger(qId) && qId > 0 ? qId : null;
    }
  } catch {
    // ignore
  }
  return null;
}

export function detectDeviceFromUserAgent(ua: string | null | undefined): {
  isMobile: boolean;
  os: "android" | "ios" | "desktop";
  isPreviewBot: boolean;
} {
  const raw = String(ua || "");
  const isPreviewBot =
    /TelegramBot|WhatsApp|Twitterbot|facebookexternalhit|Slackbot|Discordbot|LinkedInBot/i.test(
      raw
    );
  const isAndroid = /Android/i.test(raw);
  const isIos = /iPhone|iPad|iPod/i.test(raw);
  const os: "android" | "ios" | "desktop" = isAndroid
    ? "android"
    : isIos
      ? "ios"
      : "desktop";
  const isMobile = isAndroid || isIos || /Mobile|Opera Mini|IEMobile/i.test(raw);
  return { isMobile, os, isPreviewBot };
}
