import { NextResponse } from "next/server";
import {
  findNearestIranCity,
  isInsideIranBounds,
  matchGeoIpToIranCity
} from "@/data/iranLocations";

function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/, "").trim();
  return (
    clean === "127.0.0.1" ||
    clean === "::1" ||
    clean === "localhost" ||
    clean.startsWith("10.") ||
    clean.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)
  );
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
    const headers = request.headers;
    const edgeCountry = (
      headers.get("x-vercel-ip-country") ||
      headers.get("cf-ipcountry") ||
      ""
    )
      .trim()
      .toUpperCase();
    const edgeCity = decodeURIComponent(headers.get("x-vercel-ip-city") || "").trim();
    const edgeRegion = decodeURIComponent(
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

    // Extract client IP
    const xff = headers.get("x-forwarded-for") || "";
    const clientIp = (xff.split(",")[0] || headers.get("x-real-ip") || "").trim();
    const lookupUrl = isPrivateIp(clientIp)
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
