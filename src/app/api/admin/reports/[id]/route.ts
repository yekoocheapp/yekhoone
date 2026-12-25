import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import {
  archiveEvidenceBuffer,
  banAndBlacklistUser,
  deletePropertyAndMedia,
} from "@/lib/evidenceBlacklist";
import { parseAttachmentList, readPrivateReportImage } from "@/lib/reportEvidence";
import path from "node:path";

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
    if (!id) {
      return NextResponse.json({ error: "شناسه گزارش الزامی است." }, { status: 400 });
    }

    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) {
      return NextResponse.json({ error: "گزارش مورد نظر یافت نشد." }, { status: 404 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      status?: string;
      resolutionNote?: string;
      priority?: string;
      actionTaken?: string;
      bulkResolveTarget?: boolean;
      notifyReporter?: boolean;
      reporterMessage?: string;
      warningMessage?: string;
      sendBanSms?: boolean;
      notifyNetwork?: boolean;
      suspendOtherListings?: boolean;
    };

    const validStatuses = ["pending", "reviewing", "resolved", "dismissed"];
    if (!body.status || !validStatuses.includes(body.status)) {
      return NextResponse.json({ error: "وضعیت جدید گزارش نامعتبر است." }, { status: 400 });
    }
    const status = body.status;
    const resolutionNote =
      body.resolutionNote !== undefined
        ? String(body.resolutionNote).trim().slice(0, 1000)
        : report.resolutionNote;
    const priority =
      body.priority && ["critical", "high", "normal"].includes(body.priority)
        ? body.priority
        : report.priority;
    const actionTaken =
      body.actionTaken &&
      [
        "none",
        "property_suspended",
        "property_deleted",
        "user_banned",
        "agency_unverified",
        "warning_sent",
        "archived_to_evidence",
      ].includes(body.actionTaken)
        ? body.actionTaken
        : report.actionTaken || "none";

    // Optional direct enforcement action on the reported target
    let targetOwnerUserId: string | null = null;
    const actionDetails: Record<string, unknown> = { actionTaken };

    if (status === "resolved" && actionTaken !== "none") {
      if (report.targetType === "property") {
        const propId = Number(report.targetId);
        if (Number.isInteger(propId) && propId > 0) {
          const prop = await prisma.property.findUnique({
            where: { id: propId },
            select: { id: true, title: true, userId: true },
          });
          targetOwnerUserId = prop?.userId || null;

          if (prop && actionTaken === "property_suspended") {
            await prisma.property.update({
              where: { id: propId },
              data: {
                moderationStatus: "suspended",
                moderationComment: resolutionNote || "تعلیق موقت پس از بررسی گزارش تخلف",
              },
            });
          } else if (prop && actionTaken === "property_deleted") {
            const delRes = await deletePropertyAndMedia({
              propertyId: propId,
              adminUser: {
                id: auth.user.id,
                fullName: auth.user.fullName,
                role: auth.user.role,
              },
              archiveFirst: true,
              blacklistUser: false,
              reason: resolutionNote || "حذف پس از تأیید گزارش تخلف",
            });
            actionDetails.deletedProperty = delRes;
          } else if (prop && actionTaken === "user_banned" && prop.userId) {
            const banRes = await banAndBlacklistUser({
              userId: prop.userId,
              reason: resolutionNote || "نقض قوانین سامانه (گزارش تأییدشده)",
              adminUser: {
                id: auth.user.id,
                fullName: auth.user.fullName,
                role: auth.user.role,
              },
              sendLegalSms: Boolean(body.sendBanSms),
              notifyNetwork: body.notifyNetwork !== false,
              suspendOtherListings: body.suspendOtherListings !== false,
            });
            actionDetails.bannedUser = banRes;
          }
        }
      } else if (report.targetType === "user") {
        targetOwnerUserId = report.targetId;
        if (actionTaken === "user_banned") {
          const banRes = await banAndBlacklistUser({
            userId: report.targetId,
            reason: resolutionNote || "نقض قوانین سامانه (گزارش تأییدشده)",
            adminUser: {
              id: auth.user.id,
              fullName: auth.user.fullName,
              role: auth.user.role,
            },
            sendLegalSms: Boolean(body.sendBanSms),
            notifyNetwork: body.notifyNetwork !== false,
            suspendOtherListings: body.suspendOtherListings !== false,
          });
          actionDetails.bannedUser = banRes;
        }
      } else if (report.targetType === "agency" && actionTaken === "agency_unverified") {
        await prisma.agency.updateMany({
          where: { id: report.targetId },
          data: { isVerified: false },
        });
      } else if (report.targetType === "chat_message") {
        let snap: Record<string, unknown> | null = null;
        try {
          snap = report.snapshotJson ? JSON.parse(report.snapshotJson) : null;
        } catch {
          snap = null;
        }
        const senderId = typeof snap?.senderId === "string" ? snap.senderId : null;
        targetOwnerUserId = senderId;

        if (actionTaken === "user_banned" && senderId) {
          const banRes = await banAndBlacklistUser({
            userId: senderId,
            reason: resolutionNote || "ارسال پیام متخلفانه در گفتگو (گزارش تأییدشده)",
            adminUser: {
              id: auth.user.id,
              fullName: auth.user.fullName,
              role: auth.user.role,
            },
            sendLegalSms: Boolean(body.sendBanSms),
            notifyNetwork: body.notifyNetwork !== false,
            suspendOtherListings: body.suspendOtherListings !== false,
          });
          actionDetails.bannedUser = banRes;
        }
      }

      if (actionTaken === "archived_to_evidence") {
        let snap: Record<string, unknown> | null = null;
        try {
          snap = report.snapshotJson ? JSON.parse(report.snapshotJson) : null;
        } catch {
          snap = null;
        }
        const attachList = parseAttachmentList(report.attachmentFiles);
        const textSnapshot = JSON.stringify({
          reportId: report.id,
          reason: report.reason,
          description: report.description,
          resolutionNote,
          targetType: report.targetType,
          targetId: report.targetId,
          snapshot: snap,
        });
        const violationType: "nsfw_image" | "abusive_text" | "both" | "fraud" =
          report.reason === "fraud" || report.reason === "phishing"
            ? "fraud"
            : report.reason === "inappropriate"
            ? attachList.length > 0
              ? "both"
              : "nsfw_image"
            : "abusive_text";

        if (attachList.length > 0) {
          const first = await readPrivateReportImage(attachList[0]);
          if (first) {
            const ev = await archiveEvidenceBuffer({
              buffer: first.buffer,
              ext: path.extname(attachList[0]) || ".jpg",
              userId:
                (typeof snap?.senderId === "string" ? snap.senderId : null) ||
                targetOwnerUserId ||
                null,
              userFullName: typeof snap?.senderName === "string" ? snap.senderName : null,
              userPhone: typeof snap?.senderPhone === "string" ? snap.senderPhone : null,
              userContact: typeof snap?.senderContact === "string" ? snap.senderContact : null,
              propertyId: typeof snap?.propertyId === "number" ? snap.propertyId : null,
              propertyTitle: typeof snap?.propertyTitle === "string" ? snap.propertyTitle : null,
              violationType,
              textSnapshot,
              adminNote: resolutionNote || `بایگانی‌شده از گزارش ${report.id}`,
            });
            actionDetails.evidenceId = ev.id;
          }
        } else {
          const ev = await prisma.evidenceRecord.create({
            data: {
              userId:
                (typeof snap?.senderId === "string" ? snap.senderId : null) ||
                targetOwnerUserId ||
                null,
              userFullName: typeof snap?.senderName === "string" ? snap.senderName : null,
              userPhone: typeof snap?.senderPhone === "string" ? snap.senderPhone : null,
              userContact: typeof snap?.senderContact === "string" ? snap.senderContact : null,
              propertyId: typeof snap?.propertyId === "number" ? snap.propertyId : null,
              propertyTitle: typeof snap?.propertyTitle === "string" ? snap.propertyTitle : null,
              violationType,
              textSnapshot,
              adminNote: resolutionNote || `بایگانی‌شده از گزارش ${report.id}`,
              status: "archived",
            },
          });
          actionDetails.evidenceId = ev.id;
        }
      }
    }

    // Optional official warning to the target owner/user via YeKhoone Support drawer
    if (body.warningMessage && body.warningMessage.trim() && targetOwnerUserId) {
      await prisma.notification
        .create({
          data: {
            userId: targetOwnerUserId,
            type: "system",
            title: "تذکر رسمی پشتیبانی یه‌خونه",
            message: body.warningMessage.trim().slice(0, 1200),
          },
        })
        .catch(() => {});
    }

    const isClosing = status === "resolved" || status === "dismissed";
    const resolvedAt = isClosing ? new Date() : report.resolvedAt;
    const resolvedBy = isClosing ? auth.user.fullName : report.resolvedBy;
    const notifyReporter =
      Boolean(body.notifyReporter) &&
      (isClosing || status === "reviewing");

    // Update this report (or bulk-resolve all open reports for the exact same target)
    let bulkAffectedCount = 1;
    let reporterIdsToNotify: string[] = [report.reporterId];

    if (body.bulkResolveTarget && isClosing) {
      const siblingOpen = await prisma.report.findMany({
        where: {
          targetType: report.targetType,
          targetId: report.targetId,
          status: { in: ["pending", "reviewing"] },
        },
        select: { id: true, reporterId: true },
      });
      reporterIdsToNotify = Array.from(
        new Set([report.reporterId, ...siblingOpen.map((s) => s.reporterId)])
      );
      const upd = await prisma.report.updateMany({
        where: {
          OR: [
            { id: report.id },
            {
              targetType: report.targetType,
              targetId: report.targetId,
              status: { in: ["pending", "reviewing"] },
            },
          ],
        },
        data: {
          status,
          priority,
          actionTaken,
          resolutionNote,
          resolvedBy,
          resolvedAt,
          reporterNotified: notifyReporter,
        },
      });
      bulkAffectedCount = upd.count;
    } else {
      await prisma.report.update({
        where: { id },
        data: {
          status,
          priority,
          actionTaken,
          resolutionNote,
          resolvedBy,
          resolvedAt,
          reporterNotified: notifyReporter,
        },
      });
    }

    // Notify reporter(s) via official blue-tick Support drawer (neutral, never leaks private offender data)
    if (notifyReporter && reporterIdsToNotify.length > 0) {
      const customMsg =
        typeof body.reporterMessage === "string"
          ? body.reporterMessage.trim().slice(0, 1200)
          : "";
      const defaultMsg =
        status === "reviewing"
          ? "گزارش ارسالی شما دریافت شد و هم‌اکنون در حال بررسی توسط تیم نظارت یه‌خونه است. نتیجه نهایی پس از اتمام بررسی به شما اطلاع داده می‌شود."
          : status === "resolved"
          ? "گزارش ارسالی شما توسط تیم نظارت یه‌خونه بررسی شد و اقدام لازم مطابق قوانین سامانه انجام گرفت. از همکاری شما سپاسگزاریم."
          : "گزارش ارسالی شما توسط تیم نظارت یه‌خونه بررسی شد. در این مورد تخلفی احراز نگردید. از دقت و همراهی شما سپاسگزاریم.";
      const title =
        status === "reviewing"
          ? "به‌روزرسانی وضعیت گزارش شما"
          : "نتیجه بررسی گزارش شما";
      const msg = customMsg || defaultMsg;
      await prisma.notification
        .createMany({
          data: reporterIdsToNotify.map((uid) => ({
            userId: uid,
            type: "system",
            title,
            message: msg,
          })),
        })
        .catch(() => {});
    }

    const updatedReport = await prisma.report.findUnique({ where: { id } });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "REPORT_RESOLVE",
      targetType: "Report",
      targetId: id,
      details: {
        reportId: id,
        targetType: report.targetType,
        targetId: report.targetId,
        bulkAffectedCount,
        notifyReporter,
        ...actionDetails,
        before: { status: report.status, resolutionNote: report.resolutionNote },
        after: { status, resolutionNote },
      },
    });

    return NextResponse.json({
      success: true,
      bulkAffectedCount,
      message:
        bulkAffectedCount > 1
          ? `${bulkAffectedCount} گزارش مربوط به این پرونده به‌روزرسانی شد${notifyReporter ? " و پیام پشتیبانی برای گزارش‌دهندگان ارسال شد." : "."}`
          : `گزارش با موفقیت به وضعیت «${
              status === "resolved"
                ? "رسیدگی و مختومه شده"
                : status === "dismissed"
                ? "رد شده / فاقد تخلف"
                : status === "reviewing"
                ? "در حال بررسی"
                : "در انتظار"
            }» تغییر یافت${notifyReporter ? " و پیام پشتیبانی برای گزارش‌دهنده ارسال شد." : "."}`,
      report: updatedReport,
    });
  } catch (error: unknown) {
    const code = error instanceof Error ? error.message : "";
    if (code === "CANNOT_BAN_ADMIN") {
      return NextResponse.json(
        { error: "مسدودسازی حساب‌های مدیریت از طریق وب مجاز نیست." },
        { status: 403 }
      );
    }
    console.error("PUT /api/admin/reports/:id error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی وضعیت گزارش" }, { status: 500 });
  }
}
