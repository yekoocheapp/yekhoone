import { NextResponse } from "next/server";
import crypto from "node:crypto";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { applyRoundRobinRanking, ALGORITHMIC_BUMP_INTERVAL_MS } from "@/lib/roundRobinBump";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";
import {
  DEFAULT_CITY,
  DEFAULT_PROVINCE,
  getCityCenter,
  isValidIranProvinceCity
} from "@/data/iranLocations";
import { dispatchPropertyAlerts } from "@/lib/messenger";
import {
  detectFarMapDistrictMismatch,
  evaluateLocationConsistency
} from "@/lib/locationConsistency";
import { analyzeListingPure, runShadowModerationForProperty } from "@/lib/aiModerationLite";
import { NSFW_FLAG_THRESHOLD, scanPropertyImagesForNsfw } from "@/lib/aiVisionNsfw";
import { archivePublicUploadToEvidence, archiveTextEvidence } from "@/lib/evidenceBlacklist";
import { applyLocationPrivacy } from "@/lib/propertyPrivacy";
import { sanitizeSafeMediaOrWebUrl } from "@/lib/urlSafety";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { sanitizePartnershipTermsForDb } from "@/lib/partnershipSpecs";
import { pingIndexNow, revalidateSeoRoutes } from "@/lib/seo/indexNow";
import { buildPropertyUrl } from "@/lib/seo/seoConfig";
import { recordApiTelemetry } from "@/lib/telemetry/telemetryStore";

const ALLOWED_CREATOR_ROLES = ["buyer", "seller", "developer", "agent", "agency", "admin"];
const ALLOWED_DEAL_TYPES = ["sale", "rent", "barter", "partnership"];

function sanitizeImageUrls(rawImages: unknown): string[] {
  if (!Array.isArray(rawImages)) return [];
  const validUrls: string[] = [];
  for (const img of rawImages) {
    if (typeof img === "string" && img.trim().length > 0) {
      const trimmed = img.trim();
      const lower = trimmed.toLowerCase();
      if (
        (lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("/")) &&
        !lower.includes("javascript:") &&
        !lower.includes("data:") &&
        !lower.includes("<") &&
        trimmed.length < 2000
      ) {
        validUrls.push(trimmed);
      }
    }
  }
  return validUrls.slice(0, 20);
}

function isValidMonetaryInput(val: unknown): boolean {
  if (val === undefined || val === null || val === "") return true;
  const cleaned = String(val).replace(/[,_\s]/g, "");
  const num = Number(cleaned);
  return !isNaN(num) && isFinite(num) && num >= 0;
}

