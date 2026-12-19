import crypto from "node:crypto";
import { getJwtSecret } from "./env";

export const INTERNAL_ADMIN_PORTAL_PREFIX = "/internal-ops-portal";
export const ADMIN_GATE_HEADER = "x-yekhoone-admin-gate";

const FORBIDDEN_SECRET_PATHS = new Set([
  "/",
  "/admin",
  "/api",
  "/auth",
  "/login",
  "/register",
  "/profile",
  "/map",
  "/app",
  "/neshasst",
  "/property",
  "/submit-property",
  "/internal-ops-portal",
  "/_next",
]);

/**
 * Resolves the server-only secret path for the real Admin & CMS Control Panel.
 * Configured via `ADMIN_SECRET_PATH` in `.env.local` / production env (NEVER `NEXT_PUBLIC_`).
 * Public `/admin` is reserved strictly as an isolated Honeypot decoy.
 */
export function getAdminSecretPath(): string {
  const raw = (process.env.ADMIN_SECRET_PATH || "").trim();
  if (raw) {
    const cleaned = "/" + raw.replace(/^\/+|\/+$/g, "");
    if (
      cleaned.length >= 6 &&
      cleaned.length <= 64 &&
      /^\/[a-zA-Z0-9_-]+$/.test(cleaned) &&
      !FORBIDDEN_SECRET_PATHS.has(cleaned.toLowerCase())
    ) {
      return cleaned;
    }
  }
  return "/yk-vault-9f4k2m";
}

export function getAdminLoginPath(): string {
  return `${getAdminSecretPath()}/login`;
}

/**
 * Derives an unforgeable per-deployment internal gate token stamped ONLY by src/proxy.ts
 * when rewriting valid requests from `ADMIN_SECRET_PATH` to `/internal-ops-portal`.
 */
export function getAdminGateToken(): string {
  return crypto
    .createHmac("sha256", getJwtSecret())
    .update(`yekhoone:admin-gate:v1:${getAdminSecretPath()}`)
    .digest("hex");
}

/**
 * Constant-time verification of the internal gate token stamped by src/proxy.ts.
 */
export function verifyAdminGateHeader(headerValue: string | null | undefined): boolean {
  if (!headerValue || typeof headerValue !== "string") return false;
  const expected = Buffer.from(getAdminGateToken(), "hex");
  const candidate = Buffer.from(headerValue.trim(), "hex");
  if (expected.length === 0 || candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

/**
 * Parses optional comma-separated `ADMIN_ALLOWED_IPS` from server env.
 * Empty set = no IP restriction (development default).
 */
export function getAllowedAdminIps(): Set<string> {
  const raw = (process.env.ADMIN_ALLOWED_IPS || "").trim();
  if (!raw) return new Set();
  const ips = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return new Set(ips);
}

export function isIpAllowedForAdmin(clientIp: string): boolean {
  const allowed = getAllowedAdminIps();
  if (allowed.size === 0) return true;
  const normalized = clientIp.trim().toLowerCase();
  if (allowed.has(normalized)) return true;
  // Normalize IPv4-mapped IPv6 loopback (::ffff:127.0.0.1 -> 127.0.0.1)
  if (normalized.startsWith("::ffff:")) {
    return allowed.has(normalized.slice(7));
  }
  return false;
}

export function isSecretAdminPathname(pathname: string): boolean {
  const secret = getAdminSecretPath();
  return pathname === secret || pathname.startsWith(`${secret}/`);
}
