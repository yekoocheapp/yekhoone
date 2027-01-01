import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import { MODERATION_ENGINE_VERSION } from "@/lib/aiModerationLite";
import { deletePropertyAndMedia } from "@/lib/evidenceBlacklist";
import { getClientIp } from "@/lib/rate-limit";
import { pingIndexNow, revalidateSeoRoutes } from "@/lib/seo/indexNow";
import { buildPropertyUrl } from "@/lib/seo/seoConfig";
import { dispatchPropertyAlerts } from "@/lib/messenger";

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
        { title: { contains: q, mode: "insensitive" } },
        { address: { contains: q, mode: "insensitive" } },
        { district: { contains: q, mode: "insensitive" } },
        { agentName: { contains: q, mode: "insensitive" } }
      ];
    }

    if (moderationStatus && ["approved", "pending", "rejected", "suspended", "sold"].includes(moderationStatus)) {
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
        moderationAnalysis: true,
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
    const { propertyId, moderationStatus, moderationComment, reasonTag } = body || {};

    const numPropId = Number(propertyId);
    if (!numPropId || isNaN(numPropId)) {
      return NextResponse.json({ error: "شناسه فایل ملکی نامعتبر است." }, { status: 400 });
    }

    const validStatuses = ["approved", "pending", "rejected", "suspended", "sold"];
    if (!moderationStatus || !validStatuses.includes(moderationStatus)) {
      return NextResponse.json(
        { error: "وضعیت ممیزی نامعتبر است. مقادیر مجاز: approved, pending, rejected, suspended, sold" },
        { status: 400 }
      );
    }

    const property = await prisma.property.findUnique({
      where: { id: numPropId },
      include: { moderationAnalysis: true }
    });

    if (!property) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    const updatedProperty = await prisma.property.update({
      where: { id: numPropId },
      data: {
        moderationStatus,
        moderationComment: moderationComment !== undefined ? String(moderationComment).trim() : property.moderationComment
      },
      include: {
        barterTerms: true,
        partnershipTerms: true
      }
    });

    const canonicalPropPath = buildPropertyUrl(
      numPropId,
      property.title,
      property.district,
      property.city
    );
    if (moderationStatus === "approved" && property.moderationStatus !== "approved") {
      revalidateSeoRoutes([canonicalPropPath, `/property/${numPropId}`]);
      void pingIndexNow([canonicalPropPath]);

      // Fire-and-forget omni-channel alert dispatch when a pending/suspended listing is approved
      void dispatchPropertyAlerts({
        ...updatedProperty,
        moderationStatus: "approved",
        barterTerms: updatedProperty.barterTerms
          ? {
              targetAssetLabel: updatedProperty.barterTerms.targetAssetLabel || null,
              cashDeltaTomans: updatedProperty.barterTerms.cashDeltaTomans
                ? String(updatedProperty.barterTerms.cashDeltaTomans)
                : null,
              isDirectSwap: Boolean(updatedProperty.barterTerms.isDirectSwap)
            }
          : null,
        partnershipTerms: updatedProperty.partnershipTerms
          ? {
              ownerSharePercent: updatedProperty.partnershipTerms.ownerSharePercent,
              builderSharePercent: updatedProperty.partnershipTerms.builderSharePercent,
              belaAvazTomans: updatedProperty.partnershipTerms.belaAvazTomans
                ? String(updatedProperty.partnershipTerms.belaAvazTomans)
                : null
            }
          : null
      }).catch((err) => {
        console.error("Omni-channel alert dispatch error on admin approval:", err);
      });
    } else if (property.moderationStatus !== moderationStatus) {
      revalidateSeoRoutes([canonicalPropPath, `/property/${numPropId}`]);
    }

    // Save human feedback sample for future local model training on 4060 Ti
    await prisma.moderationFeedback.create({
      data: {
        propertyId: numPropId,
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        aiRiskScore: property.moderationAnalysis?.riskScore ?? null,
        aiVerdict: property.moderationAnalysis?.verdict ?? null,
        humanStatus: moderationStatus,
        reasonTag: typeof reasonTag === "string" && reasonTag.trim() ? reasonTag.trim().slice(0, 64) : null,
        comment: updatedProperty.moderationComment || null,
        engineVersion: property.moderationAnalysis?.engineVersion || MODERATION_ENGINE_VERSION
      }
    }).catch((err) => {
      console.error("ModerationFeedback log error:", err);
    });

    // Notify listing owner automatically on status change
    if (property.userId && property.moderationStatus !== moderationStatus) {
      const statusLabel =
        moderationStatus === "approved"
          ? "تأیید و منتشر شد"
          : moderationStatus === "rejected"
          ? "رد شد"
          : moderationStatus === "suspended"
          ? "موقتاً تعلیق شد"
          : "در انتظار بررسی قرار گرفت";
      const note = updatedProperty.moderationComment ? ` دلیل: ${updatedProperty.moderationComment}` : "";
      await prisma.notification.create({
        data: {
          userId: property.userId,
          type: "system",
          title: `وضعیت آگهی شما: ${statusLabel}`,
          message: `آگهی «${property.title}» توسط تیم نظارت ${statusLabel}.${note}`,
          propertyId: numPropId
        }
      }).catch(() => {});
    }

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
          : moderationStatus === "sold"
          ? "واگذار شده (آرشیو سئو)"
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

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:properties");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      propertyId?: number | string;
      archiveFirst?: boolean;
      blacklistUser?: boolean;
      sendLegalSms?: boolean;
      notifyNetwork?: boolean;
      suspendOtherListings?: boolean;
      reason?: string;
    };

    const numPropId = Number(body.propertyId);
    if (!numPropId || isNaN(numPropId)) {
      return NextResponse.json({ error: "شناسه فایل ملکی نامعتبر است." }, { status: 400 });
    }

    const res = await deletePropertyAndMedia({
      propertyId: numPropId,
      adminUser: {
        id: auth.user.id,
        fullName: auth.user.fullName,
        role: auth.user.role
      },
      archiveFirst: Boolean(body.archiveFirst),
      blacklistUser: Boolean(body.blacklistUser),
      sendLegalSms: body.sendLegalSms !== false,
      notifyNetwork: body.notifyNetwork !== false,
      suspendOtherListings: Boolean(body.suspendOtherListings),
      reason: body.reason,
      ipAddress: getClientIp(request)
    });

    if (res.notFound) {
      return NextResponse.json({ error: "فایل ملکی مورد نظر یافت نشد." }, { status: 404 });
    }

    const parts = ["فایل ملکی و تصاویر عمومی آن با موفقیت حذف شدند"];
    if (res.archivedEvidenceIds.length > 0) {
      parts.push(`${res.archivedEvidenceIds.length} مدرک به‌صورت خصوصی بایگانی شد`);
    }
    if (res.blacklisted) {
      parts.push("حساب و شماره کاربر در لیست سیاه قرار گرفت");
    }
    if (res.smsSent) {
      parts.push("پیامک اخطار قانونی به کاربر متخلف ارسال شد");
    }
    if (res.suspendedOtherListings > 0) {
      parts.push(`${res.suspendedOtherListings} آگهی فعال دیگر او موقتاً تعلیق شد`);
    }
    const netTotal = res.notifiedAgencyManagers + res.notifiedRecentContacts;
    if (netTotal > 0) {
      parts.push(`به ${res.notifiedAgencyManagers} مدیر آژانس و ${res.notifiedRecentContacts} مخاطب ۷ روز اخیر اعلان امنیتی بی‌طرف ارسال شد`);
    }

    return NextResponse.json({
      success: true,
      message: parts.join("؛ ") + ".",
      result: res
    });
  } catch (error: unknown) {
    console.error("DELETE /api/admin/properties error:", error);
    return NextResponse.json({ error: "خطا در حذف فایل ملکی" }, { status: 500 });
  }
}
