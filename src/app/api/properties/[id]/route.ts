import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { evaluatePropertyMerit } from "@/lib/roundRobinBump";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";
import { applyLocationPrivacy } from "@/lib/propertyPrivacy";
import { sanitizeSafeMediaOrWebUrl } from "@/lib/urlSafety";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import { sanitizePartnershipTermsForDb } from "@/lib/partnershipSpecs";
import { analyzeListingPure, runShadowModerationForProperty } from "@/lib/aiModerationLite";
import { NSFW_FLAG_THRESHOLD, scanPropertyImagesForNsfw } from "@/lib/aiVisionNsfw";
import { archivePublicUploadToEvidence, archiveTextEvidence } from "@/lib/evidenceBlacklist";
import { revalidateSeoRoutes } from "@/lib/seo/indexNow";
import {
  detectFarMapDistrictMismatch,
  evaluateLocationConsistency
} from "@/lib/locationConsistency";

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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const propId = Number(id);

    if (isNaN(propId) || propId <= 0) {
      return NextResponse.json({ error: "شناسه فایل نامعتبر است." }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: propId },
      include: {
        barterTerms: true,
        partnershipTerms: true,
        agency: {
          select: { id: true, name: true, phone: true, isVerified: true }
        },
        _count: {
          select: { favorites: true }
        }
      }
    });

    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    const currentUser = await getCurrentUser();

    const isOwner = Boolean(currentUser && property.userId && property.userId === currentUser.id);
    const isAssignedAgent = Boolean(
      currentUser &&
        currentUser.role === "agent" &&
        (property.userId === currentUser.id ||
          (currentUser.phone && property.agentPhone === currentUser.phone) ||
          (currentUser.contact && property.agentPhone === currentUser.contact))
    );
    const isAgencyManager = Boolean(
      currentUser &&
        currentUser.role === "agency" &&
        currentUser.agencyId &&
        property.agencyId === currentUser.agencyId
    );
    const isAdmin = currentUser?.role === "admin";
    const canManageProperty = isOwner || isAssignedAgent || isAgencyManager || isAdmin;
    const canEdit = Boolean(
      currentUser && !isAgentRestrictedAsGuest(currentUser) && canManageProperty
    );

    // Moderation gate: Non-approved listings are only visible to the owner, assigned agent, agency manager, or admin
    if (property.moderationStatus && property.moderationStatus !== "approved") {
      if (!canManageProperty) {
        return NextResponse.json(
          { error: "این فایل ملکی در حال حاضر در حالت انتشار عمومی قرار ندارد." },
          { status: 404 }
        );
      }
    }

    // Record live property view event (with 5s dedup to prevent React StrictMode double-counting)
    let viewIncremented = false;
    try {
      const clientIp = getClientIp(request);
      const viewerKey = currentUser ? `u:${currentUser.id}` : `ip:${clientIp}`;
      const fiveSecondsAgo = new Date(Date.now() - 5000);

      if (property.moderationStatus === "approved") {
        let recentlyViewed = false;
        if (prisma.propertyView) {
          const recent = await prisma.propertyView.findFirst({
            where: {
              propertyId: propId,
              viewerKey,
              createdAt: { gte: fiveSecondsAgo }
            },
            select: { id: true }
          });
          recentlyViewed = Boolean(recent);
          if (!recentlyViewed) {
            await Promise.all([
              prisma.propertyView.create({
                data: { propertyId: propId, viewerKey }
              }),
              prisma.property.update({
                where: { id: propId },
                data: { viewsCount: { increment: 1 } }
              })
            ]);
            viewIncremented = true;
          }
        }
      }
    } catch (viewErr) {
      console.warn("Non-fatal property view tracking error:", viewErr);
    }

    let parsedTags: string[] = [];
    try {
      parsedTags = property.tags ? JSON.parse(property.tags) : [];
    } catch {
      parsedTags = [];
    }

    const isBuyerDemand =
      property.agentRole === "متقاضی" ||
      property.agencyName === "درخواست متقاضی" ||
      (Array.isArray(parsedTags) && parsedTags.includes("درخواست متقاضی"));

    let parsedImages: string[] = [];
    if (isBuyerDemand) {
      parsedImages = ["/buyer-request-search.jpg"];
    } else {
      try {
        const raw = property.images ? JSON.parse(property.images) : [];
        if (Array.isArray(raw)) {
          parsedImages = raw.filter(
            (img: unknown): img is string => typeof img === "string" && img.trim().length > 0
          );
        }
      } catch {
        parsedImages = [];
      }
      if (parsedImages.length === 0) {
        parsedImages = ["/property-default-cover.svg"];
      }
    }

    let parsedVirtualTour: Record<string, unknown> | null = null;
    try {
      parsedVirtualTour = property.virtualTourData ? JSON.parse(property.virtualTourData) : null;
    } catch {
      parsedVirtualTour = null;
    }

    const [benchmarkPool, openReportsCount] = await Promise.all([
      prisma.property.findMany({
        where: {
          moderationStatus: "approved",
          type: property.type,
          ...(property.city ? { city: property.city } : {})
        },
        orderBy: { createdAt: "desc" },
        take: 250,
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
      prisma.report.count({
        where: {
          targetType: "property",
          targetId: String(property.id),
          status: { in: ["pending", "reviewing"] }
        }
      })
    ]);

    const favoritesCount = property._count?.favorites || 0;
    const currentViewsCount = (property.viewsCount || 0) + (viewIncremented ? 1 : 0);

    const merit = evaluatePropertyMerit(
      {
        ...property,
        images: parsedImages,
        tags: parsedTags,
        viewsCount: currentViewsCount,
        favoritesCount,
        reportsCount: openReportsCount
      },
      benchmarkPool
    );

    const pref = normalizeContactPreference(property.contactPreference);
    const isOwnerOrAdmin = canManageProperty;
    const canSeePhone =
      isOwnerOrAdmin ||
      (Boolean(currentUser) &&
        !isAgentRestrictedAsGuest(currentUser) &&
        isPhoneAllowedByPreference(pref) &&
        isWithinAllowedHours(
          property.callHoursAllDay,
          property.callStartHour,
          property.callEndHour
        ));

    let propProvince = (property as unknown as { province?: string }).province;
    let propCity = (property as unknown as { city?: string }).city;
    if (!propProvince || !propCity) {
      try {
        const locRow = await prisma.property.findUnique({
          where: { id: property.id },
          select: { province: true, city: true }
        });
        propProvince = locRow?.province || "تهران";
        propCity = locRow?.city || "تهران";
      } catch {
        propProvince = "تهران";
        propCity = "تهران";
      }
    }

    const safeLocation = applyLocationPrivacy(
      {
        id: property.id,
        lat: property.lat,
        lng: property.lng,
        address: property.address,
        district: property.district,
        city: propCity,
        locationVisibility: property.locationVisibility,
        locationRadiusMeters: property.locationRadiusMeters
      },
      isOwnerOrAdmin
    );

    const canViewDocs = Boolean(currentUser) && !isAgentRestrictedAsGuest(currentUser);
    const { _count: _unusedCount, ...cleanProperty } = property;
    let documentsCount = 0;
    if (cleanProperty.partnershipTerms?.documentsJson) {
      try {
        const parsedDocs = JSON.parse(cleanProperty.partnershipTerms.documentsJson);
        if (Array.isArray(parsedDocs)) documentsCount = parsedDocs.length;
      } catch {}
    }
    const formatted = {
      ...cleanProperty,
      province: propProvince,
      city: propCity,
      address: safeLocation.address,
      lat: safeLocation.lat,
      lng: safeLocation.lng,
      agentPhone: canSeePhone ? property.agentPhone : "",
      agencyPhone: canSeePhone ? property.agencyPhone : "",
      agency: property.agency
        ? {
            ...property.agency,
            phone: canSeePhone ? property.agency.phone : ""
          }
        : null,
      partnershipTerms: cleanProperty.partnershipTerms
        ? {
            ...cleanProperty.partnershipTerms,
            documentsJson: canViewDocs ? cleanProperty.partnershipTerms.documentsJson : null,
            documentsCount
          }
        : null,
      contactPreference: pref,
      callHoursAllDay: property.callHoursAllDay ?? true,
      callStartHour: property.callStartHour ?? 9,
      callEndHour: property.callEndHour ?? 21,
      chatHoursAllDay: property.chatHoursAllDay ?? true,
      chatStartHour: property.chatStartHour ?? 9,
      chatEndHour: property.chatEndHour ?? 22,
      images: parsedImages,
      tags: parsedTags,
      virtualTour: parsedVirtualTour,
      videoUrl: property.videoTourUrl,
      coordinates: safeLocation.coordinates,
      viewsCount: currentViewsCount,
      favoritesCount,
      meritScore: merit.meritScore,
      meritTier: merit.meritTier,
      meritTierLabel: merit.meritTierLabel,
      priceDiffPercent: merit.priceDiffPercent,
      meritBreakdown: merit.meritBreakdown,
      meritTips: merit.meritTips,
      canEdit
    };

    return NextResponse.json({ success: true, property: formatted });
  } catch (error) {
    console.error("GET Property By ID Error:", error);
    return NextResponse.json({ error: "خطا در واکشی مشخصات فایل" }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ویرایش فایل ملکی، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("propertySubmission", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const editRate = checkRateLimit(`prop-edit:${user.id}`, 30, 15 * 60 * 1000);
    if (!editRate.success) {
      return NextResponse.json(
        { error: "تعداد ویرایش‌های آگهی در ۱۵ دقیقه گذشته به سقف مجاز رسیده است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(editRate.resetMs / 1000)) } }
      );
    }

    const { id } = await params;
    const propId = Number(id);
    if (isNaN(propId) || propId <= 0) {
      return NextResponse.json({ error: "شناسه فایل نامعتبر است." }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: propId },
      include: { barterTerms: true, partnershipTerms: true }
    });

    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    // Authorization:
    // 1. Property owner/creator
    // 2. Explicitly assigned agent (same user or matching agent contact)
    // 3. Managing agency manager (role === "agency" and matching agencyId)
    // 4. Admin
    // Membership in an agency alone does NOT grant an agent permission to edit another user's listing.
    const isOwner = Boolean(property.userId && property.userId === user.id);
    const isAssignedAgent = Boolean(
      user.role === "agent" &&
      (property.userId === user.id ||
       (user.phone && property.agentPhone === user.phone) ||
       (user.contact && property.agentPhone === user.contact))
    );
    const isAgencyManager = Boolean(
      user.role === "agency" && user.agencyId && property.agencyId === user.agencyId
    );
    const isAdmin = user.role === "admin";

    if (!isOwner && !isAssignedAgent && !isAgencyManager && !isAdmin) {
      return NextResponse.json(
        { error: "شما مجاز به ویرایش این فایل ملکی نیستید." },
        { status: 403 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json(
        { error: AGENT_GUEST_RESTRICTION_MESSAGE },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      title,
      province,
      city,
      district,
      address,
      type,
      propertyType,
      meters,
      bedrooms,
      floor,
      totalFloors,
      unitsPerFloor,
      age,
      orientation,
      hasParking,
      hasElevator,
      hasStorage,
      hasBalcony,
      hasRoofGarden,
      hasPoolSaunaJacuzzi,
      hasFiberInternet,
      hasCentralAntenna,
      hasWaterPumpTank,
      coolingSystem,
      heatingSystem,
      flooring,
      deedStatus,
      deposit,
      rent,
      totalPrice,
      pricePerMeter,
      description,
      images,
      videoUrl,
      videoTourUrl,
      hasVirtualTour,
      virtualTourData,
      virtualTour,
      tags,
      lat,
      lng,
      locationVisibility,
      locationRadiusMeters,
      contactPreference,
      callHoursAllDay,
      callStartHour,
      callEndHour,
      chatHoursAllDay,
      chatStartHour,
      chatEndHour,
      barterTerms,
      partnershipTerms,
      frontageMeters,
      streetWidth,
      densityPermit
    } = body;

    // Field-level validations
    if (title !== undefined && (typeof title !== "string" || title.trim().length < 3)) {
      return NextResponse.json({ error: "عنوان فایل باید حداقل ۳ کاراکتر باشد." }, { status: 400 });
    }
    if (district !== undefined && (typeof district !== "string" || !district.trim())) {
      return NextResponse.json({ error: "نام محله الزامی است." }, { status: 400 });
    }
    if (meters !== undefined && (isNaN(Number(meters)) || !isFinite(Number(meters)) || Number(meters) <= 0 || Number(meters) > 500000)) {
      return NextResponse.json({ error: "متراژ ملک باید یک عدد مثبت معتبر باشد." }, { status: 400 });
    }
    if (type !== undefined && !ALLOWED_DEAL_TYPES.includes(String(type))) {
      return NextResponse.json({ error: "نوع معامله نامعتبر است." }, { status: 400 });
    }
    if (bedrooms !== undefined && (isNaN(Number(bedrooms)) || !isFinite(Number(bedrooms)) || Number(bedrooms) < 0 || Number(bedrooms) > 100)) {
      return NextResponse.json({ error: "تعداد خواب نمی‌تواند منفی باشد." }, { status: 400 });
    }
    if (totalFloors !== undefined && (isNaN(Number(totalFloors)) || !isFinite(Number(totalFloors)) || Number(totalFloors) < 1 || Number(totalFloors) > 200)) {
      return NextResponse.json({ error: "تعداد کل طبقات باید حداقل ۱ باشد." }, { status: 400 });
    }

    if (totalPrice !== undefined && !isValidMonetaryInput(totalPrice)) {
      return NextResponse.json({ error: "مبلغ قیمت کل نامعتبر است." }, { status: 400 });
    }
    if (deposit !== undefined && !isValidMonetaryInput(deposit)) {
      return NextResponse.json({ error: "مبلغ ودیعه نامعتبر است." }, { status: 400 });
    }
    if (rent !== undefined && !isValidMonetaryInput(rent)) {
      return NextResponse.json({ error: "مبلغ اجاره نامعتبر است." }, { status: 400 });
    }
    if (pricePerMeter !== undefined && !isValidMonetaryInput(pricePerMeter)) {
      return NextResponse.json({ error: "قیمت هر متر نامعتبر است." }, { status: 400 });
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

    const nextType = type !== undefined ? String(type) : property.type;
    const isBarter = nextType === "barter" || Boolean(barterTerms) || (nextType !== "rent" && nextType !== "sale" && property.isBarter);
    const isPartnership = nextType === "partnership" || Boolean(partnershipTerms) || (nextType !== "rent" && nextType !== "sale" && property.isPartnership);

    // Build update data, strictly preserving userId and agencyId invariants
    const updateData: Record<string, unknown> = {};

    if (title !== undefined) updateData.title = String(title).trim();
    if (district !== undefined) updateData.district = String(district).trim();
    if (address !== undefined) updateData.address = String(address).trim();
    if (type !== undefined) updateData.type = String(type);
    if (propertyType !== undefined) updateData.propertyType = String(propertyType);
    if (meters !== undefined) updateData.meters = Number(meters);
    if (bedrooms !== undefined) updateData.bedrooms = Number(bedrooms);
    if (floor !== undefined) updateData.floor = Number(floor);
    if (totalFloors !== undefined) updateData.totalFloors = Number(totalFloors);
    if (unitsPerFloor !== undefined) updateData.unitsPerFloor = Number(unitsPerFloor);
    if (age !== undefined) updateData.age = Number(age);
    if (orientation !== undefined) updateData.orientation = orientation ? String(orientation) : null;
    if (hasParking !== undefined) updateData.hasParking = Boolean(hasParking);
    if (hasElevator !== undefined) updateData.hasElevator = Boolean(hasElevator);
    if (hasStorage !== undefined) updateData.hasStorage = Boolean(hasStorage);
    if (hasBalcony !== undefined) updateData.hasBalcony = Boolean(hasBalcony);
    if (hasRoofGarden !== undefined) updateData.hasRoofGarden = Boolean(hasRoofGarden);
    if (hasPoolSaunaJacuzzi !== undefined) updateData.hasPoolSaunaJacuzzi = Boolean(hasPoolSaunaJacuzzi);
    if (hasFiberInternet !== undefined) updateData.hasFiberInternet = Boolean(hasFiberInternet);
    if (hasCentralAntenna !== undefined) updateData.hasCentralAntenna = Boolean(hasCentralAntenna);
    if (hasWaterPumpTank !== undefined) updateData.hasWaterPumpTank = Boolean(hasWaterPumpTank);
    if (coolingSystem !== undefined) updateData.coolingSystem = coolingSystem ? String(coolingSystem) : null;
    if (heatingSystem !== undefined) updateData.heatingSystem = heatingSystem ? String(heatingSystem) : null;
    if (flooring !== undefined) updateData.flooring = flooring ? String(flooring) : null;
    if (deedStatus !== undefined) updateData.deedStatus = deedStatus ? String(deedStatus) : null;
    if (frontageMeters !== undefined) {
      const f = Number(frontageMeters);
      updateData.frontageMeters = Number.isFinite(f) && f > 0 ? f : null;
    }
    if (streetWidth !== undefined) {
      const sw = Number(streetWidth);
      updateData.streetWidth = Number.isFinite(sw) && sw > 0 ? sw : null;
    }
    if (densityPermit !== undefined) {
      updateData.densityPermit = densityPermit ? String(densityPermit).trim().slice(0, 200) : null;
    }
    if (deposit !== undefined) updateData.deposit = deposit ? String(deposit) : null;
    if (rent !== undefined) updateData.rent = rent ? String(rent) : null;
    if (totalPrice !== undefined) updateData.totalPrice = totalPrice ? String(totalPrice) : null;
    if (pricePerMeter !== undefined) updateData.pricePerMeter = pricePerMeter ? String(pricePerMeter) : null;
    if (description !== undefined) updateData.description = String(description);
    if (lat !== undefined) updateData.lat = Number(lat) || property.lat;
    if (lng !== undefined) updateData.lng = Number(lng) || property.lng;
    if (locationVisibility !== undefined && ["exact", "approximate", "hidden"].includes(String(locationVisibility))) {
      updateData.locationVisibility = String(locationVisibility);
    }
    if (locationRadiusMeters !== undefined) {
      updateData.locationRadiusMeters = Math.min(5000, Math.max(50, Math.round(Number(locationRadiusMeters) || 300)));
    }
    if (contactPreference !== undefined) {
      const normalizedPref = String(contactPreference) === "call_only"
        ? "phone_only"
        : String(contactPreference);
      if (["both", "phone_only", "chat_only"].includes(normalizedPref)) {
        updateData.contactPreference = normalizedPref;
      }
    }
    if (callHoursAllDay !== undefined) updateData.callHoursAllDay = Boolean(callHoursAllDay);
    if (callStartHour !== undefined) updateData.callStartHour = Math.min(23, Math.max(0, Number(callStartHour) || 9));
    if (callEndHour !== undefined) updateData.callEndHour = Math.min(24, Math.max(1, Number(callEndHour) || 21));
    if (chatHoursAllDay !== undefined) updateData.chatHoursAllDay = Boolean(chatHoursAllDay);
    if (chatStartHour !== undefined) updateData.chatStartHour = Math.min(23, Math.max(0, Number(chatStartHour) || 9));
    if (chatEndHour !== undefined) updateData.chatEndHour = Math.min(24, Math.max(1, Number(chatEndHour) || 22));

    updateData.isBarter = isBarter;
    updateData.isPartnership = isPartnership;

    if (images !== undefined) {
      const sanitizedImages = sanitizeImageUrls(images);
      updateData.images = JSON.stringify(sanitizedImages);
    }

    // Synchronous zero-second location consistency guard when location/title fields change
    if (
      title !== undefined ||
      district !== undefined ||
      lat !== undefined ||
      lng !== undefined ||
      locationVisibility !== undefined
    ) {
      const nextTitleCheck = typeof updateData.title === "string" ? updateData.title : property.title;
      const nextDistrictCheck = typeof updateData.district === "string" ? updateData.district : property.district;
      const nextLatCheck = typeof updateData.lat === "number" ? updateData.lat : property.lat;
      const nextLngCheck = typeof updateData.lng === "number" ? updateData.lng : property.lng;
      const nextVisCheck =
        typeof updateData.locationVisibility === "string"
          ? updateData.locationVisibility
          : property.locationVisibility;
      const hasMapLoc = nextVisCheck !== "hidden";
      const serverMapDistrict = hasMapLoc
        ? detectFarMapDistrictMismatch({
            province: property.province,
            city: property.city,
            district: nextDistrictCheck,
            lat: nextLatCheck,
            lng: nextLngCheck
          })
        : null;
      const locCheck = evaluateLocationConsistency({
        title: nextTitleCheck,
        description: "",
        city: property.city,
        district: nextDistrictCheck,
        mapDetectedDistrict: serverMapDistrict,
        hasMapLocation: hasMapLoc
      });
      if (locCheck.hasBlockingMismatch) {
        return NextResponse.json(
          { error: locCheck.blockingIssues[0].message },
          { status: 400 }
        );
      }
    }

    // Synchronous zero-second freeze gate on edits too (profanity / NSFW images)
    const nextTitleForCheck = typeof updateData.title === "string" ? updateData.title : property.title;
    const nextDescForCheck = typeof updateData.description === "string" ? updateData.description : property.description;
    const nextImagesForCheck = typeof updateData.images === "string" ? updateData.images : property.images;
    const editTextCheck = analyzeListingPure({
      title: nextTitleForCheck,
      description: nextDescForCheck,
      type: nextType,
      propertyType: typeof updateData.propertyType === "string" ? updateData.propertyType : property.propertyType,
      meters: typeof updateData.meters === "number" ? updateData.meters : property.meters,
      bedrooms: typeof updateData.bedrooms === "number" ? updateData.bedrooms : property.bedrooms,
      floor: typeof updateData.floor === "number" ? updateData.floor : property.floor,
      totalFloors: typeof updateData.totalFloors === "number" ? updateData.totalFloors : property.totalFloors
    });
    const editHasAbusive = editTextCheck.reasons.some((r) => r.code === "abusive_language");
    const editNsfwCheck = images !== undefined
      ? await scanPropertyImagesForNsfw(nextImagesForCheck)
      : { available: true, scannedCount: 0, maxNsfwScore: 0, flaggedImages: [] };
    const editHasNsfw = editNsfwCheck.flaggedImages.length > 0 || editNsfwCheck.maxNsfwScore >= NSFW_FLAG_THRESHOLD;
    const frozenForReview = Boolean(editHasAbusive || editHasNsfw);
    let freezeReasonText: string | null = null;
    if (frozenForReview) {
      const reasonText =
        editHasAbusive && editHasNsfw
          ? "به دلیل ویرایش حاوی الفاظ و تصویر نامناسب، آگهی تا زمان بازبینی تیم نظارت فریز شد."
          : editHasNsfw
          ? "به دلیل تصویر نامناسب، آگهی تا زمان بازبینی تیم نظارت فریز شد."
          : "به دلیل الفاظ نامناسب در متن، آگهی تا زمان بازبینی تیم نظارت فریز شد.";
      freezeReasonText = reasonText;
      updateData.moderationStatus = "pending";
      updateData.moderationComment = reasonText;

      const snapshot = `عنوان: ${nextTitleForCheck}\n\nتوضیحات:\n${nextDescForCheck}`;
      const vType: "nsfw_image" | "abusive_text" | "both" =
        editHasAbusive && editHasNsfw ? "both" : editHasNsfw ? "nsfw_image" : "abusive_text";
      const ip = getClientIp(request);
      if (editHasNsfw && editNsfwCheck.flaggedImages.length > 0) {
        for (const fImg of editNsfwCheck.flaggedImages.slice(0, 4)) {
          await archivePublicUploadToEvidence({
            imageUrl: fImg.url,
            userId: user.id,
            userFullName: user.fullName,
            userPhone: user.phone,
            userContact: user.contact,
            propertyId: property.id,
            propertyTitle: nextTitleForCheck,
            violationType: vType,
            nsfwScore: fImg.nsfwScore,
            textSnapshot: snapshot,
            ipAddress: ip,
            adminNote: reasonText
          }).catch(() => {});
        }
      } else {
        await archiveTextEvidence({
          userId: user.id,
          userFullName: user.fullName,
          userPhone: user.phone,
          userContact: user.contact,
          propertyId: property.id,
          propertyTitle: nextTitleForCheck,
          violationType: vType,
          textSnapshot: snapshot,
          ipAddress: ip,
          adminNote: reasonText
        }).catch(() => {});
      }
    } else if (property.moderationStatus === "rejected") {
      updateData.moderationStatus = "pending";
      updateData.moderationComment = "ویرایش‌شده توسط آگهی‌دهنده؛ در صف بازبینی مجدد قرار گرفت.";
    }

    if (videoUrl !== undefined || videoTourUrl !== undefined) {
      updateData.videoTourUrl = sanitizeSafeMediaOrWebUrl(videoTourUrl || videoUrl);
    }

    if (hasVirtualTour !== undefined) {
      updateData.hasVirtualTour = Boolean(hasVirtualTour);
    }

    if (virtualTourData !== undefined) {
      updateData.virtualTourData = virtualTourData
        ? (typeof virtualTourData === "string" ? virtualTourData : JSON.stringify(virtualTourData))
        : null;
    } else if (virtualTour !== undefined) {
      updateData.virtualTourData = virtualTour ? JSON.stringify(virtualTour) : null;
    }

    if (tags !== undefined) {
      updateData.tags = JSON.stringify(Array.isArray(tags) ? tags : [property.propertyType, property.district]);
    }

    await prisma.$transaction(async (tx) => {
      await tx.property.update({
        where: { id: propId },
        data: updateData
      });

      if (typeof province === "string" && province.trim() && typeof city === "string" && city.trim()) {
        await tx.property.update({
          where: { id: propId },
          data: { province: province.trim(), city: city.trim() }
        });
      }

      // Handle BarterTerms sync
      if (isBarter && barterTerms) {
        await tx.barterTerms.upsert({
          where: { propertyId: propId },
          create: {
            propertyId: propId,
            targetAsset: barterTerms.targetAsset || "apartment",
            targetAssetLabel: barterTerms.targetAssetLabel || "تهاتر با ملک دیگر",
            cashDeltaTomans: barterTerms.cashDeltaTomans ? String(barterTerms.cashDeltaTomans) : null,
            isDirectSwap: Boolean(barterTerms.isDirectSwap),
            notes: barterTerms.notes ? String(barterTerms.notes) : null
          },
          update: {
            targetAsset: barterTerms.targetAsset || "apartment",
            targetAssetLabel: barterTerms.targetAssetLabel || "تهاتر با ملک دیگر",
            cashDeltaTomans: barterTerms.cashDeltaTomans ? String(barterTerms.cashDeltaTomans) : null,
            isDirectSwap: Boolean(barterTerms.isDirectSwap),
            notes: barterTerms.notes ? String(barterTerms.notes) : null
          }
        });
      } else if (!isBarter) {
        await tx.barterTerms.deleteMany({ where: { propertyId: propId } });
      }

      // Handle PartnershipTerms sync
      if (isPartnership && partnershipTerms) {
        const effectiveMeters = Number(meters !== undefined ? meters : property.meters) || 0;
        const sanitizedJv = sanitizePartnershipTermsForDb(
          partnershipTerms as Record<string, unknown>,
          effectiveMeters
        );
        await tx.partnershipTerms.upsert({
          where: { propertyId: propId },
          create: {
            propertyId: propId,
            ...sanitizedJv
          },
          update: sanitizedJv
        });
      } else if (!isPartnership) {
        await tx.partnershipTerms.deleteMany({ where: { propertyId: propId } });
      }
    });

    const fullUpdated = await prisma.property.findUnique({
      where: { id: propId },
      include: {
        barterTerms: true,
        partnershipTerms: true,
        agency: {
          select: { id: true, name: true, phone: true, isVerified: true }
        }
      }
    });

    void runShadowModerationForProperty(property.id).catch(() => {});
    revalidateSeoRoutes([`/property/${propId}`]);

    const resubmittedForReview = !frozenForReview && property.moderationStatus === "rejected";
    return NextResponse.json({
      success: true,
      frozenForReview,
      resubmittedForReview,
      message: frozenForReview
        ? freezeReasonText
        : resubmittedForReview
        ? "تغییرات ذخیره شد و آگهی شما برای بازبینی مجدد در صف ممیزی قرار گرفت."
        : "مشخصات فایل ملکی با موفقیت به‌روزرسانی شد.",
      property: fullUpdated
    });
  } catch (error: unknown) {
    console.error("PUT Property Error:", error);
    const errObj = error as { name?: string; code?: string; message?: string };
    const message = typeof errObj?.message === "string" ? errObj.message : "";
    const isDev = process.env.NODE_ENV === "development";

    if (errObj?.name === "PrismaClientValidationError" && /Unknown argument/i.test(message)) {
      return NextResponse.json(
        {
          error: "سرور هنوز با نسخه جدید پایگاه‌داده هماهنگ نشده است. لطفاً سرور (npm run dev) را یک‌بار متوقف و دوباره اجرا کنید.",
          ...(isDev ? { detail: message.split("\n").find((l) => l.includes("Unknown argument"))?.trim() || message.slice(0, 240) } : {})
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      {
        error: "خطایی هنگام ویرایش فایل ملکی رخ داد.",
        ...(isDev && message ? { detail: `${errObj?.code || errObj?.name || "Error"}: ${message.split("\n").filter(Boolean).slice(-2).join(" ").slice(0, 240)}` } : {})
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای حذف فایل ملکی، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("propertySubmission", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const deleteRate = checkRateLimit(`prop-delete:${user.id}`, 20, 15 * 60 * 1000);
    if (!deleteRate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های حذف آگهی بیش از حد مجاز است." },
        { status: 429, headers: { "Retry-After": String(Math.ceil(deleteRate.resetMs / 1000)) } }
      );
    }

    const { id } = await params;
    const propId = Number(id);
    if (isNaN(propId) || propId <= 0) {
      return NextResponse.json({ error: "شناسه فایل نامعتبر است." }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: propId }
    });

    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    // Authorization: User must be owner, managing agency (role === "agency"), or admin.
    // Unassigned agents or agents in the same agency cannot delete listings they do not own.
    const isOwner = Boolean(property.userId && property.userId === user.id);
    const isAgencyManager = Boolean(
      user.role === "agency" && user.agencyId && property.agencyId === user.agencyId
    );
    const isAdmin = user.role === "admin";

    if (!isOwner && !isAgencyManager && !isAdmin) {
      return NextResponse.json(
        { error: "شما مجاز به حذف این فایل ملکی نیستید." },
        { status: 403 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json(
        { error: AGENT_GUEST_RESTRICTION_MESSAGE },
        { status: 403 }
      );
    }

    // Relational check: Prevent deletion ONLY if live or concluded Neshasst contract sessions exist.
    // Unconfirmed scheduled or cancelled bookings must not allow third-party delete lockout (SEC-HIGH-03).
    const bindingSessionsCount = await prisma.neshasstSession.count({
      where: { propertyId: propId, status: { in: ["live", "concluded"] } }
    });

    if (bindingSessionsCount > 0) {
      return NextResponse.json(
        {
          error: "امکان حذف این فایل ملکی وجود ندارد زیرا دارای جلسه نشست فعال یا قرارداد منعقدشده است."
        },
        { status: 409 }
      );
    }

    // Safely delete dependent records and property atomically
    await prisma.$transaction(async (tx) => {
      await tx.neshasstSession.deleteMany({
        where: { propertyId: propId, status: { notIn: ["live", "concluded"] } }
      });
      await tx.favorite.deleteMany({ where: { propertyId: propId } });
      await tx.barterTerms.deleteMany({ where: { propertyId: propId } });
      await tx.partnershipTerms.deleteMany({ where: { propertyId: propId } });
      await tx.property.delete({ where: { id: propId } });
    });

    revalidateSeoRoutes([`/property/${propId}`]);

    return NextResponse.json({
      success: true,
      message: "فایل ملکی مورد نظر با موفقیت از سامانه حذف شد."
    });
  } catch (error: unknown) {
    console.error("DELETE Property Error:", error);
    return NextResponse.json(
      { error: "خطایی هنگام حذف فایل ملکی رخ داد." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری شوید." }, { status: 401 });
    }

    const { id } = await params;
    const propId = Number(id);
    if (!Number.isInteger(propId) || propId <= 0) {
      return NextResponse.json({ error: "شناسه فایل نامعتبر است." }, { status: 400 });
    }

    const body = (await request.json().catch(() => ({}))) as { status?: string };
    if (body.status !== "sold" && body.status !== "approved") {
      return NextResponse.json(
        { error: "وضعیت درخواستی نامعتبر است (فقط sold یا approved مجاز است)." },
        { status: 400 }
      );
    }

    const property = await prisma.property.findUnique({
      where: { id: propId },
      select: { id: true, userId: true, agencyId: true, moderationStatus: true },
    });
    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    const isOwner = Boolean(property.userId && property.userId === user.id);
    const isAgencyManager = Boolean(
      user.role === "agency" && user.agencyId && property.agencyId === user.agencyId
    );
    const isAdmin = user.role === "admin";
    if (!isOwner && !isAgencyManager && !isAdmin) {
      return NextResponse.json({ error: "شما مجاز به تغییر وضعیت این آگهی نیستید." }, { status: 403 });
    }

    // Security invariant: non-admins may only toggle between approved <-> sold
    if (
      !isAdmin &&
      property.moderationStatus !== "approved" &&
      property.moderationStatus !== "sold"
    ) {
      return NextResponse.json(
        { error: "تغییر وضعیت این آگهی تا پیش از پایان بررسی مدیریت مجاز نیست." },
        { status: 409 }
      );
    }

    const updated = await prisma.property.update({
      where: { id: propId },
      data: { moderationStatus: body.status },
      select: { id: true, moderationStatus: true },
    });

    revalidateSeoRoutes([`/property/${propId}`]);

    return NextResponse.json({
      success: true,
      property: updated,
      message:
        body.status === "sold"
          ? "آگهی با موفقیت در وضعیت «واگذار شده» قرار گرفت."
          : "آگهی مجدداً فعال شد.",
    });
  } catch (error) {
    console.error("PATCH Property Error:", error);
    return NextResponse.json({ error: "خطا در تغییر وضعیت آگهی" }, { status: 500 });
  }
}
