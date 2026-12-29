import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { recordApiTelemetry } from "@/lib/telemetry/telemetryStore";

export async function GET() {
  const reqStart = performance.now();
  let statusCode = 200;
  try {
    const user = await getCurrentUser();
    if (!user) {
      statusCode = 401;
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    let notifications: Array<{
      id: string;
      type: string;
      title: string;
      message: string;
      propertyId: number | null;
      isRead: boolean;
      createdAt: Date | string;
    }> = [];
    let unreadCount = 0;

    if (prisma.notification) {
      const [list, count] = await Promise.all([
        prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 40,
          select: {
            id: true,
            type: true,
            title: true,
            message: true,
            propertyId: true,
            isRead: true,
            createdAt: true
          }
        }),
        prisma.notification.count({
          where: { userId: user.id, isRead: false }
        })
      ]);
      notifications = list;
      unreadCount = count;
    }

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (error) {
    statusCode = 500;
    console.error("GET /api/notifications error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اعلان‌ها" },
      { status: 500 }
    );
  } finally {
    recordApiTelemetry({
      domain: "chat_notifications",
      route: "/api/notifications",
      durationMs: performance.now() - reqStart,
      statusCode,
    });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));

    let unreadCount = 0;

    if (body?.markAll) {
      await prisma.notification.updateMany({
        where: { userId: user.id, isRead: false },
        data: { isRead: true }
      });
    } else if (typeof body?.id === "string" && body.id.trim()) {
      await prisma.notification.updateMany({
        where: { id: body.id.trim(), userId: user.id },
        data: { isRead: true }
      });
    } else {
      return NextResponse.json(
        { error: "شناسه اعلان مشخص نشده است." },
        { status: 400 }
      );
    }

    unreadCount = await prisma.notification.count({
      where: { userId: user.id, isRead: false }
    });

    return NextResponse.json({
      success: true,
      unreadCount
    });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json(
      { error: "خطا در به‌روزرسانی وضعیت اعلان" },
      { status: 500 }
    );
  }
}

const OFFICIAL_NOTIFICATION_TYPES = [
  "system_message",
  "system_support",
  "offender_network_alert",
  "report_resolved",
  "ticket_reply",
  "admin_notice",
  "moderation_notice"
];

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "لطفاً ابتدا وارد حساب کاربری خود شوید." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const body = await request.json().catch(() => ({}));

    const deleteAll = body?.all === true || searchParams.get("all") === "true";
    const scope = typeof body?.scope === "string" ? body.scope : searchParams.get("scope");
    const singleId =
      typeof body?.id === "string" && body.id.trim()
        ? body.id.trim()
        : (searchParams.get("id") || "").trim();
    const rawIds: unknown[] = Array.isArray(body?.ids) ? body.ids : [];
    const ids: string[] = Array.from(
      new Set(
        rawIds
          .filter((x): x is string => typeof x === "string")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    ).slice(0, 200);

    let deletedCount = 0;

    if (deleteAll) {
      const whereClause =
        scope === "official"
          ? {
              userId: user.id,
              OR: [
                { type: { in: OFFICIAL_NOTIFICATION_TYPES } },
                { type: { startsWith: "system_" } },
                { type: { startsWith: "offender_" } }
              ]
            }
          : { userId: user.id };
      const res = await prisma.notification.deleteMany({ where: whereClause });
      deletedCount = res.count;
    } else if (ids.length > 0) {
      const res = await prisma.notification.deleteMany({
        where: {
          userId: user.id,
          id: { in: ids }
        }
      });
      deletedCount = res.count;
    } else if (singleId) {
      const res = await prisma.notification.deleteMany({
        where: {
          userId: user.id,
          id: singleId
        }
      });
      deletedCount = res.count;
    } else {
      return NextResponse.json(
        { error: "هیچ اعلانی برای حذف انتخاب نشده است." },
        { status: 400 }
      );
    }

    const unreadCount = await prisma.notification.count({
      where: { userId: user.id, isRead: false }
    });

    return NextResponse.json({
      success: true,
      deletedCount,
      unreadCount
    });
  } catch (error) {
    console.error("DELETE /api/notifications error:", error);
    return NextResponse.json(
      { error: "خطا در حذف اعلان‌ها" },
      { status: 500 }
    );
  }
}
