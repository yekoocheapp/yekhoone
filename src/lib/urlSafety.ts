/**
 * URL and Redirect Safety Utilities for YeKhoone.
 * Prevents Open Redirects, javascript:/data: XSS URLs, and SSRF via untrusted image URLs.
 */

const ALLOWED_OG_REMOTE_HOSTS = new Set(["images.unsplash.com"]);

/**
 * Sanitizes a post-authentication `next` redirect parameter.
 * Permits ONLY relative internal paths starting with a single "/" (blocks "//evil.com",
 * "https://...", "javascript:", backslashes, and control characters).
 */
export function sanitizeNextUrl(raw?: string | null, fallback = "/"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return fallback;
  // Must start with single "/" and not "//" or "/\"
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  // Reject control characters and backslashes
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) {
    return fallback;
  }
  // Confirm browser URL resolution stays strictly on the same dummy origin
  try {
    const parsed = new URL(trimmed, "https://yekhoone.internal");
    if (parsed.origin !== "https://yekhoone.internal") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Checks whether a remote URL is strictly allowlisted for server-side OG image rendering.
 * Prevents SSRF to localhost, private RFC1918 networks, link-local metadata, or arbitrary hosts.
 */
export function isAllowedRemoteOgImageUrl(raw: string): boolean {
  if (!raw || typeof raw !== "string") return false;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    const host = u.hostname.toLowerCase();
    return ALLOWED_OG_REMOTE_HOSTS.has(host);
  } catch {
    return false;
  }
}

/**
 * Validates user-supplied web/media URLs (e.g. videoTourUrl, website).
 * Allows only relative internal paths (starting with single "/") or http(s):// URLs.
 */
export function sanitizeSafeMediaOrWebUrl(raw?: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  if (/[\u0000-\u001f\u007f<>]/.test(trimmed)) return null;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed;
  }

  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}
