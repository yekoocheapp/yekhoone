import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { applyLocationPrivacy } from "@/lib/propertyPrivacy";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";
import {
  isPhoneAllowedByPreference,
  isWithinAllowedHours,
  normalizeContactPreference
} from "@/lib/contactSchedule";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const favorites = await prisma.favorite.findMany({
      where: {
        userId: user.id,
        ...(user.role === "admin"
          ? {}
          : {
              property: {
                OR: [{ moderationStatus: "approved" }, { userId: user.id }]
              }
            })
      },
      include: {
        property: {
          include: {
            barterTerms: true,
            partnershipTerms: true,
            agency: {
              select: { id: true, name: true, phone: true, isVerified: true }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const propertyIds = favorites.map((f) => f.propertyId);
    const properties = favorites.map((f) => {
      const p = f.property;
      const isOwnerOrAdmin = Boolean(
        user.role === "admin" ||
          (p.userId && p.userId === user.id) ||
          (user.role === "agency" && user.agencyId && p.agencyId === user.agencyId)
      );
      const pref = normalizeContactPreference(p.contactPreference);
      const canSeePhone =
        isOwnerOrAdmin ||
        (!isAgentRestrictedAsGuest(user) &&
          isPhoneAllowedByPreference(pref) &&
          isWithinAllowedHours(p.callHoursAllDay, p.callStartHour, p.callEndHour));
      const safeLoc = applyLocationPrivacy(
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
        address: safeLoc.address,
        lat: safeLoc.lat,
        lng: safeLoc.lng,
        coordinates: safeLoc.coordinates,
        agentPhone: canSeePhone ? p.agentPhone : "",
        agencyPhone: canSeePhone ? p.agencyPhone : "",
        agency: p.agency
          ? { ...p.agency, phone: canSeePhone ? p.agency.phone : "" }
          : null
      };
    });

    return NextResponse.json({
      success: true,
      propertyIds,
      favorites: properties
    });
  } catch (error) {
    console.error("GET /api/favorites error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست املاک نشان‌شده" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const favRate = checkRateLimit(`fav-post:${user.id}`, 60, 15 * 60 * 1000);
    if (!favRate.success) {
      return NextResponse.json(
        { error: "تعداد درخواست‌های نشان‌کردن بیش از سقف مجاز است." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const rawId = body?.propertyId;
    const propertyId = typeof rawId === "number" ? rawId : parseInt(rawId, 10);

    if (isNaN(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه ملک نامعتبر است." }, { status: 400 });
    }

    // Verify property exists and is publicly approved (unless owner or admin — SEC-MED-06)
    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, title: true, userId: true, moderationStatus: true }
    });
    if (
      !property ||
      (property.moderationStatus !== "approved" &&
        user.role !== "admin" &&
        property.userId !== user.id)
    ) {
      return NextResponse.json({ error: "ملک مورد نظر یافت نشد." }, { status: 404 });
    }

    // Check if already bookmarked so we only notify on a fresh bookmark
    const existingFavorite = await prisma.favorite.findUnique({
      where: {
        userId_propertyId: {
          userId: user.id,
          propertyId
        }
      }
    });

    // Idempotent upsert
    await prisma.favorite.upsert({
      where: {
        userId_propertyId: {
          userId: user.id,
          propertyId
        }
      },
      create: {
        userId: user.id,
        propertyId
      },
      update: {}
    });

    // Send anonymous notification to the post owner (without revealing who bookmarked it)
    if (!existingFavorite && property.userId && property.userId !== user.id) {
      try {
        const notifTitle = "آگهی شما نشان شد";
        const notifMessage = `یک نفر آگهی «${property.title}» شما را نشان کرد.`;
        if (prisma.notification) {
          await prisma.notification.create({
            data: {
              userId: property.userId,
              type: "bookmark",
              title: notifTitle,
              message: notifMessage,
              propertyId: property.id
            }
          });
        } else {
          const id = `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
          await prisma.$executeRaw`
            INSERT INTO Notification (id, userId, type, title, message, propertyId, isRead, createdAt)
            VALUES (${id}, ${property.userId}, 'bookmark', ${notifTitle}, ${notifMessage}, ${property.id}, 0, ${new Date().toISOString()})
          `;
        }
      } catch (notifErr) {
        console.warn("Non-fatal notification insert error:", notifErr);
      }
    }

    return NextResponse.json({
      success: true,
      isFavorite: true,
      propertyId,
      message: "آگهی با موفقیت نشان شد."
    });
  } catch (error) {
    console.error("POST /api/favorites error:", error);
    return NextResponse.json({ error: "خطا در ثبت علاقه‌مندی" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    let propertyId: number | null = null;

    // Check query params first, then json body
    const { searchParams } = new URL(request.url);
    const paramId = searchParams.get("propertyId");
    if (paramId) {
      propertyId = parseInt(paramId, 10);
    } else {
      try {
        const body = await request.json();
        const rawId = body?.propertyId;
        propertyId = typeof rawId === "number" ? rawId : parseInt(rawId, 10);
      } catch {
        // Body might be empty
      }
    }

    if (!propertyId || isNaN(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه ملک نامعتبر است." }, { status: 400 });
    }

    // Delete favorite safely scoped to this user
    await prisma.favorite.deleteMany({
      where: {
        userId: user.id,
        propertyId
      }
    });

    return NextResponse.json({
      success: true,
      isFavorite: false,
      propertyId,
      message: "ملک از نشان‌شده‌ها حذف شد."
    });
  } catch (error) {
    console.error("DELETE /api/favorites error:", error);
    return NextResponse.json({ error: "خطا در حذف از علاقه‌مندی‌ها" }, { status: 500 });
  }
}
