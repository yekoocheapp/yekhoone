import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const moderationStatus = searchParams.get("status")?.trim() || "";
    const type = searchParams.get("type")?.trim() || "";
    const agencyId = searchParams.get("agencyId")?.trim() || "";

    const whereClause: Record<string, unknown> = {};

    if (q) {
      whereClause.OR = [
        { title: { contains: q } },
        { address: { contains: q } },
        { district: { contains: q } },
        { agentName: { contains: q } }
      ];
    }

    if (moderationStatus && ["approved", "pending", "rejected", "suspended"].includes(moderationStatus)) {
      whereClause.moderationStatus = moderationStatus;
    }

    if (type && ["sale", "rent", "barter", "partnership"].includes(type)) {
      whereClause.type = type;
    }

    if (agencyId) {
      whereClause.agencyId = agencyId;
    }

    const properties = await prisma.property.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            contact: true,
            role: true
          }
        },
        agency: {
          select: {
            id: true,
            name: true,
            isVerified: true
          }
        },
        barterTerms: true,
        partnershipTerms: true,
        _count: {
          select: {
            neshasstSessions: true,
            favorites: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      count: properties.length,
      properties
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/properties error:", error);
    return NextResponse.json({ error: "خطا در واکشی فایل‌های ملکی جهت ممیزی" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { propertyId, moderationStatus, moderationComment } = body || {};

    const numPropId = Number(propertyId);
    if (!numPropId || isNaN(numPropId)) {
      return NextResponse.json({ error: "شناسه فایل ملکی نامعتبر است." }, { status: 400 });
    }

    const validStatuses = ["approved", "pending", "rejected", "suspended"];
    if (!moderationStatus || !validStatuses.includes(moderationStatus)) {
      return NextResponse.json(
        { error: "وضعیت ممیزی نامعتبر است. مقادیر مجاز: approved, pending, rejected, suspended" },
        { status: 400 }
      );
    }

    const property = await prisma.property.findUnique({
      where: { id: numPropId }
    });

    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    const updatedProperty = await prisma.property.update({
      where: { id: numPropId },
      data: {
        moderationStatus,
        moderationComment: moderationComment !== undefined ? String(moderationComment).trim() : property.moderationComment
      }
    });

    // Record audit trail
    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: "PROPERTY_MODERATE",
      targetType: "Property",
      targetId: String(numPropId),
      details: {
        propertyId: numPropId,
        propertyTitle: property.title,
        before: {
          moderationStatus: property.moderationStatus,
          moderationComment: property.moderationComment
        },
        after: {
          moderationStatus: updatedProperty.moderationStatus,
          moderationComment: updatedProperty.moderationComment
        }
      }
    });

    return NextResponse.json({
      success: true,
      message: `وضعیت ممیزی فایل با موفقیت به «${
        moderationStatus === "approved"
          ? "تأیید و انتشار عمومی"
          : moderationStatus === "rejected"
          ? "رد انتشار"
          : moderationStatus === "suspended"
          ? "تعلیق موقت"
          : "در انتظار بررسی"
      }» تغییر یافت.`,
      property: updatedProperty
    });
  } catch (error: unknown) {
    console.error("PUT /api/admin/properties error:", error);
    return NextResponse.json({ error: "خطا در ممیزی فایل ملکی" }, { status: 500 });
  }
}
