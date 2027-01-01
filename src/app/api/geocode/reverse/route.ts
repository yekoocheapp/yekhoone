import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  findNearestTehranNeighborhood,
  matchCanonicalNeighborhood
} from "@/lib/locationConsistency";

const GEOCODE_CACHE_TTL_MS = 5 * 60 * 1000;
const GEOCODE_CACHE_MAX = 2000;
interface CachedGeocodeEntry {
  address: string;
  detectedDistrict: string | null;
  detectedCity: string | null;
  expiresAt: number;
}
const geocodeCache = new Map<string, CachedGeocodeEntry>();

function getCachedGeocode(key: string): CachedGeocodeEntry | null {
  const hit = geocodeCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    geocodeCache.delete(key);
    return null;
  }
  return hit;
}

function setCachedGeocode(
  key: string,
  entry: { address: string; detectedDistrict: string | null; detectedCity: string | null }
) {
  if (geocodeCache.size >= GEOCODE_CACHE_MAX) {
    const oldest = geocodeCache.keys().next().value;
    if (oldest !== undefined) geocodeCache.delete(oldest);
  }
  geocodeCache.set(key, { ...entry, expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS });
}

function toPersianDigits(val: number | string): string {
  return String(val).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function normalizeTehranLabel(input: string): string {
  return input
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/شهرک\s*قدس\s*\(غرب\)/g, "شهرک غرب")
    .replace(/شهرک\s*قدس/g, "شهرک غرب")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeRoadHint(raw: string | null): string {
  if (!raw) return "";
  return normalizeTehranLabel(raw).slice(0, 80);
}

function isMajorArterialName(road: string): boolean {
  return /^(بلوار|بزرگراه|خیابان|میدان|اتوبان|جاده|چهارراه|فلکه)/.test(road.trim());
}

function normalizeCompareKey(input: string): string {
  return normalizeTehranLabel(input).replace(/[\s\u200c\-،,]+/g, "").toLowerCase();
}

function roadsOverlap(a: string, b: string): boolean {
  const ka = normalizeCompareKey(a);
  const kb = normalizeCompareKey(b);
  if (!ka || !kb) return false;
  return ka.includes(kb) || kb.includes(ka);
}

function buildHintOnlyAddress(
  mode: "exact" | "approximate",
  city: string,
  district: string,
  radius: number,
  roadHint: string,
  majorRoadHint: string
): string | null {
  const streets = uniqueNonEmpty([majorRoadHint, roadHint]);
  if (streets.length === 0) return null;
  if (mode === "exact") {
    return uniqueNonEmpty([city, district, ...streets]).join("، ");
  }
  const core = uniqueNonEmpty([district || city, streets[0]]).join("، ");
  return `محدوده تقریبی ${core} (شعاع ${toPersianDigits(radius)} متر)`;
}

async function queryNeshanReverse(lat: number, lng: number) {
  const apiKey = process.env.NESHAN_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `https://api.neshan.org/v5/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      {
        headers: { "Api-Key": apiKey },
        signal: AbortSignal.timeout(3500)
      }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

function uniqueNonEmpty(parts: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of parts) {
    const cleaned = normalizeTehranLabel(raw || "");
    if (!cleaned) continue;
    if (!seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

function isNarrowAlley(road: string): boolean {
  return /^(کوچه|بن[\s\u200c]*بست|پاساژ|فرعی)\b/.test(road.trim());
}

function extractMainStreetFromDisplayName(displayName: string): string {
  const parts = displayName
    .split(/[،,]/)
    .map((p) => normalizeTehranLabel(p))
    .filter(Boolean);
  const major = parts.find((p) =>
    /^(بلوار|بزرگراه|خیابان|میدان|اتوبان|جاده|چهارراه|فلکه)/.test(p)
  );
  return major || "";
}

async function queryNominatim(lat: number, lng: number, zoom: number) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lng)}&accept-language=fa&addressdetails=1&zoom=${zoom}`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": "YekhooneRealEstate/1.0 (https://yekhoone.ir)",
      "Accept-Language": "fa,en;q=0.5"
    },
    signal: AbortSignal.timeout(4000)
  });

  if (!res.ok) return null;
  return res.json();
}

