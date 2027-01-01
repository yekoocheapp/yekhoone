import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";

    const where: Record<string, unknown> = {};
    if (status && ["open", "owner_confirmed_active", "owner_marked_done", "stale"].includes(status)) {
      where.status = status;
    }

    const rows = await prisma.propertyAvailabilityReport.findMany({
      where,
      include: {
        reporter: {
          select: { id: true, fullName: true, contact: true, role: true },
        },
        property: {
          select: {
            id: true,
            title: true,
            district: true,
            type: true,
            moderationStatus: true,
            userId: true,
            user: { select: { id: true, fullName: true, contact: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    // Group count of open reports per property
    const openCountMap = new Map<number, number>();
    for (const r of rows) {
      if (r.status === "open") {
        openCountMap.set(r.propertyId, (openCountMap.get(r.propertyId) || 0) + 1);
      }
    }

    const enriched = rows.map((r) => ({
      ...r,
      openCountOnProperty: openCountMap.get(r.propertyId) || 0,
    }));

    return NextResponse.json({
      success: true,
      count: enriched.length,
      openCount: enriched.filter((r) => r.status === "open").length,
      items: enriched,
    });
  } catch (error) {
    console.error("GET /api/admin/availability-reports error:", error);
    return NextResponse.json(
      { error: "خطا در واکشی گزارش‌های موجودیت آگهی" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission("moderation:reports");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      action?: "confirm_active" | "mark_done_suspend" | "mark_stale";
    };

    if (!body.id || !body.action) {
      return NextResponse.json({ error: "شناسه و اقدام الزامی است." }, { status: 400 });
    }

    const item = await prisma.propertyAvailabilityReport.findUnique({
      where: { id: body.id },
      include: { property: { select: { id: true, title: true, userId: true } } },
    });
    if (!item) {
      return NextResponse.json({ error: "گزارش یافت نشد." }, { status: 404 });
    }

    const newStatus =
      body.action === "confirm_active"
        ? "owner_confirmed_active"
        : body.action === "mark_done_suspend"
        ? "owner_marked_done"
        : "stale";

    await prisma.propertyAvailabilityReport.updateMany({
      where: { propertyId: item.propertyId, status: "open" },
      data: { status: newStatus, handledBy: auth.user.fullName, handledAt: new Date() },
    });

    if (body.action === "mark_done_suspend") {
      await prisma.property.update({
        where: { id: item.propertyId },
        data: {
          moderationStatus: "suspended",
          moderationComment: "موقتا بایگانی شد به دلیل گزارش واگذاری/عدم موجودی",
        },
      });
      if (item.property.userId) {
        await prisma.notification
          .create({
            data: {
              userId: item.property.userId,
              type: "system",
              title: "تعلیق موقت آگهی واگذارشده",
              message: `آگهی «${item.property.title}» بر اساس گزارش‌های عدم موجودی به حالت تعلیق درآمد. اگر ملک همچنان موجود است، از بخش «پشتیبانی و رسیدگی به شکایات» درخواست بازگردانی ثبت کنید.`,
            },
          })
          .catch(() => {});
      }
    }

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "AVAILABILITY_REPORT_HANDLE",
      targetType: "Property",
      targetId: String(item.propertyId),
      details: { action: body.action, reportId: item.id },
    });

    return NextResponse.json({
      success: true,
      message: "وضعیت موجودیت آگهی با موفقیت به‌روزرسانی شد.",
    });
  } catch (error) {
    console.error("PATCH /api/admin/availability-reports error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی وضعیت" }, { status: 500 });
  }
}
