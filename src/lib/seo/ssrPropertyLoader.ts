import { unstable_cache } from "next/cache";
import prisma from "@/lib/prisma";
import { applyLocationPrivacy } from "@/lib/propertyPrivacy";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference,
} from "@/lib/contactSchedule";
import type { DealType, Property, PropertyCategory, VirtualTourData } from "@/data/properties";
import { SEO_CACHE_TAG } from "./seoConfig";

function parsePriceNumber(raw?: string | null): number {
  if (!raw) return 0;
  const cleaned = String(raw)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[^\d]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface PrismaPublicPropertyRow {
  id: number;
  title: string;
  slug: string;
  province: string;
  city: string;
  district: string;
  address: string;
  type: string;
  propertyType: string;
  meters: number;
  bedrooms: number;
  floor: number;
  totalFloors: number;
  unitsPerFloor: number;
  age: number;
  orientation: string | null;
  hasParking: boolean;
  hasElevator: boolean;
  hasStorage: boolean;
  hasBalcony: boolean;
  hasRoofGarden: boolean;
  hasPoolSaunaJacuzzi: boolean;
  hasFiberInternet: boolean;
  hasCentralAntenna: boolean;
  hasWaterPumpTank: boolean;
  coolingSystem: string | null;
  heatingSystem: string | null;
  flooring: string | null;
  deedStatus: string | null;
  deposit: string | null;
  rent: string | null;
  totalPrice: string | null;
  pricePerMeter: string | null;
  hasVirtualTour: boolean;
  virtualTourData: string | null;
  videoTourUrl: string | null;
  isBarter: boolean;
  isPartnership: boolean;
  frontageMeters: number | null;
  streetWidth: number | null;
  densityPermit: string | null;
  agencyName: string | null;
  agencyPhone: string | null;
  agentName: string | null;
  agentPhone: string | null;
  agentRole: string | null;
  agentRating: number;
  agentDealsCount: number;
  isVerified: boolean;
  images: string;
  tags: string;
  description: string;
  lat: number;
  lng: number;
  locationVisibility: string;
  locationRadiusMeters: number;
  contactPreference: string;
  callHoursAllDay: boolean;
  callStartHour: number;
  callEndHour: number;
  chatHoursAllDay: boolean;
  chatStartHour: number;
  chatEndHour: number;
  lastAlgorithmicBump: string | null;
  nextAlgorithmicBump: string | null;
  bumpIntervalHours: number;
  viewsCount: number;
  userId: string | null;
  createdAt: Date;
  barterTerms?: {
    targetAsset: string;
    targetAssetLabel: string;
    cashDeltaTomans: string | null;
    isDirectSwap: boolean;
    notes: string | null;
  } | null;
  partnershipTerms?: Record<string, unknown> | null;
  _count?: { favorites: number };
}

/**
 * Converts a Prisma Property row into a strictly privacy-safe public `Property` object
 * suitable for embedding in SSR HTML (never leaks exact coords or restricted phone numbers).
 */
export function serializePublicPropertyForSsr(p: PrismaPublicPropertyRow): Property {
  const tagsRaw = parseJsonSafe<unknown>(p.tags, []);
  const tags = Array.isArray(tagsRaw)
    ? tagsRaw.filter((t): t is string => typeof t === "string")
    : [];

  const isBuyerDemand =
    p.agentRole === "متقاضی" ||
    p.agencyName === "درخواست متقاضی" ||
    tags.includes("درخواست متقاضی");

  let images: string[];
  if (isBuyerDemand) {
    images = ["/buyer-request-search.jpg"];
  } else {
    const parsedImages = parseJsonSafe<unknown>(p.images, []);
    images = Array.isArray(parsedImages)
      ? parsedImages.filter(
          (img): img is string => typeof img === "string" && img.trim().length > 0
        )
      : [];
    if (images.length === 0) images = ["/property-default-cover.svg"];
  }

  // Strictly enforce location privacy (never reveal exact coordinates/address unless exact)
  const safeLocation = applyLocationPrivacy(
    {
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      address: p.address,
      district: p.district,
      city: p.city,
      locationVisibility: p.locationVisibility,
      locationRadiusMeters: p.locationRadiusMeters,
    },
    false
  );

  // Strictly enforce phone privacy in SSR HTML
  const pref = normalizeContactPreference(p.contactPreference);
  const canShowPhone =
    isPhoneAllowedByPreference(pref) &&
    isWithinAllowedHours(p.callHoursAllDay, p.callStartHour, p.callEndHour);

  const virtualTour = parseJsonSafe<VirtualTourData | undefined>(
    p.virtualTourData,
    undefined
  );

  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    province: p.province || "تهران",
    city: p.city || "تهران",
    district: p.district,
    address: safeLocation.address,
    type: (["sale", "rent", "barter", "partnership"].includes(p.type)
      ? p.type
      : "sale") as DealType,
    propertyType: (p.propertyType || "آپارتمان") as PropertyCategory,
    meters: p.meters,
    bedrooms: p.bedrooms,
    floor: p.floor,
    totalFloors: p.totalFloors,
    unitsPerFloor: p.unitsPerFloor,
    age: p.age,
    orientation: (p.orientation || "جنوبی") as Property["orientation"],
    hasParking: p.hasParking,
    hasElevator: p.hasElevator,
    hasStorage: p.hasStorage,
    hasBalcony: p.hasBalcony,
    hasRoofGarden: p.hasRoofGarden,
    hasPoolSaunaJacuzzi: p.hasPoolSaunaJacuzzi,
    hasFiberInternet: p.hasFiberInternet,
    hasCentralAntenna: p.hasCentralAntenna,
    hasWaterPumpTank: p.hasWaterPumpTank,
    coolingSystem: p.coolingSystem || "کولر آبی / گازی",
    heatingSystem: p.heatingSystem || "پکیج / شوفاژ",
    flooring: p.flooring || "سنگ / سرامیک",
    deedStatus: p.deedStatus || "سند تک‌برگ",
    deposit: parsePriceNumber(p.deposit),
    rent: parsePriceNumber(p.rent),
    totalPrice: parsePriceNumber(p.totalPrice) || undefined,
    pricePerMeter: parsePriceNumber(p.pricePerMeter) || undefined,
    agencyName: p.agencyName || "مالک شخصی",
    agencyPhone: canShowPhone ? p.agencyPhone || "" : "",
    agentName: p.agentName || "آگهی‌دهنده",
    agentRole: p.agentRole || "مالک",
    agentPhone: canShowPhone ? p.agentPhone || "" : "",
    agentRating: p.agentRating || 4.9,
    agentDealsCount: p.agentDealsCount || 0,
    isVerified: p.isVerified,
    images,
    tags,
    description: p.description,
    coordinates: safeLocation.coordinates ?? { lat: 0, lng: 0 },
    locationVisibility: (["exact", "approximate", "hidden"].includes(
      p.locationVisibility
    )
      ? p.locationVisibility
      : "approximate") as Property["locationVisibility"],
    locationRadiusMeters: p.locationRadiusMeters || 300,
    contactPreference: pref,
    callHoursAllDay: p.callHoursAllDay,
    callStartHour: p.callStartHour,
    callEndHour: p.callEndHour,
    chatHoursAllDay: p.chatHoursAllDay,
    chatStartHour: p.chatStartHour,
    chatEndHour: p.chatEndHour,
    userId: p.userId,
    createdAt: p.createdAt.toISOString(),
    lastAlgorithmicBump: p.lastAlgorithmicBump || undefined,
    nextAlgorithmicBump: p.nextAlgorithmicBump || undefined,
    bumpIntervalHours: p.bumpIntervalHours || 4,
    viewsCount: p.viewsCount || 0,
    favoritesCount: p._count?.favorites || 0,
    hasVirtualTour: p.hasVirtualTour,
    videoUrl: p.videoTourUrl || undefined,
    virtualTour,
    isBarter: p.isBarter,
    barterTerms: p.barterTerms
      ? {
          targetAsset: p.barterTerms.targetAsset as "apartment",
          targetAssetLabel: p.barterTerms.targetAssetLabel,
          cashDeltaTomans: parsePriceNumber(p.barterTerms.cashDeltaTomans) || undefined,
          isDirectSwap: p.barterTerms.isDirectSwap,
          notes: p.barterTerms.notes || undefined,
        }
      : undefined,
    isPartnership: p.isPartnership,
    partnershipTerms: p.partnershipTerms
      ? (p.partnershipTerms as unknown as Property["partnershipTerms"])
      : undefined,
    frontageMeters: p.frontageMeters ?? undefined,
    streetWidth: p.streetWidth ?? undefined,
    densityPermit: p.densityPermit ?? undefined,
  };
}

export const loadInitialHomeProperties = unstable_cache(
  async (province: string, city: string): Promise<Property[]> => {
    try {
      const rows = await prisma.property.findMany({
        where: {
          moderationStatus: "approved",
          province,
          city,
        },
        include: {
          barterTerms: true,
          partnershipTerms: true,
          _count: { select: { favorites: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 36,
      });
      return rows.map((r) => serializePublicPropertyForSsr(r as unknown as PrismaPublicPropertyRow));
    } catch (error) {
      console.error("loadInitialHomeProperties error:", error);
      return [];
    }
  },
  ["ssr-home-properties"],
  { revalidate: 60, tags: [SEO_CACHE_TAG] }
);

export async function loadInitialPropertyDetail(
  propId: number
): Promise<Property | null> {
  try {
    const row = await prisma.property.findUnique({
      where: { id: propId },
      include: {
        barterTerms: true,
        partnershipTerms: true,
        _count: { select: { favorites: true } },
      },
    });
    if (!row || row.moderationStatus !== "approved") return null;
    return serializePublicPropertyForSsr(row as unknown as PrismaPublicPropertyRow);
  } catch (error) {
    console.error("loadInitialPropertyDetail error:", error);
    return null;
  }
}
