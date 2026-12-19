import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ADMIN_GATE_HEADER,
  INTERNAL_ADMIN_PORTAL_PREFIX,
  getAdminGateToken,
  getAdminSecretPath,
  isIpAllowedForAdmin,
} from "@/lib/adminGate";
import { getClientIp } from "@/lib/rate-limit";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function extractHost(urlStr: string): string | null {
  try {
    return new URL(urlStr).host.toLowerCase();
  } catch {
    return null;
  }
}

function getAllowedHosts(request: NextRequest): Set<string> {
  const allowed = new Set<string>();
  const hostHeader = request.headers.get("host")?.trim().toLowerCase();
  if (hostHeader) allowed.add(hostHeader);

  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  if (forwardedHost) allowed.add(forwardedHost);

  for (const envUrl of [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.SITE_URL,
  ]) {
    if (envUrl) {
      const h = extractHost(envUrl);
      if (h) allowed.add(h);
    }
  }
  return allowed;
}

/**
 * Next.js 16 Proxy Layer:
 * 1. Stealth Admin Gate:
 *    - Blocks direct external requests to `/internal-ops-portal*` with a genuine HTTP 404.
 *    - Rewrites server-only `ADMIN_SECRET_PATH` (and `/login`) to `/internal-ops-portal*`
 *      after verifying optional `ADMIN_ALLOWED_IPS` and stamping a non-spoofable HMAC gate header.
 *    - Public `/admin` passes straight through to the isolated Honeypot decoy!
 * 2. Trusted Pathname Injection (`x-yekhoone-pathname`) for SSR Maintenance Mode gating.
 * 3. Optional `ADMIN_ALLOWED_IPS` IP allowlist on `/api/admin/*`.
 * 4. Defense-in-Depth CSRF Protection for State-Changing `/api/*` Requests.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const secretAdminPath = getAdminSecretPath();

  // 1. Block ANY direct external hit to the internal portal folder (genuine 404)
  if (
    pathname === INTERNAL_ADMIN_PORTAL_PREFIX ||
    pathname.startsWith(`${INTERNAL_ADMIN_PORTAL_PREFIX}/`)
  ) {
    return NextResponse.rewrite(new URL("/__yekhoone_not_found_404__", request.url), {
      status: 404,
    });
  }

  // 2. Rewrite server-only ADMIN_SECRET_PATH (and /login) into the internal portal
  if (pathname === secretAdminPath || pathname === `${secretAdminPath}/login`) {
    const clientIp = getClientIp(request);
    if (!isIpAllowedForAdmin(clientIp)) {
      return NextResponse.rewrite(new URL("/__yekhoone_not_found_404__", request.url), {
        status: 404,
      });
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-yekhoone-pathname", pathname);
    requestHeaders.set(ADMIN_GATE_HEADER, getAdminGateToken());

    const internalTarget =
      pathname === `${secretAdminPath}/login`
        ? `${INTERNAL_ADMIN_PORTAL_PREFIX}/login`
        : INTERNAL_ADMIN_PORTAL_PREFIX;

    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = internalTarget;

    return NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 3. Non-API routes: unconditionally strip any spoofed gate header & overwrite x-yekhoone-pathname
  if (!pathname.startsWith("/api/")) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete(ADMIN_GATE_HEADER);
    requestHeaders.set("x-yekhoone-pathname", pathname);
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 4. Optional IP Allowlist enforcement on /api/admin/* (returns stealth 404 when blocked)
  if (pathname.startsWith("/api/admin/")) {
    const clientIp = getClientIp(request);
    if (!isIpAllowedForAdmin(clientIp)) {
      return NextResponse.json({ error: "Not Found" }, { status: 404 });
    }
  }

  // 5. CSRF Guard for state-changing /api/* requests
  if (!STATE_CHANGING_METHODS.has(request.method.toUpperCase())) {
    return NextResponse.next();
  }

  // External messenger webhooks authenticate via dedicated secrets / HMAC signatures
  if (pathname.startsWith("/api/webhooks/")) {
    return NextResponse.next();
  }

  // Native mobile clients using explicit Authorization: Bearer tokens are immune to browser cookie CSRF
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return NextResponse.next();
  }

  // Block cross-site browser fetches signaled by Fetch Metadata
  const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (secFetchSite === "cross-site") {
    return NextResponse.json(
      { error: "درخواست بین‌دامنه‌ای (CSRF) به دلایل امنیتی مسدود شد." },
      { status: 403 }
    );
  }

  // Validate Origin (or Referer fallback) against allowed application host(s)
  const allowedHosts = getAllowedHosts(request);
  const origin = request.headers.get("origin");
  if (origin) {
    const originHost = extractHost(origin);
    if (!originHost || !allowedHosts.has(originHost)) {
      return NextResponse.json(
        { error: "مبدأ درخواست (Origin) معتبر نیست و به دلایل امنیتی مسدود شد." },
        { status: 403 }
      );
    }
  } else {
    const referer = request.headers.get("referer");
    if (referer) {
      const refererHost = extractHost(referer);
      if (!refererHost || !allowedHosts.has(refererHost)) {
        return NextResponse.json(
          { error: "ارجاع‌دهنده درخواست (Referer) معتبر نیست و مسدود شد." },
          { status: 403 }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2|ico|css|js|mp4|webm|map)$).*)",
  ],
};
