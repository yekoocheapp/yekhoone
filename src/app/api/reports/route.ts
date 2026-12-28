import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";
import { evaluatePropertyReports } from "@/lib/aiModerationLite";
import { parseAttachmentList, sanitizeAttachmentList } from "@/lib/reportEvidence";

const VALID_TARGET_TYPES = ["property", "user", "agency", "chat_message"];
const VALID_REASONS = [
  "fraud",
  "incorrect_price",
  "duplicate",
  "inappropriate",
  "non_responsive",
  "harassment",
  "phishing",
  "misleading_cover",
  "clickbait_title",
  "other",
];

/**
 * GET /api/reports — returns current user's own submitted reports (never leaks offender private data).
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 });
    }

    const modBlock = await requireModule("reportsAndModeration", {
      userRole: user.role,
      write: false,
    });
    if (modBlock) return modBlock;

    const reports = await prisma.report.findMany({
      where: { reporterId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        targetType: true,
        targetId: true,
        reason: true,
        description: true,
        attachmentFiles: true,
        status: true,
        actionTaken: true,
        resolutionNote: true,
        resolvedAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      reports: reports.map((r) => ({
        ...r,
        attachmentFiles: parseAttachmentList(r.attachmentFiles),
      })),
    });
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json({ error: "خطا در دریافت تاریخچه گزارش‌های شما." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای ثبت گزارش تخلف، لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("reportsAndModeration", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    // Tiered anti-brigading rate limit based on account age
    const accountAgeDays = Math.max(
      0,
      Math.floor((Date.now() - new Date(user.createdAt).getTime()) / (24 * 60 * 60 * 1000))
    );
    const maxPerWindow = accountAgeDays < 3 ? 4 : 8;
    const rateCheck = checkRateLimit(`reports:${user.id}`, maxPerWindow, 60 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        {
          error:
            "تعداد گزارش‌های ثبت‌شده شما به سقف مجاز ساعتی رسیده است. لطفاً کمی بعد دوباره تلاش کنید.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": Math.ceil(rateCheck.resetMs / 1000).toString(),
          },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      targetType?: string;
      targetId?: string | number;
      reason?: string;
      description?: string;
      attachmentFiles?: unknown;
      source?: string;
    };

    const { targetType, targetId, reason, description } = body;
    const reportSource =
      body.source === "preview_card"
        ? "preview_card"
        : body.source === "chat"
        ? "chat"
        : "detail_page";

    // Extra anti-brigading throttle for quick preview-card reports while scrolling
    if (reportSource === "preview_card") {
      const previewRate = checkRateLimit(
        `reports-preview:${user.id}`,
        accountAgeDays < 3 ? 3 : 6,
        60 * 60 * 1000
      );
      if (!previewRate.success) {
        return NextResponse.json(
          {
            error:
              "سقف گزارش‌های سریع از پیش‌نمایش کارت تکمیل شده است. برای گزارش موارد بیشتر وارد صفحه آگهی شوید.",
          },
          { status: 429 }
        );
      }
    }

    if (!targetType || !VALID_TARGET_TYPES.includes(targetType)) {
      return NextResponse.json(
        {
          error:
            "نوع موجودیت مورد گزارش نامعتبر است (مقادیر مجاز: property, user, agency, chat_message).",
        },
        { status: 400 }
      );
    }

    if (!targetId || (typeof targetId !== "string" && typeof targetId !== "number")) {
      return NextResponse.json({ error: "شناسه مورد گزارش الزامی است." }, { status: 400 });
    }

    const cleanTargetId = String(targetId).trim();

    if (!reason || !VALID_REASONS.includes(reason)) {
      return NextResponse.json({ error: "دلیل گزارش تخلف نامعتبر است." }, { status: 400 });
    }

    const cleanDescription = description ? String(description).trim().slice(0, 1200) : null;
    if ((reason === "fraud" || reason === "other") && (!cleanDescription || cleanDescription.length < 5)) {
      return NextResponse.json(
        { error: "لطفاً برای این دلیل گزارش، حداقل یک توضیح کوتاه (۵ کاراکتر یا بیشتر) بنویسید." },
        { status: 400 }
      );
    }

    const cleanAttachments = sanitizeAttachmentList(body.attachmentFiles);

    let conversationId: string | null = null;
    let snapshotJson: string | null = null;
    let autoPriority: "critical" | "high" | "normal" = "normal";

    if (reason === "fraud" || reason === "inappropriate" || reason === "phishing") {
      autoPriority = "critical";
    } else if (
      reason === "harassment" ||
      reason === "incorrect_price" ||
      reason === "misleading_cover" ||
      reason === "clickbait_title"
    ) {
      autoPriority = "high";
    }

    // Verify target exists, prevent self-reporting, and capture immutable snapshots
    if (targetType === "property") {
      const numId = Number(cleanTargetId);
      if (isNaN(numId) || !Number.isInteger(numId)) {
        return NextResponse.json({ error: "شناسه فایل ملکی نامعتبر است." }, { status: 400 });
      }
      const prop = await prisma.property.findUnique({
        where: { id: numId },
        select: {
          id: true,
          title: true,
          district: true,
          userId: true,
          totalPrice: true,
          rent: true,
          type: true,
        },
      });
      if (!prop) {
        return NextResponse.json({ error: "فایل ملکی مورد نظر در سامانه یافت نشد." }, { status: 404 });
      }
      if (prop.userId && prop.userId === user.id) {
        return NextResponse.json(
          { error: "امکان ثبت گزارش تخلف روی آگهی متعلق به خودتان وجود ندارد." },
          { status: 400 }
        );
      }
      snapshotJson = JSON.stringify({
        kind: "property",
        source: reportSource,
        id: prop.id,
        title: prop.title,
        district: prop.district,
        type: prop.type,
        priceLabel: prop.totalPrice || prop.rent || "توافقی",
      });
    } else if (targetType === "user") {
      if (cleanTargetId === user.id) {
        return NextResponse.json(
          { error: "امکان ثبت گزارش تخلف روی حساب کاربری خودتان وجود ندارد." },
          { status: 400 }
        );
      }
      const targetUser = await prisma.user.findUnique({
        where: { id: cleanTargetId },
        select: { id: true, fullName: true, role: true, contact: true },
      });
      if (!targetUser) {
        return NextResponse.json({ error: "کاربر مورد نظر در سامانه یافت نشد." }, { status: 404 });
      }
      snapshotJson = JSON.stringify({
        kind: "user",
        id: targetUser.id,
        fullName: targetUser.fullName,
        role: targetUser.role,
        contact: targetUser.contact,
      });
    } else if (targetType === "agency") {
      const agency = await prisma.agency.findUnique({
        where: { id: cleanTargetId },
        select: { id: true, name: true, managerName: true, phone: true },
      });
      if (!agency) {
        return NextResponse.json(
          { error: "دپارتمان املاک مورد نظر در سامانه یافت نشد." },
          { status: 404 }
        );
      }
      snapshotJson = JSON.stringify({
        kind: "agency",
        id: agency.id,
        name: agency.name,
        managerName: agency.managerName,
        phone: agency.phone,
      });
    } else if (targetType === "chat_message") {
      const msg = await prisma.chatMessage.findUnique({
        where: { id: cleanTargetId },
        include: {
          conversation: {
            select: {
              id: true,
              propertyId: true,
              buyerId: true,
              ownerId: true,
              property: { select: { title: true, district: true } },
            },
          },
          sender: {
            select: { id: true, fullName: true, contact: true, phone: true, role: true },
          },
        },
      });
      if (!msg) {
        return NextResponse.json({ error: "پیام مورد نظر یافت نشد." }, { status: 404 });
      }
      // Strictly verify reporter is a participant in this conversation
      const isParticipant =
        msg.conversation.buyerId === user.id || msg.conversation.ownerId === user.id;
      if (!isParticipant) {
        return NextResponse.json(
          { error: "شما مجاز به گزارش پیام‌های این گفتگو نیستید." },
          { status: 403 }
        );
      }
      if (msg.senderId === user.id) {
        return NextResponse.json(
          { error: "امکان ثبت گزارش روی پیام ارسالی خودتان وجود ندارد." },
          { status: 400 }
        );
      }
      conversationId = msg.conversationId;
      snapshotJson = JSON.stringify({
        kind: "chat_message",
        messageId: msg.id,
        conversationId: msg.conversationId,
        propertyId: msg.conversation.propertyId,
        propertyTitle: msg.conversation.property?.title || null,
        propertyDistrict: msg.conversation.property?.district || null,
        senderId: msg.senderId,
        senderName: msg.sender?.fullName || "کاربر",
        senderContact: msg.sender?.contact || null,
        senderPhone: msg.sender?.phone || null,
        senderRole: msg.sender?.role || null,
        messageType: msg.messageType,
        body: msg.body,
        attachmentUrl: msg.attachmentUrl || null,
        attachmentName: msg.attachmentName || null,
        locationLabel: msg.locationLabel || null,
        createdAt: msg.createdAt.toISOString(),
        capturedAt: new Date().toISOString(),
      });
    }

    // Anti-spam / duplicate prevention: single active pending report per user per target
    const existingPendingReport = await prisma.report.findFirst({
      where: {
        reporterId: user.id,
        targetType,
        targetId: cleanTargetId,
        status: { in: ["pending", "reviewing"] },
      },
    });

    if (existingPendingReport) {
      return NextResponse.json(
        { error: "گزارش پیشین شما برای این مورد در حال حاضر در دست بررسی تیم نظارت است." },
        { status: 409 }
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType,
        targetId: cleanTargetId,
        conversationId,
        snapshotJson,
        attachmentFiles: cleanAttachments.length > 0 ? JSON.stringify(cleanAttachments) : null,
        reason,
        description: cleanDescription,
        priority: autoPriority,
        status: "pending",
      },
    });

    if (targetType === "property") {
      const propId = Number(cleanTargetId);
      if (!isNaN(propId)) {
        void evaluatePropertyReports(propId).catch((err) => {
          console.error("evaluatePropertyReports background error:", err);
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "گزارش شما با موفقیت ثبت شد و در صف ممیزی واحد نظارت و حقوقی قرار گرفت.",
        reportId: report.id,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json({ error: "خطایی هنگام ثبت گزارش رخ داد." }, { status: 500 });
  }
}
