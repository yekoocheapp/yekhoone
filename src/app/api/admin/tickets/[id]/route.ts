import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import { dispatchPropertyAlerts } from "@/lib/messenger";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const ticket = await prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) {
      return NextResponse.json({ error: "تیکت / اعتراض یافت نشد." }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      status?: string;
      adminReply?: string;
      restoreProperty?: boolean;
      notifyUser?: boolean;
    };

    const validStatuses = [
      "open",
      "in_review",
      "answered",
      "approved_restored",
      "rejected",
      "closed",
    ];
    const nextStatus =
      body.status && validStatuses.includes(body.status) ? body.status : "answered";
    const adminReply = String(body.adminReply || "").trim().slice(0, 2000);

    let restoredPropertyId: number | null = null;
    if (
      (body.restoreProperty || nextStatus === "approved_restored") &&
      ticket.category === "appeal_property" &&
      ticket.targetId
    ) {
      const propId = Number(ticket.targetId);
      if (Number.isInteger(propId) && propId > 0) {
        const updatedProp = await prisma.property
          .update({
            where: { id: propId },
            data: {
              moderationStatus: "approved",
              moderationComment: adminReply || "تأیید مجدد پس از بررسی اعتراض کاربر",
            },
            include: {
              barterTerms: true,
              partnershipTerms: true,
            },
          })
          .catch(() => null);
        restoredPropertyId = updatedProp?.id ?? null;

        if (updatedProp) {
          void dispatchPropertyAlerts({
            ...updatedProp,
            moderationStatus: "approved",
            barterTerms: updatedProp.barterTerms
              ? {
                  targetAssetLabel: updatedProp.barterTerms.targetAssetLabel || null,
                  cashDeltaTomans: updatedProp.barterTerms.cashDeltaTomans
                    ? String(updatedProp.barterTerms.cashDeltaTomans)
                    : null,
                  isDirectSwap: Boolean(updatedProp.barterTerms.isDirectSwap),
                }
              : null,
            partnershipTerms: updatedProp.partnershipTerms
              ? {
                  ownerSharePercent: updatedProp.partnershipTerms.ownerSharePercent,
                  builderSharePercent: updatedProp.partnershipTerms.builderSharePercent,
                  belaAvazTomans: updatedProp.partnershipTerms.belaAvazTomans
                    ? String(updatedProp.partnershipTerms.belaAvazTomans)
                    : null,
                }
              : null,
          }).catch((err) => {
            console.error("Omni-channel alert dispatch error on appeal restore:", err);
          });
        }
      }
    }

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        status: nextStatus,
        adminReply: adminReply || ticket.adminReply,
        handledBy: auth.user.fullName,
        handledAt: new Date(),
      },
    });

    if (body.notifyUser !== false && adminReply) {
      const title =
        ticket.category === "appeal_property" || ticket.category === "appeal_account"
          ? "نتیجه بررسی اعتراض شما"
          : "پاسخ پشتیبانی یه‌خونه";
      const extra = restoredPropertyId ? " (آگهی شما مجدداً منتشر شد.)" : "";
      await prisma.notification
        .create({
          data: {
            userId: ticket.userId,
            type: "system",
            title,
            message: `درخصوص درخواست «${ticket.subject}»${extra}:\n${adminReply}`,
          },
        })
        .catch(() => {});
    }

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "SUPPORT_TICKET_HANDLE",
      targetType: "SupportTicket",
      targetId: id,
      details: { nextStatus, restoredPropertyId },
    });

    return NextResponse.json({
      success: true,
      restoredPropertyId,
      ticket: updated,
      message: restoredPropertyId
        ? "اعتراض تأیید، آگهی بازگردانی و پاسخ رسمی برای کاربر ارسال شد."
        : "پاسخ با موفقیت ثبت و برای کاربر ارسال شد.",
    });
  } catch (error) {
    console.error("PUT /api/admin/tickets/[id] error:", error);
    return NextResponse.json({ error: "خطا در ثبت پاسخ تیکت." }, { status: 500 });
  }
}