export async function GET(request: Request) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit(`geocode-rev:${clientIp}`, 25, 60 * 1000);
  if (!rate.success) {
    return NextResponse.json(
      { error: "تعداد درخواست‌های استعلام آدرس بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rate.resetMs / 1000)) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const mode = searchParams.get("mode") === "exact" ? "exact" : "approximate";
  const cityParam = normalizeTehranLabel(searchParams.get("city") || "");
  const district = normalizeTehranLabel(searchParams.get("district") || "");
  const roadHint = sanitizeRoadHint(searchParams.get("roadHint"));
  const majorRoadHint = sanitizeRoadHint(searchParams.get("majorRoadHint"));
  const placeHint = sanitizeRoadHint(searchParams.get("placeHint"));
  const radius = Math.max(50, Math.min(2000, Math.round(Number(searchParams.get("radius")) || 250)));

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(
      { error: "مختصات جغرافیایی معتبر نیست." },
      { status: 400 }
    );
  }

  const cacheKey = `${mode}:${lat.toFixed(5)}:${lng.toFixed(5)}:${cityParam}:${district}:${radius}:${roadHint}:${majorRoadHint}:${placeHint}`;
  const cachedEntry = getCachedGeocode(cacheKey);
  if (cachedEntry) {
    return NextResponse.json({
      success: true,
      address: cachedEntry.address,
      detectedDistrict: cachedEntry.detectedDistrict,
      detectedCity: cachedEntry.detectedCity,
      source: "cache"
    });
  }

  const fallbackCity = cityParam || "تهران";
  const resolveDetectedDistrict = (
    rawGeoArea: string | null | undefined,
    resolvedCity: string
  ): string | null => {
    if (rawGeoArea) {
      const m = matchCanonicalNeighborhood(rawGeoArea, resolvedCity);
      if (m) return m;
    }
    if (placeHint) {
      const m = matchCanonicalNeighborhood(placeHint, resolvedCity);
      if (m) return m;
    }
    if (!resolvedCity || normalizeCompareKey(resolvedCity) === normalizeCompareKey("تهران")) {
      return findNearestTehranNeighborhood(lat, lng, 1500)?.name ?? null;
    }
    return null;
  };

  const fallbackDetectedDistrict = resolveDetectedDistrict(null, fallbackCity);
  const fallbackEffectiveDistrict = fallbackDetectedDistrict || district;
  const hintFallback = buildHintOnlyAddress(
    mode,
    fallbackCity,
    fallbackEffectiveDistrict,
    radius,
    roadHint,
    majorRoadHint
  );
  const fallbackAddress =
    hintFallback ||
    (mode === "exact"
      ? fallbackEffectiveDistrict
        ? `${fallbackCity}، ${fallbackEffectiveDistrict}`
        : `${fallbackCity} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
      : fallbackEffectiveDistrict
      ? `محدوده تقریبی ${fallbackCity}، ${fallbackEffectiveDistrict} (شعاع ${toPersianDigits(radius)} متر)`
      : `محدوده تقریبی ${fallbackCity} (شعاع ${toPersianDigits(radius)} متر)`);

  // Tier 1: Optional Neshan v5 reverse geocoding when NESHAN_API_KEY is configured
  const neshan = await queryNeshanReverse(lat, lng);
  if (neshan && (neshan.formatted_address || neshan.route_name || neshan.neighbourhood)) {
    const nCity = normalizeTehranLabel(neshan.city || fallbackCity);
    const nDetectedDistrict = resolveDetectedDistrict(neshan.neighbourhood || null, nCity);
    const nArea = normalizeTehranLabel(nDetectedDistrict || neshan.neighbourhood || district || "");
    const nRoute = normalizeTehranLabel(neshan.route_name || "");
    let nFormatted = "";
    if (mode === "exact") {
      nFormatted = neshan.formatted_address
        ? normalizeTehranLabel(String(neshan.formatted_address))
        : uniqueNonEmpty([nCity, nArea, majorRoadHint, nRoute || roadHint]).join("، ");
    } else {
      const nStreet = nRoute && !isNarrowAlley(nRoute) ? nRoute : majorRoadHint || roadHint;
      const core = uniqueNonEmpty([nArea || nCity, nStreet]).join("، ");
      nFormatted = `محدوده تقریبی ${core || nCity} (شعاع ${toPersianDigits(radius)} متر)`;
    }
    if (nFormatted) {
      setCachedGeocode(cacheKey, {
        address: nFormatted,
        detectedDistrict: nDetectedDistrict,
        detectedCity: neshan.city ? nCity : null
      });
      return NextResponse.json({
        success: true,
        address: nFormatted,
        detectedDistrict: nDetectedDistrict,
        detectedCity: neshan.city ? nCity : null,
        source: "neshan"
      });
    }
  }

  try {
    // Tier 2: Nominatim + MapLibre vector road-hint fusion
    const data = await queryNominatim(lat, lng, mode === "exact" ? 18 : 17);
    if (!data) {
      return NextResponse.json({
        success: true,
        address: fallbackAddress,
        detectedDistrict: fallbackDetectedDistrict,
        detectedCity: null,
        source: hintFallback ? "vector_hint" : "fallback"
      });
    }

    const addr = data?.address || {};
    const displayName = typeof data?.display_name === "string" ? data.display_name : "";

    const rawCityFromGeo = addr.city || addr.town || addr.county || "";
    const city = normalizeTehranLabel(rawCityFromGeo || fallbackCity);
    const detectedCity = rawCityFromGeo ? city : null;
    const rawGeoArea = normalizeTehranLabel(
      addr.neighbourhood || addr.suburb || addr.quarter || ""
    );
    const detectedDistrict = resolveDetectedDistrict(rawGeoArea, city);
    const rawArea = rawGeoArea || normalizeTehranLabel(addr.city_district || "");
    const area = detectedDistrict || rawArea || district;
    let rawRoad = normalizeTehranLabel(
      addr.road ||
        addr.pedestrian ||
        addr.residential ||
        addr.primary ||
        addr.secondary ||
        addr.tertiary ||
        addr.trunk ||
        addr.street ||
        ""
    );
    const houseNumber = addr.house_number ? `پلاک ${toPersianDigits(addr.house_number)}` : "";

    // In exact mode, if zoom=18 landed on a building/block without a road name, retry at zoom=17
    if (mode === "exact" && !rawRoad) {
      const streetData = await queryNominatim(lat, lng, 17).catch(() => null);
      const sAddr = streetData?.address || {};
      rawRoad = normalizeTehranLabel(
        sAddr.road ||
          sAddr.pedestrian ||
          sAddr.residential ||
          sAddr.primary ||
          sAddr.secondary ||
          sAddr.tertiary ||
          sAddr.trunk ||
          sAddr.street ||
          extractMainStreetFromDisplayName(streetData?.display_name || "") ||
          ""
      );
    }

    let formatted = "";
    if (mode === "exact") {
      const streetParts: string[] = [];
      if (!rawRoad) {
        if (majorRoadHint) streetParts.push(majorRoadHint);
        if (roadHint && !roadsOverlap(roadHint, majorRoadHint)) streetParts.push(roadHint);
      } else if (isNarrowAlley(rawRoad)) {
        const arterial =
          majorRoadHint || (roadHint && !isNarrowAlley(roadHint) ? roadHint : "");
        if (arterial && !roadsOverlap(arterial, rawRoad)) {
          streetParts.push(arterial);
        }
        streetParts.push(rawRoad);
      } else if (
        roadHint &&
        !isNarrowAlley(roadHint) &&
        !roadsOverlap(roadHint, rawRoad)
      ) {
        if (isMajorArterialName(roadHint)) {
          streetParts.push(roadHint, rawRoad);
        } else {
          streetParts.push(rawRoad, roadHint);
        }
      } else {
        streetParts.push(rawRoad);
      }

      const parts = uniqueNonEmpty([city, area, ...streetParts, houseNumber]);
      formatted = parts.length > 0 ? parts.join("، ") : fallbackAddress;
    } else {
      // Approximate mode: always try to include at least one main street/boulevard (never house number)
      let mainStreet = "";
      if (rawRoad && !isNarrowAlley(rawRoad)) {
        mainStreet = rawRoad;
      } else {
        const broader = extractMainStreetFromDisplayName(displayName);
        if (broader) {
          mainStreet = broader;
        } else if (majorRoadHint || roadHint) {
          mainStreet = majorRoadHint || roadHint;
        } else {
          const widerData = await queryNominatim(lat, lng, 16).catch(() => null);
          const widerRoad = normalizeTehranLabel(
            widerData?.address?.road ||
              extractMainStreetFromDisplayName(widerData?.display_name || "") ||
              ""
          );
          mainStreet = (widerRoad && !isNarrowAlley(widerRoad) ? widerRoad : "") || rawRoad;
        }
      }

      if (!mainStreet && (majorRoadHint || roadHint)) {
        mainStreet = majorRoadHint || roadHint;
      }

      const approxParts = uniqueNonEmpty([area || district || city, mainStreet]);
      const core = approxParts.length > 0 ? approxParts.join("، ") : district || city;
      formatted = `محدوده تقریبی ${core} (شعاع ${toPersianDigits(radius)} متر)`;
    }

    const normalizedFormatted = normalizeTehranLabel(formatted);
    setCachedGeocode(cacheKey, {
      address: normalizedFormatted,
      detectedDistrict,
      detectedCity
    });

    return NextResponse.json({
      success: true,
      address: normalizedFormatted,
      detectedDistrict,
      detectedCity,
      source: "nominatim"
    });
  } catch {
    return NextResponse.json({
      success: true,
      address: fallbackAddress,
      detectedDistrict: fallbackDetectedDistrict,
      detectedCity: null,
      source: hintFallback ? "vector_hint" : "fallback"
    });
  }
}
