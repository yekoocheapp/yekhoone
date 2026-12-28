import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireModuleForCurrentUser } from "@/lib/modules/moduleGuard";
import { parseSafePartnershipDocs } from "@yekhoone/shared";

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
    const modBlock = await requireModuleForCurrentUser("mapAtlas");
    if (modBlock) return modBlock;

    const { searchParams } = new URL(request.url);
    const parseCoordParam = (key: string): number | null => {
      const raw = searchParams.get(key);
      if (raw === null || raw.trim() === "") return null;
      const num = Number(raw);
      return Number.isFinite(num) ? num : null;
    };

    const north = parseCoordParam("north");
    const south = parseCoordParam("south");
    const east = parseCoordParam("east");
    const west = parseCoordParam("west");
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
      north !== null &&
      south !== null &&
      east !== null &&
      west !== null &&
      north >= south &&
      east >= west;

    // Show ONLY approved listings whose owner explicitly pinned an exact map location
    const where: Record<string, unknown> = {
      moderationStatus: "approved",
      locationVisibility: "exact",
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
        floor: true,
        totalFloors: true,
        unitsPerFloor: true,
        age: true,
        orientation: true,
        coolingSystem: true,
        heatingSystem: true,
        flooring: true,
        deedStatus: true,
        hasParking: true,
        hasElevator: true,
        hasStorage: true,
        hasBalcony: true,
        hasRoofGarden: true,
        hasPoolSaunaJacuzzi: true,
        hasFiberInternet: true,
        hasCentralAntenna: true,
        hasWaterPumpTank: true,
        totalPrice: true,
        pricePerMeter: true,
        deposit: true,
        rent: true,
        frontageMeters: true,
        streetWidth: true,
        videoTourUrl: true,
        isBarter: true,
        isPartnership: true,
        hasVirtualTour: true,
        isVerified: true,
        images: true,
        lat: true,
        lng: true,
        locationVisibility: true,
        locationRadiusMeters: true,
        contactPreference: true,
        agentRole: true,
        agencyName: true,
        viewsCount: true,
        createdAt: true,
        agency: {
          select: {
            id: true,
            name: true,
            isVerified: true,
          },
        },
        barterTerms: {
          select: {
            targetAsset: true,
            targetAssetLabel: true,
            cashDeltaTomans: true,
            isDirectSwap: true,
          },
        },
        partnershipTerms: {
          select: {
            ownerSharePercent: true,
            builderSharePercent: true,
            belaAvazTomans: true,
            belaAvazBasis: true,
            projectDurationMonths: true,
            netAreaMeters: true,
            landShape: true,
            plotPosition: true,
            landSlope: true,
            hasSoilTest: true,
            permitStatus: true,
            zoningCode: true,
            permittedFloors: true,
            isWornTexture: true,
            canAggregate: true,
            hasUtmMap: true,
            occupancyStatus: true,
            utilitiesJson: true,
            inheritanceStatus: true,
            legalIssuesJson: true,
            documentsJson: true,
          },
        },
      },
    });

    const exactValidRows = rows.filter(
      (p) =>
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        !(p.lat === 0 && p.lng === 0)
    );

    const filtered =
      polygon.length >= 3
        ? exactValidRows.filter((p) => isPointInPolygon(p.lat, p.lng, polygon))
        : exactValidRows;

    const items = filtered.map((p) => {
      let parsedImages: string[] = [];
      try {
        const arr = JSON.parse(p.images || "[]");
        if (Array.isArray(arr)) parsedImages = arr;
      } catch {
        parsedImages = [];
      }

      const safePartnershipTerms = p.partnershipTerms
        ? {
            ...p.partnershipTerms,
            documentsCount: parseSafePartnershipDocs(p.partnershipTerms.documentsJson).length,
            documentsJson: undefined,
          }
        : null;

      return {
        ...p,
        lat: p.lat,
        lng: p.lng,
        images: parsedImages,
        coverImage: parsedImages[0] || "/property-default-cover.svg",
        partnershipTerms: safePartnershipTerms,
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
