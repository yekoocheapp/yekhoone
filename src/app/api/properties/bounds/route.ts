import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { obfuscateApproximateCoords } from "@/lib/propertyPrivacy";

interface PolygonPoint {
  lat: number;
  lng: number;
}

/**
 * Ray-casting point-in-polygon check for mobile Draw-on-Map search.
 */
function isPointInPolygon(lat: number, lng: number, polygon: PolygonPoint[]): boolean {
  if (polygon.length < 3) return true;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Lightweight geospatial bounds + drawn-polygon query API for YeKhoone Mobile 3D MapLibre Map.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const north = Number(searchParams.get("north"));
    const south = Number(searchParams.get("south"));
    const east = Number(searchParams.get("east"));
    const west = Number(searchParams.get("west"));
    const province = searchParams.get("province")?.trim() || undefined;
    const city = searchParams.get("city")?.trim() || undefined;
    const dealType = searchParams.get("dealType")?.trim() || undefined;
    const category = searchParams.get("category")?.trim() || undefined;
    const polygonParam = searchParams.get("polygon");
    const limit = Math.min(250, Math.max(10, Number(searchParams.get("limit") || 120)));

    let polygon: PolygonPoint[] = [];
    if (polygonParam) {
      try {
        const parsed = JSON.parse(polygonParam);
        if (Array.isArray(parsed)) {
          polygon = parsed
            .filter((p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
            .map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }));
        }
      } catch {
        polygon = [];
      }
    }

    const hasValidBounds =
      Number.isFinite(north) &&
      Number.isFinite(south) &&
      Number.isFinite(east) &&
      Number.isFinite(west) &&
      north >= south &&
      east >= west;

    const where: Record<string, unknown> = {
      moderationStatus: "approved",
      locationVisibility: { not: "hidden" },
    };

    if (hasValidBounds) {
      where.lat = { gte: south, lte: north };
      where.lng = { gte: west, lte: east };
    }
    if (province) where.province = province;
    if (city) where.city = city;

    if (dealType && dealType !== "all") {
      if (dealType === "demand") {
        where.postKind = "buyer_request";
      } else if (dealType === "barter") {
        where.isBarter = true;
      } else if (dealType === "partnership") {
        where.isPartnership = true;
      } else {
        where.type = dealType;
      }
    }

    if (category && category !== "همه") {
      where.propertyType = category;
    }

    const rows = await prisma.property.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        province: true,
        city: true,
        district: true,
        type: true,
        propertyType: true,
        postKind: true,
        meters: true,
        bedrooms: true,
        totalPrice: true,
        pricePerMeter: true,
        deposit: true,
        rent: true,
        frontageMeters: true,
        streetWidth: true,
        isBarter: true,
        isPartnership: true,
        hasVirtualTour: true,
        isVerified: true,
        images: true,
        lat: true,
        lng: true,
        locationVisibility: true,
        locationRadiusMeters: true,
        createdAt: true,
        partnershipTerms: {
          select: {
            ownerSharePercent: true,
            builderSharePercent: true,
            belaAvazTomans: true,
            belaAvazBasis: true,
            netAreaMeters: true,
            zoningCode: true,
            isWornTexture: true
          }
        }
      },
    });

    const filtered =
      polygon.length >= 3
        ? rows.filter((p) => isPointInPolygon(p.lat, p.lng, polygon))
        : rows;

    const items = filtered.map((p) => {
      let parsedImages: string[] = [];
      try {
        const arr = JSON.parse(p.images || "[]");
        if (Array.isArray(arr)) parsedImages = arr;
      } catch {
        parsedImages = [];
      }
      const safeCoords =
        p.locationVisibility === "exact"
          ? { lat: p.lat, lng: p.lng }
          : obfuscateApproximateCoords(p.id, p.lat, p.lng, p.locationRadiusMeters ?? 300);

      return {
        ...p,
        lat: safeCoords.lat,
        lng: safeCoords.lng,
        images: parsedImages,
        coverImage: parsedImages[0] || "/property-default-cover.svg",
      };
    });

    return NextResponse.json({
      success: true,
      count: items.length,
      properties: items,
    });
  } catch (error) {
    console.error("Properties Bounds API Error:", error);
    return NextResponse.json(
      { success: false, error: "خطا در بارگذاری پین‌های نقشه." },
      { status: 500 }
    );
  }
}
