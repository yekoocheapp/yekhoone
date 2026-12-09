import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const favorites = await prisma.favorite.findMany({
      where: { userId: user.id },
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
    const properties = favorites.map((f) => f.property);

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

    const body = await request.json();
    const rawId = body?.propertyId;
    const propertyId = typeof rawId === "number" ? rawId : parseInt(rawId, 10);

    if (isNaN(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه ملک نامعتبر است." }, { status: 400 });
    }

    // Verify property exists
    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, title: true, userId: true }
    });
    if (!property) {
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
