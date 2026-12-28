import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { requireModule } from "@/lib/modules/moduleGuard";
import { checkRateLimit } from "@/lib/rate-limit";

const VALID_REASONS = ["sold_or_rented", "unavailable", "wrong_number"];
const REMINDER_COOLDOWN_MS = 48 * 60 * 60 * 1000; // 48 hours

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "برای اعلام وضعیت موجودیت آگهی لطفاً ابتدا وارد حساب شوید." },
        { status: 401 }
      );
    }

    const modBlock = await requireModule("reportsAndModeration", {
      userRole: user.role,
      write: true,
    });
    if (modBlock) return modBlock;

    const rate = checkRateLimit(`avail-report:${user.id}`, 10, 60 * 60 * 1000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "تعداد گزارش‌های موجودیت شما به سقف مجاز رسیده است." },
        { status: 429 }
      );
    }

    const { id } = await params;
    const propertyId = Number(id);
    if (!Number.isInteger(propertyId) || propertyId <= 0) {
      return NextResponse.json({ error: "شناسه آگهی نامعتبر است." }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: propertyId },
      select: { id: true, title: true, userId: true, moderationStatus: true },
    });
    if (!property) {
      return NextResponse.json({ error: "آگهی مورد نظر یافت نشد." }, { status: 404 });
    }
    if (property.userId && property.userId === user.id) {
      return NextResponse.json(
        { error: "برای تغییر وضعیت آگهی خودتان از بخش «فایل‌های من» استفاده کنید." },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      reason?: string;
      note?: string;
    };
    const reason = body.reason && VALID_REASONS.includes(body.reason)
      ? body.reason
      : "sold_or_rented";
    const note = body.note ? String(body.note).trim().slice(0, 400) : null;

    const existing = await prisma.propertyAvailabilityReport.findFirst({
      where: { propertyId, reporterId: user.id, status: "open" },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "اعلام قبلی شما برای این آگهی ثبت شده و به آگهی‌دهنده یادآوری شده است." },
        { status: 409 }
      );
    }

    // Check recent reminder cooldown so owner is never spammed
    const recentNotified = await prisma.propertyAvailabilityReport.findFirst({
      where: {
        propertyId,
        ownerNotifiedAt: { gte: new Date(Date.now() - REMINDER_COOLDOWN_MS) },
      },
      select: { id: true },
    });

    const openCountBefore = await prisma.propertyAvailabilityReport.count({
      where: { propertyId, status: "open" },
    });

    const shouldNotifyOwner = Boolean(property.userId && !recentNotified);
    const created = await prisma.propertyAvailabilityReport.create({
      data: {
        propertyId,
        reporterId: user.id,
        reason,
        note,
        status: "open",
        ownerNotifiedAt: shouldNotifyOwner ? new Date() : null,
      },
    });

    if (shouldNotifyOwner && property.userId) {
      const reasonFa =
        reason === "sold_or_rented"
          ? "واگذار یا فروخته شده"
          : reason === "wrong_number"
          ? "شماره تماس اشتباه / عدم پاسخ"
          : "عدم موجودی";
      await prisma.notification
        .create({
          data: {
            userId: property.userId,
            type: "system",
            title: "بررسی وضعیت موجودیت آگهی شما",
            message: `یکی از کاربران سامانه اعلام کرده است که آگهی «${property.title}» ممکن است ${reasonFa} باشد. اگر این ملک هنوز موجود است یا واگذار شده، لطفاً وضعیت آن را در بخش «فایل‌های من» به‌روزرسانی کنید تا کاربران با اطلاعات دقیق تماس بگیرند.`,
          },
        })
        .catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        id: created.id,
        openReportsCount: openCountBefore + 1,
        ownerNotified: shouldNotifyOwner,
        message: "گزارش موجودیت با سپاس ثبت شد و یادآوری بررسی وضعیت برای آگهی‌دهنده ارسال می‌گردد.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/properties/[id]/availability-report error:", error);
    return NextResponse.json({ error: "خطا در ثبت گزارش موجودیت آگهی." }, { status: 500 });
  }
}
