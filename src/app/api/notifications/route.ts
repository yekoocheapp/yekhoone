import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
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
    } else {
      const rows = await prisma.$queryRaw<
        Array<{
          id: string;
          type: string;
          title: string;
          message: string;
          propertyId: number | null;
          isRead: number | boolean;
          createdAt: string;
        }>
      >`
        SELECT id, type, title, message, propertyId, isRead, createdAt
        FROM Notification
        WHERE userId = ${user.id}
        ORDER BY createdAt DESC
        LIMIT 40
      `;
      notifications = rows.map((r) => ({ ...r, isRead: Boolean(r.isRead) }));
      unreadCount = notifications.filter((n) => !n.isRead).length;
    }

    return NextResponse.json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اعلان‌ها" },
      { status: 500 }
    );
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

    if (prisma.notification) {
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
    } else {
      if (body?.markAll) {
        await prisma.$executeRaw`
          UPDATE Notification SET isRead = 1 WHERE userId = ${user.id} AND isRead = 0
        `;
      } else if (typeof body?.id === "string" && body.id.trim()) {
        await prisma.$executeRaw`
          UPDATE Notification SET isRead = 1 WHERE id = ${body.id.trim()} AND userId = ${user.id}
        `;
      } else {
        return NextResponse.json(
          { error: "شناسه اعلان مشخص نشده است." },
          { status: 400 }
        );
      }
      const countRows = await prisma.$queryRaw<Array<{ cnt: number }>>`
        SELECT COUNT(*) as cnt FROM Notification WHERE userId = ${user.id} AND isRead = 0
      `;
      unreadCount = Number(countRows[0]?.cnt ?? 0);
    }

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
