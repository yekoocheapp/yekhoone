import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import { hasAdminPermission, resolveAdminRole } from "@/lib/cms/permissions";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("users:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        fullName: true,
        contact: true,
        phone: true,
        email: true,
        role: true,
        adminRole: true,
        province: true,
        city: true,
        isVerified: true,
        totpEnabled: true,
        hasPassword: true,
        lastSeenAt: true,
        createdAt: true,
        updatedAt: true,
        agency: { select: { id: true, name: true, isVerified: true } },
        properties: {
          select: {
            id: true,
            title: true,
            district: true,
            type: true,
            moderationStatus: true,
            viewsCount: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 25,
        },
        adminNotes: {
          orderBy: { createdAt: "desc" },
          take: 30,
        },
        _count: {
          select: {
            properties: true,
            reports: true,
            buyerConversations: true,
            ownerConversations: true,
            sentChatMessages: true,
            favorites: true,
            savedSearches: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }

    const [
      reportsAgainst,
      evidenceCount,
      blacklistRecord,
      activeRefreshTokens,
    ] = await Promise.all([
      prisma.report.findMany({
        where: { targetType: "user", targetId: user.id },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.evidenceRecord.count({ where: { userId: user.id } }),
      prisma.blacklistedIdentifier.findFirst({
        where: {
          isActive: true,
          OR: [
            { userId: user.id },
            { contact: user.contact.toLowerCase() },
            ...(user.phone ? [{ phone: user.phone }] : []),
          ],
        },
      }),
      prisma.refreshToken.findMany({
        where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true, platform: true, deviceName: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      success: true,
      user: {
        ...user,
        effectiveAdminRole: resolveAdminRole(user.role, user.adminRole),
        evidenceCount,
        blacklistRecord,
        reportsAgainst,
        activeSessions: activeRefreshTokens,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت پرونده کاربر" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission("users:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      note?: string;
      title?: string;
      message?: string;
    };
    const action = (body.action || "").trim();

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }

    if (action === "add_note") {
      const noteText = typeof body.note === "string" ? body.note.trim().slice(0, 1000) : "";
      if (!noteText) {
        return NextResponse.json({ error: "متن یادداشت داخلی نمی‌تواند خالی باشد." }, { status: 400 });
      }
      const created = await prisma.adminUserNote.create({
        data: {
          userId: target.id,
          authorId: auth.user.id,
          authorName: auth.user.fullName,
          note: noteText,
        },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "USER_INTERNAL_NOTE",
        targetType: "User",
        targetId: target.id,
        details: { noteId: created.id },
      });
      return NextResponse.json({
        success: true,
        message: "یادداشت داخلی ثبت شد.",
        note: created,
      });
    }

    if (action === "send_system_message") {
      const title =
        typeof body.title === "string" && body.title.trim()
          ? body.title.trim().slice(0, 120)
          : "پیام رسمی پشتیبانی یه‌خونه";
      const message =
        typeof body.message === "string" ? body.message.trim().slice(0, 1500) : "";
      if (!message) {
        return NextResponse.json({ error: "متن پیام رسمی نمی‌تواند خالی باشد." }, { status: 400 });
      }
      const notif = await prisma.notification.create({
        data: {
          userId: target.id,
          type: "system",
          title,
          message,
        },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "USER_SYSTEM_MESSAGE",
        targetType: "User",
        targetId: target.id,
        details: { notificationId: notif.id, title },
      });
      return NextResponse.json({
        success: true,
        message: "پیام رسمی از طریق «پشتیبانی یه‌خونه» برای کاربر ارسال شد.",
        notification: notif,
      });
    }

    if (action === "revoke_sessions") {
      if (target.role === "admin") {
        return NextResponse.json(
          { error: "مدیریت نشست‌های حساب‌های مدیر ارشد فقط از طریق CLI مجاز است." },
          { status: 403 }
        );
      }
      const res = await prisma.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "USER_REVOKE_SESSIONS",
        targetType: "User",
        targetId: target.id,
        details: { revokedCount: res.count },
      });
      return NextResponse.json({
        success: true,
        message: `${res.count} نشست فعال کاربر باطل شد.`,
      });
    }

    if (action === "reset_2fa") {
      if (!hasAdminPermission(auth.user.adminRole, "users:manage_admin_roles")) {
        return NextResponse.json(
          { error: "فقط مدیر ارشد کل مجاز به بازنشانی احراز دومرحله‌ای است." },
          { status: 403 }
        );
      }
      if (target.role === "admin") {
        return NextResponse.json(
          { error: "بازنشانی 2FA حساب‌های مدیریت فقط از طریق CLI (`npm run admin:manage`) مجاز است." },
          { status: 403 }
        );
      }
      await prisma.user.update({
        where: { id: target.id },
        data: {
          totpEnabled: false,
          totpSecretEnc: null,
          totpBackupCodesJson: null,
          totpEnabledAt: null,
        },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "USER_RESET_2FA",
        targetType: "User",
        targetId: target.id,
      });
      return NextResponse.json({
        success: true,
        message: "احراز دومرحله‌ای کاربر بازنشانی شد.",
      });
    }

    if (action === "unban") {
      const updated = await prisma.blacklistedIdentifier.updateMany({
        where: {
          isActive: true,
          OR: [
            { userId: target.id },
            { contact: target.contact.toLowerCase() },
            ...(target.phone ? [{ phone: target.phone }] : []),
          ],
        },
        data: { isActive: false },
      });
      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "USER_UNBAN",
        targetType: "User",
        targetId: target.id,
        details: { unbannedRecords: updated.count },
      });
      return NextResponse.json({
        success: true,
        message: "رفع مسدودسازی کاربر انجام شد.",
      });
    }

    return NextResponse.json({ error: "عملیات درخواستی نامعتبر است." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "خطا در انجام عملیات روی کاربر" }, { status: 500 });
  }
}
