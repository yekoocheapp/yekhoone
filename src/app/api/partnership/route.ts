import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";
import { applyLocationPrivacy } from "@/lib/propertyPrivacy";
import { isAgentRestrictedAsGuest } from "@/lib/agentStatus";

function safeParseStringArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
    }
  } catch {
    // ignore malformed JSON
  }
  return [];
}

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    const modBlock = await requireModule("partnership", {
      userRole: currentUser?.role ?? null,
    });
    if (modBlock) return modBlock;

    const projects = await prisma.property.findMany({
      where: {
        moderationStatus: "approved",
        OR: [{ type: "partnership" }, { isPartnership: true }]
      },
      include: {
        partnershipTerms: true,
        // Security: strictly select public agency fields only (never expose ownerNationalCode, registrationNumber, etc.)
        agency: {
          select: {
            id: true,
            name: true,
            phone: true,
            isVerified: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const formatted = projects.map((p) => {
      const pref = normalizeContactPreference(p.contactPreference);
      const isOwnerOrAdmin = Boolean(
        currentUser && (currentUser.role === "admin" || (p.userId && p.userId === currentUser.id))
      );
      const canSeePhone =
        isOwnerOrAdmin ||
        (Boolean(currentUser) &&
          !isAgentRestrictedAsGuest(currentUser) &&
          isPhoneAllowedByPreference(pref) &&
          isWithinAllowedHours(p.callHoursAllDay, p.callStartHour, p.callEndHour));

      const images = safeParseStringArray(p.images);
      const tags = safeParseStringArray(p.tags);
      const safeLocation = applyLocationPrivacy(
        {
          id: p.id,
          lat: p.lat,
          lng: p.lng,
          address: p.address,
          district: p.district,
          city: p.city,
          locationVisibility: p.locationVisibility,
          locationRadiusMeters: p.locationRadiusMeters
        },
        isOwnerOrAdmin
      );

      return {
        ...p,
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
        images: images.length > 0 ? images : ["/property-default-cover.svg"],
        tags,
        coordinates: safeLocation.coordinates
      };
    });

    return NextResponse.json({
      success: true,
      count: formatted.length,
      partnershipProjects: formatted
    });
  } catch (error) {
    console.error("GET /api/partnership error:", error);
    return NextResponse.json({ error: "خطا در واکشی پروژه‌های مشارکت در ساخت" }, { status: 500 });
  }
}
