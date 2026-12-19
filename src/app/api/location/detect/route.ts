import net from "node:net";
import { NextResponse } from "next/server";
import {
  findNearestIranCity,
  isInsideIranBounds,
  matchGeoIpToIranCity
} from "@/data/iranLocations";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function safeDecodeURIComponent(val: string): string {
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

function isPrivateOrInvalidIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/i, "").trim().toLowerCase();
  const ipVersion = net.isIP(clean);
  if (ipVersion === 0) return true;

  if (ipVersion === 4) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  // IPv6 loopback, unspecified, ULA (fc00::/7), link-local (fe80::/10), multicast (ff00::/8)
  if (
    clean === "::1" ||
    clean === "::" ||
    clean.startsWith("fc") ||
    clean.startsWith("fd") ||
    /^fe[89ab]/i.test(clean) ||
    clean.startsWith("ff")
  ) {
    return true;
  }
  return false;
}

/**
 * GET /api/location/detect
 * Tier 4 Passive Signal:
 * 1. Inspects edge CDN geo headers (Vercel / Cloudflare) if present.
 * 2. Falls back to fast server-side GeoIP lookup (2.2s timeout).
 * 3. Detects VPN / abroad connections (country != IR) so we never misassign a guest.
 * 4. Calibrates confidence (lower for Tehran CGNAT/mobile ISP routing, higher for regional Iranian IPs).
 */
export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(`loc-detect-get:${clientIp}`, 20, 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { success: false, error: "تعداد درخواست‌های تشخیص موقعیت بیش از حد مجاز است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const headers = request.headers;
    const edgeCountry = (
      headers.get("x-vercel-ip-country") ||
      headers.get("cf-ipcountry") ||
      ""
    )
      .trim()
      .toUpperCase();
    const edgeCity = safeDecodeURIComponent(headers.get("x-vercel-ip-city") || "").trim();
    const edgeRegion = safeDecodeURIComponent(
      headers.get("x-vercel-ip-country-region") || ""
    ).trim();

    if (edgeCountry && edgeCountry !== "XX" && edgeCountry !== "T1") {
      if (edgeCountry !== "IR") {
        return NextResponse.json({
          success: true,
          detected: false,
          vpnOrAbroadDetected: true,
          detectedCountry: edgeCountry,
          confidence: 0,
          suggestion: null,
          source: "edge_header"
        });
      }

      const matched = matchGeoIpToIranCity(edgeCity, edgeRegion);
      if (matched) {
        const isTehran = matched.city === "تهران";
        return NextResponse.json({
          success: true,
          detected: true,
          vpnOrAbroadDetected: false,
          confidence: isTehran ? 0.55 : 0.82,
          suggestion: matched,
          source: "edge_header"
        });
      }
    }

    // Use hardened client IP & validate strict public IPv4/IPv6 before external GeoIP lookup
    const lookupUrl = isPrivateOrInvalidIp(clientIp)
      ? "https://ipwho.is/"
      : `https://ipwho.is/${encodeURIComponent(clientIp)}`;

    const res = await fetch(lookupUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2200)
    });

    if (!res.ok) {
      return NextResponse.json({
        success: true,
        detected: false,
        vpnOrAbroadDetected: false,
        confidence: 0,
        suggestion: null,
        source: "unavailable"
      });
    }

    const geo = await res.json();
    if (!geo || geo.success === false) {
      return NextResponse.json({
        success: true,
        detected: false,
        vpnOrAbroadDetected: false,
        confidence: 0,
        suggestion: null,
        source: "unavailable"
      });
    }

    const countryCode = String(geo.country_code || "").toUpperCase();
    if (countryCode && countryCode !== "IR") {
      return NextResponse.json({
        success: true,
        detected: false,
        vpnOrAbroadDetected: true,
        detectedCountry: geo.country || countryCode,
        confidence: 0,
        suggestion: null,
        source: "geoip"
      });
    }

    let matched = matchGeoIpToIranCity(geo.city, geo.region);
    if (!matched && typeof geo.latitude === "number" && typeof geo.longitude === "number") {
      const nearest = findNearestIranCity(geo.latitude, geo.longitude);
      if (nearest.insideIran) {
        matched = { province: nearest.province, city: nearest.city };
      }
    }

    if (!matched) {
      return NextResponse.json({
        success: true,
        detected: false,
        vpnOrAbroadDetected: false,
        confidence: 0,
        suggestion: null,
        source: "geoip"
      });
    }

    // Mobile ISPs in Iran often route provincial traffic via Tehran CGNAT,
    // so calibrate Tehran confidence slightly lower than regional Iranian cities.
    const isTehran = matched.city === "تهران";
    return NextResponse.json({
      success: true,
      detected: true,
      vpnOrAbroadDetected: false,
      confidence: isTehran ? 0.55 : 0.8,
      suggestion: matched,
      isp: geo.connection?.isp || undefined,
      source: "geoip"
    });
  } catch {
    return NextResponse.json({
      success: true,
      detected: false,
      vpnOrAbroadDetected: false,
      confidence: 0,
      suggestion: null,
      source: "timeout"
    });
  }
}

/**
 * POST /api/location/detect
 * Tier 3 GPS Coordinate Fusion (100% Immune to VPNs):
 * Combines OpenStreetMap Persian Reverse Geocoding with exact Haversine nearest-city matching.
 */
export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(`loc-detect-post:${clientIp}`, 20, 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های تحلیل GPS بیش از حد مجاز است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const lat = Number(body?.lat);
    const lng = Number(body?.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: "مختصات جغرافیایی معتبر دریافت نشد." },
        { status: 400 }
      );
    }

    if (!isInsideIranBounds(lat, lng)) {
      return NextResponse.json({
        success: false,
        insideIran: false,
        error:
          "موقعیت GPS فعلی شما خارج از مرزهای ایران است. لطفاً استان و شهر مورد نظر خود در ایران را از فهرست انتخاب کنید."
      });
    }

    // 1. Try Persian Nominatim reverse-geocoding for exact county/town resolution
    let nominatimMatch: { province: string; city: string } | null = null;
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&accept-language=fa&addressdetails=1&zoom=10`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "YekhooneRealEstate/1.0 (https://yekhoone.ir)",
          "Accept-Language": "fa,en;q=0.5"
        },
        signal: AbortSignal.timeout(3500)
      });
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address || {};
        const cityCandidate =
          addr.city || addr.town || addr.county || addr.municipality || addr.village || "";
        const regionCandidate = addr.state || addr.province || "";
        nominatimMatch = matchGeoIpToIranCity(cityCandidate, regionCandidate);
      }
    } catch {
      // Fall through cleanly to Haversine
    }

    // 2. Always compute exact Haversine nearest city as deterministic guarantee
    const nearest = findNearestIranCity(lat, lng);
    const resolved = nominatimMatch || { province: nearest.province, city: nearest.city };

    return NextResponse.json({
      success: true,
      insideIran: true,
      province: resolved.province,
      city: resolved.city,
      confidence: 0.98,
      distanceKm: nearest.distanceKm,
      source: nominatimMatch ? "gps_nominatim_fusion" : "gps_haversine"
    });
  } catch {
    return NextResponse.json(
      { error: "خطا در تحلیل موقعیت GPS." },
      { status: 500 }
    );
  }
}
