import { NextResponse } from "next/server";

function toPersianDigits(val: number | string): string {
  return String(val).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

function normalizeTehranLabel(input: string): string {
  return input
    .replace(/شهرک\s*قدس\s*\(غرب\)/g, "شهرک غرب")
    .replace(/شهرک\s*قدس/g, "شهرک غرب")
    .replace(/\s+/g, " ")
    .trim();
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
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const mode = searchParams.get("mode") === "exact" ? "exact" : "approximate";
  const cityParam = normalizeTehranLabel(searchParams.get("city") || "");
  const district = normalizeTehranLabel(searchParams.get("district") || "");
  const radius = Math.max(50, Math.min(2000, Math.round(Number(searchParams.get("radius")) || 250)));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: "مختصات جغرافیایی معتبر نیست." },
      { status: 400 }
    );
  }

  const fallbackCity = cityParam || "تهران";
  const fallbackAddress =
    mode === "exact"
      ? district
        ? `${fallbackCity}، ${district}`
        : `${fallbackCity} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
      : district
      ? `محدوده تقریبی ${fallbackCity}، ${district} (شعاع ${toPersianDigits(radius)} متر)`
      : `محدوده تقریبی ${fallbackCity} (شعاع ${toPersianDigits(radius)} متر)`;

  try {
    // Use zoom=17 for approximate too so we always get the nearest street/boulevard name
    const data = await queryNominatim(lat, lng, mode === "exact" ? 18 : 17);
    if (!data) {
      return NextResponse.json({
        success: true,
        address: fallbackAddress,
        source: "fallback"
      });
    }

    const addr = data?.address || {};
    const displayName = typeof data?.display_name === "string" ? data.display_name : "";

    const city = normalizeTehranLabel(addr.city || addr.town || addr.county || fallbackCity);
    const rawArea =
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.city_district ||
      district ||
      "";
    const area = normalizeTehranLabel(rawArea) || district;
    const rawRoad = normalizeTehranLabel(
      addr.road || addr.pedestrian || addr.residential || addr.primary || addr.secondary || ""
    );
    const houseNumber = addr.house_number ? `پلاک ${toPersianDigits(addr.house_number)}` : "";

    let formatted = "";
    if (mode === "exact") {
      const parts = uniqueNonEmpty([city, area, rawRoad, houseNumber]);
      formatted = parts.length > 0 ? parts.join("، ") : fallbackAddress;
    } else {
      // Approximate mode: always try to include at least one main street/boulevard (never house number)
      let mainStreet = "";
      if (rawRoad && !isNarrowAlley(rawRoad)) {
        mainStreet = rawRoad;
      } else {
        // Look for a broader boulevard/avenue in display_name first
        const broader = extractMainStreetFromDisplayName(displayName);
        if (broader) {
          mainStreet = broader;
        } else {
          // Fallback: query zoom=16 to see if a wider arterial road is resolved
          const widerData = await queryNominatim(lat, lng, 16).catch(() => null);
          const widerRoad = normalizeTehranLabel(
            widerData?.address?.road ||
              extractMainStreetFromDisplayName(widerData?.display_name || "") ||
              ""
          );
          mainStreet = (widerRoad && !isNarrowAlley(widerRoad) ? widerRoad : "") || rawRoad;
        }
      }

      const approxParts = uniqueNonEmpty([area || district || city, mainStreet]);
      const core = approxParts.length > 0 ? approxParts.join("، ") : district || city;
      formatted = `محدوده تقریبی ${core} (شعاع ${toPersianDigits(radius)} متر)`;
    }

    return NextResponse.json({
      success: true,
      address: normalizeTehranLabel(formatted),
      source: "nominatim"
    });
  } catch {
    return NextResponse.json({
      success: true,
      address: fallbackAddress,
      source: "fallback"
    });
  }
}