export async function GET(request: Request) {
  const reqStart = performance.now();
  let statusCode = 200;
  try {
    const currentUser = await getCurrentUser();
    const { searchParams } = new URL(request.url);
    const dealType = searchParams.get("type"); // rent, sale, barter, partnership
    const propertyType = searchParams.get("propertyType"); // آپارتمان, ویلایی, زمین, باغ, کلنگی
    const provinceParam = (searchParams.get("province") || "").trim();
    const cityParam = (searchParams.get("city") || "").trim();
    const district = searchParams.get("district");
    const search = searchParams.get("search");
    const onlyVirtualTour = searchParams.get("virtualTour") === "true";

    const mine = searchParams.get("mine") === "true" || searchParams.get("mine") === "1";

    if (mine) {
      if (!currentUser) {
        return NextResponse.json(
          { error: "برای مشاهده آگهی‌های خودتان لطفاً ابتدا وارد حساب کاربری شوید." },
          { status: 401 }
        );
      }

      const mineWhere =
        currentUser.role === "agency" && currentUser.agencyId
          ? { OR: [{ userId: currentUser.id }, { agencyId: currentUser.agencyId }] }
          : { userId: currentUser.id };

      const myRows = await prisma.property.findMany({
        where: mineWhere,
        include: {
          barterTerms: true,
          partnershipTerms: true,
          agency: {
            select: { id: true, name: true, phone: true, isVerified: true }
          },
          _count: {
            select: { favorites: true }
          }
        },
        orderBy: { createdAt: "desc" }
      });

      const myFormatted = myRows.map((p) => {
        let tags: string[] = [];
        try {
          tags = p.tags ? JSON.parse(p.tags) : [];
        } catch {
          tags = [];
        }
        const isBuyerDemand =
          p.agentRole === "متقاضی" ||
          p.agencyName === "درخواست متقاضی" ||
          (Array.isArray(tags) && tags.includes("درخواست متقاضی"));

        let images: string[] = [];
        if (isBuyerDemand) {
          images = ["/buyer-request-search.jpg"];
        } else {
          try {
            const raw = p.images ? JSON.parse(p.images) : [];
            if (Array.isArray(raw)) {
              images = raw.filter(
                (img: unknown): img is string => typeof img === "string" && img.trim().length > 0
              );
            }
          } catch {
            images = [];
          }
          if (images.length === 0) {
            images = ["/property-default-cover.svg"];
          }
        }

        let virtualTour: Record<string, unknown> | null = null;
        try {
          virtualTour = p.virtualTourData ? JSON.parse(p.virtualTourData) : null;
        } catch {
          virtualTour = null;
        }

        const { _count, ...restProp } = p;
        return {
          ...restProp,
          province: p.province || DEFAULT_PROVINCE,
          city: p.city || DEFAULT_CITY,
          images,
          tags,
          virtualTour,
          videoUrl: p.videoTourUrl,
          viewsCount: p.viewsCount || 0,
          favoritesCount: _count?.favorites || 0,
          canEdit: true,
          moderationStatus: p.moderationStatus || "approved",
          moderationReason: p.moderationComment || null
        };
      });

      return NextResponse.json({
        success: true,
        count: myFormatted.length,
        properties: myFormatted
      });
    }

    // Build where clause - public view only serves approved listings
    const where: Record<string, unknown> = {
      moderationStatus: "approved"
    };

    if (dealType && dealType !== "all") {
      if (dealType === "barter") {
        where.OR = [{ type: "barter" }, { isBarter: true }];
      } else if (dealType === "partnership") {
        where.OR = [{ type: "partnership" }, { isPartnership: true }];
      } else {
        where.type = dealType;
      }
    }

    if (propertyType && propertyType !== "همه") {
      where.propertyType = { contains: propertyType, mode: "insensitive" };
    }

    if (district && district !== "همه") {
      where.district = district;
    }

    if (onlyVirtualTour) {
      where.hasVirtualTour = true;
    }

    if (search && search.trim() !== "") {
      const q = search.trim();
      const searchConditions = [
        { title: { contains: q, mode: "insensitive" } },
        { address: { contains: q, mode: "insensitive" } },
        { district: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } }
      ];
      if (Array.isArray(where.OR)) {
        where.AND = [
          { OR: where.OR },
          { OR: searchConditions }
        ];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const [properties, benchmarkPool, openReports, propertyLocRows] = await Promise.all([
      prisma.property.findMany({
        where,
        include: {
          barterTerms: true,
          partnershipTerms: true,
          agency: {
            select: { id: true, name: true, phone: true, isVerified: true }
          },
          _count: {
            select: { favorites: true }
          }
        },
        orderBy: { createdAt: "desc" }
      }),
      prisma.property.findMany({
        where: { moderationStatus: "approved" },
        select: {
          id: true,
          type: true,
          district: true,
          meters: true,
          totalPrice: true,
          deposit: true,
          rent: true,
          postKind: true,
          agentRole: true,
          agencyName: true,
          tags: true
        }
      }),
      prisma.report.groupBy({
        by: ["targetId"],
        where: {
          targetType: "property",
          status: { in: ["pending", "reviewing"] }
        },
        _count: { id: true }
      }),
      prisma.property
        .findMany({
          select: { id: true, province: true, city: true }
        })
        .catch(() => [] as Array<{ id: number; province: string | null; city: string | null }>)
    ]);

    const locMap = new Map<number, { province: string; city: string }>();
    for (const row of propertyLocRows) {
      locMap.set(Number(row.id), {
        province: row.province || DEFAULT_PROVINCE,
        city: row.city || DEFAULT_CITY
      });
    }

    // Strict province & city scoping: listings only appear in the city they were registered for
    const scopedProperties = properties.filter((p) => {
      const loc = locMap.get(p.id) || { province: DEFAULT_PROVINCE, city: DEFAULT_CITY };
      if (provinceParam && provinceParam !== "همه" && loc.province !== provinceParam) {
        return false;
      }
      if (cityParam && cityParam !== "همه" && loc.city !== cityParam) {
        return false;
      }
      return true;
    });

    const reportCountMap = new Map<string, number>();
    for (const r of openReports) {
      reportCountMap.set(r.targetId, r._count.id);
    }

    // Parse JSON fields (images, tags, virtualTourData)
    const formatted = scopedProperties.map((p) => {
      const loc = locMap.get(p.id) || { province: DEFAULT_PROVINCE, city: DEFAULT_CITY };
      let tags: string[] = [];
      try {
        tags = p.tags ? JSON.parse(p.tags) : [];
      } catch {
        tags = [];
      }

      const isBuyerDemand =
        p.agentRole === "متقاضی" ||
        p.agencyName === "درخواست متقاضی" ||
        (Array.isArray(tags) && tags.includes("درخواست متقاضی"));

      let images: string[] = [];
      if (isBuyerDemand) {
        images = ["/buyer-request-search.jpg"];
      } else {
        try {
          const raw = p.images ? JSON.parse(p.images) : [];
          if (Array.isArray(raw)) {
            images = raw.filter(
              (img: unknown): img is string => typeof img === "string" && img.trim().length > 0
            );
          }
        } catch {
          images = [];
        }
        if (images.length === 0) {
          images = ["/property-default-cover.svg"];
        }
      }

      let virtualTour: Record<string, unknown> | null = null;
      try {
        virtualTour = p.virtualTourData ? JSON.parse(p.virtualTourData) : null;
      } catch {
        virtualTour = null;
      }

      const { _count, ...restProp } = p;
      const pref = normalizeContactPreference(p.contactPreference);
      const isOwnerOrAdmin = Boolean(
        currentUser &&
          (currentUser.role === "admin" ||
            (p.userId && p.userId === currentUser.id) ||
            (currentUser.role === "agency" && currentUser.agencyId && p.agencyId === currentUser.agencyId))
      );
      const canSeePhone =
        isOwnerOrAdmin ||
        (Boolean(currentUser) &&
          !isAgentRestrictedAsGuest(currentUser) &&
          isPhoneAllowedByPreference(pref) &&
          isWithinAllowedHours(p.callHoursAllDay, p.callStartHour, p.callEndHour));
      const canViewDocs = Boolean(currentUser) && !isAgentRestrictedAsGuest(currentUser);

      const safeLocation = applyLocationPrivacy(
        {
          id: p.id,
          lat: p.lat,
          lng: p.lng,
          address: p.address,
          district: p.district,
          city: loc.city,
          locationVisibility: p.locationVisibility,
          locationRadiusMeters: p.locationRadiusMeters
        },
        isOwnerOrAdmin
      );

      return {
        ...restProp,
        province: loc.province,
        city: loc.city,
        address: safeLocation.address,
        lat: safeLocation.lat,
        lng: safeLocation.lng,
        agentPhone: canSeePhone ? p.agentPhone : "",
        agencyPhone: canSeePhone ? p.agencyPhone : "",
        agency: p.agency
          ? {
              ...p.agency,
              phone: canSeePhone ? p.agency.phone : ""
            }
          : null,
        contactPreference: pref,
        callHoursAllDay: p.callHoursAllDay ?? true,
        callStartHour: p.callStartHour ?? 9,
        callEndHour: p.callEndHour ?? 21,
        chatHoursAllDay: p.chatHoursAllDay ?? true,
        chatStartHour: p.chatStartHour ?? 9,
        chatEndHour: p.chatEndHour ?? 22,
        images,
        tags,
        virtualTour,
        videoUrl: p.videoTourUrl,
        coordinates: safeLocation.coordinates,
        partnershipTerms: restProp.partnershipTerms
          ? {
              ...restProp.partnershipTerms,
              documentsJson: canViewDocs ? restProp.partnershipTerms.documentsJson : null
            }
          : null,
        viewsCount: p.viewsCount || 0,
        favoritesCount: _count?.favorites || 0,
        reportsCount: reportCountMap.get(String(p.id)) || 0
      };
    });

    const rankedProperties = applyRoundRobinRanking(formatted, Date.now(), benchmarkPool);

    return NextResponse.json({
      success: true,
      count: rankedProperties.length,
      algorithmicIntervalMs: ALGORITHMIC_BUMP_INTERVAL_MS,
      properties: rankedProperties
    });
  } catch (error: unknown) {
    statusCode = 500;
    console.error("GET Properties Error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام واکشی فایل‌های ملکی رخ داد." },
      { status: 500 }
    );
  } finally {
    recordApiTelemetry({
      domain: "listings_search",
      route: "/api/properties",
      durationMs: performance.now() - reqStart,
      statusCode,
    });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ثبت فایل ملکی، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("propertySubmission", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    if (!ALLOWED_CREATOR_ROLES.includes(user.role)) {
      return NextResponse.json(
        { error: "حساب‌های کاربری متقاضی مسکن مجاز به ثبت مستقیم فایل نیستند. لطفاً نقش کاربری خود را به مالک یا مشاور تغییر دهید." },
        { status: 403 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json(
        { error: AGENT_GUEST_RESTRICTION_MESSAGE },
        { status: 403 }
      );
    }

    const createRate = checkRateLimit(`prop-create:${user.id}`, 20, 15 * 60 * 1000);
    if (!createRate.success) {
      return NextResponse.json(
        { error: "تعداد ثبت آگهی شما در ۱۵ دقیقه گذشته به سقف مجاز رسیده است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(createRate.resetMs / 1000)) } }
      );
    }

    const body = await request.json();
    const {
      title,
      province: rawProvince,
      city: rawCity,
      district,
      address,
      type = "sale",
      propertyType = "آپارتمان",
      meters,
      bedrooms = 0,
      floor = 0,
      totalFloors = 1,
      age = 0,
      totalPrice,
      deposit,
      rent,
      hasParking = false,
      hasElevator = false,
      hasStorage = false,
      hasBalcony = false,
      hasRoofGarden = false,
      hasPoolSaunaJacuzzi = false,
      hasFiberInternet = false,
      hasCentralAntenna = false,
      hasWaterPumpTank = false,
      orientation,
      coolingSystem,
      heatingSystem,
      flooring,
      deedStatus,
      description = "",
      images = [],
      videoUrl,
      videoTourUrl,
      hasVirtualTour = false,
      virtualTourData,
      virtualTour,
      lat = 35.79,
      lng = 51.37,
      locationVisibility = "approximate",
      locationRadiusMeters = 300,
      contactPreference = "both",
      callHoursAllDay = true,
      callStartHour = 9,
      callEndHour = 21,
      chatHoursAllDay = true,
      chatStartHour = 9,
      chatEndHour = 22,
      barterTerms,
      partnershipTerms,
      frontageMeters,
      streetWidth,
      densityPermit,
      postKind
    } = body;

    const trimmedTitle = typeof title === "string" ? title.trim() : "";
    const trimmedDistrict = typeof district === "string" ? district.trim() : "";
    const parsedMeters = Number(meters);

    if (!trimmedTitle || !trimmedDistrict || isNaN(parsedMeters) || !isFinite(parsedMeters) || parsedMeters <= 0 || parsedMeters > 500000) {
      return NextResponse.json(
        { error: "عنوان آگهی، محله و متراژ معتبر الزامی هستند." },
        { status: 400 }
      );
    }

    if (type !== undefined && !ALLOWED_DEAL_TYPES.includes(String(type))) {
      return NextResponse.json({ error: "نوع معامله نامعتبر است." }, { status: 400 });
    }

    if (String(type) === "barter") {
      const barterBlock = await requireModule("barter", {
        userRole: user.role,
        write: true,
      });
      if (barterBlock) return barterBlock;
    }
    if (String(type) === "partnership") {
      const partBlock = await requireModule("partnership", {
        userRole: user.role,
        write: true,
      });
      if (partBlock) return partBlock;
    }

    if (bedrooms !== undefined && (isNaN(Number(bedrooms)) || !isFinite(Number(bedrooms)) || Number(bedrooms) < 0 || Number(bedrooms) > 100)) {
      return NextResponse.json({ error: "تعداد خواب نمی‌تواند منفی یا نامعتبر باشد." }, { status: 400 });
    }

    if (totalFloors !== undefined && (isNaN(Number(totalFloors)) || !isFinite(Number(totalFloors)) || Number(totalFloors) < 1 || Number(totalFloors) > 200)) {
      return NextResponse.json({ error: "تعداد کل طبقات باید حداقل ۱ باشد." }, { status: 400 });
    }

    if (!isValidMonetaryInput(totalPrice)) {
      return NextResponse.json({ error: "مبلغ قیمت کل نامعتبر است." }, { status: 400 });
    }

    if (!isValidMonetaryInput(deposit)) {
      return NextResponse.json({ error: "مبلغ ودیعه نامعتبر است." }, { status: 400 });
    }

    if (!isValidMonetaryInput(rent)) {
      return NextResponse.json({ error: "مبلغ اجاره نامعتبر است." }, { status: 400 });
    }

    if (lat !== undefined && (isNaN(Number(lat)) || !isFinite(Number(lat)) || Number(lat) < -90 || Number(lat) > 90)) {
      return NextResponse.json({ error: "مختصات جغرافیایی (عرض جغرافیایی) نامعتبر است." }, { status: 400 });
    }

    if (lng !== undefined && (isNaN(Number(lng)) || !isFinite(Number(lng)) || Number(lng) < -180 || Number(lng) > 180)) {
      return NextResponse.json({ error: "مختصات جغرافیایی (طول جغرافیایی) نامعتبر است." }, { status: 400 });
    }

    // Partnership Terms Validation
    if (partnershipTerms !== undefined && partnershipTerms !== null) {
      const oShare = Number(partnershipTerms.ownerSharePercent);
      const bShare = Number(partnershipTerms.builderSharePercent);
      if (!isNaN(oShare) && (oShare < 1 || oShare > 99)) {
        return NextResponse.json({ error: "درصد سهم مالک باید بین ۱ تا ۹۹ باشد." }, { status: 400 });
      }
      if (!isNaN(bShare) && (bShare < 1 || bShare > 99)) {
        return NextResponse.json({ error: "درصد سهم سازنده باید بین ۱ تا ۹۹ باشد." }, { status: 400 });
      }
      if (partnershipTerms.projectDurationMonths !== undefined && Number(partnershipTerms.projectDurationMonths) <= 0) {
        return NextResponse.json({ error: "مدت زمان پروژه باید عددی مثبت باشد." }, { status: 400 });
      }
    }

    const slugBase = trimmedTitle
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    const slug = `${slugBase || "property"}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
    const isBarter = type === "barter" || Boolean(barterTerms);
    const isPartnership = type === "partnership" || Boolean(partnershipTerms);

    const sanitizedImages = sanitizeImageUrls(images);

    const isBuyerRequest = user.role === "buyer" || postKind === "buyer_request";
    const resolvedPostKind = isBuyerRequest ? "buyer_request" : "property_listing";
    const resolvedAgentRole =
      user.role === "buyer"
        ? "متقاضی"
        : user.role === "developer"
        ? "سازنده و انبوه‌ساز"
        : user.role === "agent"
        ? "مشاور"
        : user.role === "agency"
        ? "آژانس"
        : "مالک";

    let developerCompanyName: string | null = null;
    if (user.role === "developer") {
      try {
        const devProf = await prisma.developerProfile.findUnique({
          where: { userId: user.id },
          select: { companyName: true }
        });
        developerCompanyName = devProf?.companyName || null;
      } catch {}
    }
    const dealTagLabel =
      type === "rent"
        ? "رهن و اجاره"
        : type === "barter"
        ? "تهاتر"
        : type === "partnership"
        ? "مشارکت"
        : "فروش";
    const tagsList = isBuyerRequest
      ? ["درخواست متقاضی", propertyType, trimmedDistrict, dealTagLabel]
      : [propertyType, trimmedDistrict, dealTagLabel];

    // Resolve property province & city (prefer explicit valid body value, else user's active province/city)
    let userLoc = { province: DEFAULT_PROVINCE, city: DEFAULT_CITY };
    try {
      const uRow = await prisma.user.findUnique({
        where: { id: user.id },
        select: { province: true, city: true }
      });
      if (uRow?.province && uRow?.city) {
        userLoc = { province: uRow.province, city: uRow.city };
      }
    } catch {}

    const reqProvince = typeof rawProvince === "string" ? rawProvince.trim() : "";
    const reqCity = typeof rawCity === "string" ? rawCity.trim() : "";
    const resolvedProvince =
      reqProvince && reqCity && isValidIranProvinceCity(reqProvince, reqCity)
        ? reqProvince
        : userLoc.province;
    const resolvedCity =
      reqProvince && reqCity && isValidIranProvinceCity(reqProvince, reqCity)
        ? reqCity
        : userLoc.city;
    const defaultCenter = getCityCenter(resolvedProvince, resolvedCity);

    // Server-side Location Consistency Guard (blocks mismatched title/map vs district regardless of client form)
    const hasMapLoc = String(locationVisibility || "approximate") !== "hidden";
    const parsedLatForCheck = lat !== undefined ? Number(lat) : defaultCenter.lat;
    const parsedLngForCheck = lng !== undefined ? Number(lng) : defaultCenter.lng;
    const serverMapDistrict = hasMapLoc
      ? detectFarMapDistrictMismatch({
          province: resolvedProvince,
          city: resolvedCity,
          district: trimmedDistrict,
          lat: parsedLatForCheck,
          lng: parsedLngForCheck
        })
      : null;
    const locCheck = evaluateLocationConsistency({
      title: trimmedTitle,
      description: "",
      city: resolvedCity,
      district: trimmedDistrict,
      mapDetectedDistrict: serverMapDistrict,
      hasMapLocation: hasMapLoc
    });
    if (locCheck.hasBlockingMismatch) {
      return NextResponse.json(
        { error: locCheck.blockingIssues[0].message },
        { status: 400 }
      );
    }
    const resolvedImagesArray = isBuyerRequest
      ? ["/buyer-request-search.jpg"]
      : sanitizedImages.length
      ? sanitizedImages
      : ["/property-default-cover.svg"];
    const resolvedDescription = description
      ? String(description)
      : isBuyerRequest
      ? `درخواست ملک ${propertyType} در محدوده ${trimmedDistrict}`
      : `ملک ${propertyType} واقع در محله ${trimmedDistrict}`;

    // Synchronous zero-second safety freeze gate for profanity & NSFW images
    const preTextCheck = analyzeListingPure({
      title: trimmedTitle,
      description: resolvedDescription,
      type: String(type),
      propertyType: String(propertyType),
      meters: parsedMeters,
      bedrooms: Number(bedrooms) || 0,
      floor: Number(floor) || 0,
      totalFloors: Number(totalFloors) || 1,
      totalPrice: totalPrice ? String(totalPrice) : null,
      deposit: deposit ? String(deposit) : null,
      rent: rent ? String(rent) : null,
      district: trimmedDistrict,
      city: resolvedCity,
      isBuyerRequest
    });
    const hasAbusiveText = preTextCheck.reasons.some((r) => r.code === "abusive_language");
    const preNsfwCheck = isBuyerRequest
      ? { available: true, scannedCount: 0, maxNsfwScore: 0, flaggedImages: [] }
      : await scanPropertyImagesForNsfw(JSON.stringify(resolvedImagesArray));
    const hasNsfwImage =
      preNsfwCheck.flaggedImages.length > 0 || preNsfwCheck.maxNsfwScore >= NSFW_FLAG_THRESHOLD;
    const mustFreezeForReview = hasAbusiveText || hasNsfwImage;
    const freezeReason =
      hasAbusiveText && hasNsfwImage
        ? "آگهی به دلیل تشخیص الفاظ نامناسب و تصویر غیرمجاز تا زمان بازبینی تیم نظارت مسدود و در صف بررسی قرار گرفت."
        : hasNsfwImage
        ? "آگهی به دلیل تشخیص تصویر نامناسب تا زمان بازبینی تیم نظارت مسدود و در صف بررسی قرار گرفت."
        : "آگهی به دلیل تشخیص الفاظ نامناسب در متن تا زمان بازبینی تیم نظارت مسدود و در صف بررسی قرار گرفت.";

    // Derived strictly from authenticated identity — never trust client-supplied owner ID
    const property = await prisma.$transaction(async (tx) => {
      const createdProperty = await tx.property.create({
        data: {
          title: trimmedTitle,
          slug,
          district: trimmedDistrict,
          address: address ? String(address).trim() : `${resolvedCity}، ${trimmedDistrict}`,
          type: String(type),
          propertyType: String(propertyType),
          meters: parsedMeters,
          bedrooms: Number(bedrooms) || 0,
          floor: Number(floor) || 0,
          totalFloors: Number(totalFloors) || 1,
          age: Math.max(0, Math.round(Number(age) || 0)),
          totalPrice: totalPrice ? String(totalPrice) : null,
          deposit: deposit ? String(deposit) : null,
          rent: rent ? String(rent) : null,
          hasParking: Boolean(hasParking),
          hasElevator: Boolean(hasElevator),
          hasStorage: Boolean(hasStorage),
          hasBalcony: Boolean(hasBalcony),
          hasRoofGarden: Boolean(hasRoofGarden),
          hasPoolSaunaJacuzzi: Boolean(hasPoolSaunaJacuzzi),
          hasFiberInternet: Boolean(hasFiberInternet),
          hasCentralAntenna: Boolean(hasCentralAntenna),
          hasWaterPumpTank: Boolean(hasWaterPumpTank),
          orientation: orientation ? String(orientation) : null,
          coolingSystem: coolingSystem ? String(coolingSystem) : null,
          heatingSystem: heatingSystem ? String(heatingSystem) : null,
          flooring: flooring ? String(flooring) : null,
          deedStatus: deedStatus ? String(deedStatus) : null,
          description: resolvedDescription,
          images: JSON.stringify(resolvedImagesArray),
          moderationStatus: mustFreezeForReview ? "pending" : "approved",
          moderationComment: mustFreezeForReview ? freezeReason : null,
          videoTourUrl: sanitizeSafeMediaOrWebUrl(videoTourUrl || videoUrl),
          hasVirtualTour: Boolean(hasVirtualTour || virtualTour || virtualTourData),
          virtualTourData: virtualTourData
            ? (typeof virtualTourData === "string" ? virtualTourData : JSON.stringify(virtualTourData))
            : (virtualTour ? JSON.stringify(virtualTour) : null),
          tags: JSON.stringify(tagsList),
          isVerified: Boolean(user.isVerified || user.role === "admin"),
          lat: Number(lat) || defaultCenter.lat,
          lng: Number(lng) || defaultCenter.lng,
          locationVisibility: ["exact", "approximate", "hidden"].includes(String(locationVisibility))
            ? String(locationVisibility)
            : "approximate",
          locationRadiusMeters: Math.min(5000, Math.max(50, Math.round(Number(locationRadiusMeters) || 300))),
          contactPreference: normalizeContactPreference(String(contactPreference)),
          callHoursAllDay: Boolean(callHoursAllDay),
          callStartHour: Math.min(23, Math.max(0, Math.floor(Number(callStartHour ?? 9)))),
          callEndHour: Math.min(23, Math.max(0, Math.floor(Number(callEndHour ?? 21)))),
          chatHoursAllDay: Boolean(chatHoursAllDay),
          chatStartHour: Math.min(23, Math.max(0, Math.floor(Number(chatStartHour ?? 9)))),
          chatEndHour: Math.min(23, Math.max(0, Math.floor(Number(chatEndHour ?? 22)))),
          isBarter,
          isPartnership,
          frontageMeters:
            frontageMeters !== undefined && frontageMeters !== null && frontageMeters !== "" && Number(frontageMeters) > 0
              ? Number(frontageMeters)
              : null,
          streetWidth:
            streetWidth !== undefined && streetWidth !== null && streetWidth !== "" && Number(streetWidth) > 0
              ? Number(streetWidth)
              : null,
          densityPermit: densityPermit ? String(densityPermit).trim().slice(0, 200) : null,
          postKind: resolvedPostKind,
          userId: user.id,
          agencyId: user.agencyId || null,
          agencyName:
            user.agency?.name ||
            (user.role === "developer"
              ? developerCompanyName || "سازنده و انبوه‌ساز"
              : user.role === "agent"
              ? "مشاور مستقل"
              : isBuyerRequest
              ? "درخواست متقاضی"
              : "ثبت مستقیم مالک"),
          agentName: user.fullName,
          agentRole: resolvedAgentRole,
          agentPhone: user.phone || user.contact,
          lastAlgorithmicBump: "تازه ثبت‌شده (سپر نمایش اولیه)",
          nextAlgorithmicBump: "۱۵ دقیقه دیگر"
        }
      });

      if (isBarter && barterTerms) {
        await tx.barterTerms.create({
          data: {
            propertyId: createdProperty.id,
            targetAsset: barterTerms.targetAsset || "apartment",
            targetAssetLabel: barterTerms.targetAssetLabel || "تهاتر با ملک دیگر",
            cashDeltaTomans: barterTerms.cashDeltaTomans ? String(barterTerms.cashDeltaTomans) : null,
            isDirectSwap: Boolean(barterTerms.isDirectSwap),
            notes: barterTerms.notes ? String(barterTerms.notes) : null
          }
        });
      }

      if (isPartnership && partnershipTerms) {
        const sanitizedJv = sanitizePartnershipTermsForDb(
          partnershipTerms as Record<string, unknown>,
          parsedMeters
        );
        await tx.partnershipTerms.create({
          data: {
            propertyId: createdProperty.id,
            ...sanitizedJv
          }
        });
      }

      await tx.property.update({
        where: { id: createdProperty.id },
        data: { province: resolvedProvince, city: resolvedCity }
      });

      return { ...createdProperty, province: resolvedProvince, city: resolvedCity };
    });

    // If frozen for profanity/NSFW, NEVER dispatch public messenger alerts — archive evidence immediately!
    if (mustFreezeForReview) {
      const clientIp = getClientIp(request);
      const snapshot = `عنوان: ${trimmedTitle}\n\nتوضیحات:\n${resolvedDescription}`;
      const vType: "nsfw_image" | "abusive_text" | "both" =
        hasAbusiveText && hasNsfwImage ? "both" : hasNsfwImage ? "nsfw_image" : "abusive_text";

      if (hasNsfwImage && preNsfwCheck.flaggedImages.length > 0) {
        for (const fImg of preNsfwCheck.flaggedImages.slice(0, 4)) {
          await archivePublicUploadToEvidence({
            imageUrl: fImg.url,
            userId: user.id,
            userFullName: user.fullName,
            userPhone: user.phone,
            userContact: user.contact,
            propertyId: property.id,
            propertyTitle: trimmedTitle,
            violationType: vType,
            nsfwScore: fImg.nsfwScore,
            textSnapshot: snapshot,
            ipAddress: clientIp,
            adminNote: freezeReason
          }).catch(() => {});
        }
      } else {
        await archiveTextEvidence({
          userId: user.id,
          userFullName: user.fullName,
          userPhone: user.phone,
          userContact: user.contact,
          propertyId: property.id,
          propertyTitle: trimmedTitle,
          violationType: vType,
          nsfwScore: preNsfwCheck.maxNsfwScore || null,
          textSnapshot: snapshot,
          ipAddress: clientIp,
          adminNote: freezeReason
        }).catch(() => {});
      }
    } else {
      const propPath = buildPropertyUrl(
        property.id,
        property.title,
        property.district,
        property.city
      );
      revalidateSeoRoutes([propPath]);
      void pingIndexNow([propPath]);

      // Fire-and-forget omni-channel real-time alert dispatch (in-app, Telegram, Bale, WhatsApp, Eitaa)
      void dispatchPropertyAlerts({
        ...property,
        barterTerms: isBarter && barterTerms
          ? {
              targetAssetLabel: barterTerms.targetAssetLabel || "تهاتر با ملک دیگر",
              cashDeltaTomans: barterTerms.cashDeltaTomans ? String(barterTerms.cashDeltaTomans) : null,
              isDirectSwap: Boolean(barterTerms.isDirectSwap)
            }
          : null,
        partnershipTerms: isPartnership && partnershipTerms
          ? {
              ownerSharePercent: Number(partnershipTerms.ownerSharePercent) || 60,
              builderSharePercent: Number(partnershipTerms.builderSharePercent) || 40,
              belaAvazTomans: partnershipTerms.belaAvazTomans ? String(partnershipTerms.belaAvazTomans) : null
            }
          : null
      }).catch((err) => {
        console.error("Omni-channel alert dispatch error:", err);
      });
    }

    // Store full analysis record immediately (stays in shadow/pending queue for moderator review)
    void runShadowModerationForProperty(property.id).catch((err) => {
      console.error("Shadow moderation error:", err);
    });

    return NextResponse.json({
      success: true,
      frozenForReview: mustFreezeForReview,
      message: mustFreezeForReview
        ? freezeReason
        : "فایل ملکی با موفقیت در پایگاه‌داده سامانه یه خونه ثبت شد.",
      property
    });
  } catch (error: unknown) {
    console.error("POST Property Error:", error);
    const errObj = error as { name?: string; code?: string; message?: string };
    const message = typeof errObj?.message === "string" ? errObj.message : "";
    const isDev = process.env.NODE_ENV === "development";

    if (errObj?.code === "P2002") {
      return NextResponse.json(
        { error: "یک آگهی مشابه با همین مشخصات قبلاً ثبت شده است؛ لطفاً عنوان را تغییر دهید یا دوباره تلاش کنید." },
        { status: 409 }
      );
    }
    if (errObj?.name === "PrismaClientValidationError" && /Unknown argument/i.test(message)) {
      return NextResponse.json(
        {
          error: "سرور هنوز با نسخه جدید پایگاه‌داده هماهنگ نشده است. لطفاً سرور (npm run dev) را یک‌بار متوقف و دوباره اجرا کنید.",
          ...(isDev ? { detail: message.split("\n").find((l) => l.includes("Unknown argument"))?.trim() || message.slice(0, 240) } : {})
        },
        { status: 500 }
      );
    }
    if (errObj?.code === "P2022" || /no such column/i.test(message)) {
      return NextResponse.json(
        {
          error: "ستون‌های جدید پایگاه‌داده هنوز همگام‌سازی نشده‌اند (prisma db push).",
          ...(isDev ? { detail: message.slice(0, 240) } : {})
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error: "خطایی هنگام ثبت فایل ملکی رخ داد.",
        ...(isDev && message ? { detail: `${errObj?.code || errObj?.name || "Error"}: ${message.split("\n").filter(Boolean).slice(-2).join(" ").slice(0, 240)}` } : {})
      },
      { status: 500 }
    );
  }
}
