import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import { resolveAdminRole } from "@/lib/cms/permissions";
import { banAndBlacklistUser, deletePropertyAndMedia } from "@/lib/evidenceBlacklist";

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission("users:read");
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";
    const role = searchParams.get("role")?.trim() || "";
    const verified = searchParams.get("verified");
    const banned = searchParams.get("banned");
    const sort = searchParams.get("sort") || "newest";

    const whereClause: Record<string, unknown> = {};

    if (q) {
      whereClause.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { contact: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ];
    }

    if (role && ["buyer", "seller", "developer", "agent", "agency", "admin"].includes(role)) {
      whereClause.role = role;
    }

    if (verified === "true") {
      whereClause.isVerified = true;
    } else if (verified === "false") {
      whereClause.isVerified = false;
    }

    const orderBy =
      sort === "last_seen"
        ? [{ lastSeenAt: "desc" as const }, { createdAt: "desc" as const }]
        : sort === "properties"
        ? [{ properties: { _count: "desc" as const } }, { createdAt: "desc" as const }]
        : [{ createdAt: "desc" as const }];

    const [users, activeBlacklists, evidenceCounts, activeTokens] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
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
          agencyId: true,
          agency: {
            select: { id: true, name: true, isVerified: true },
          },
          _count: {
            select: {
              properties: true,
              reports: true,
              sentChatMessages: true,
              adminNotes: true,
            },
          },
          createdAt: true,
          updatedAt: true,
        },
        orderBy,
      }),
      prisma.blacklistedIdentifier.findMany({
        where: { isActive: true },
        select: { id: true, userId: true, phone: true, contact: true, reason: true },
      }),
      prisma.evidenceRecord.groupBy({
        by: ["userId"],
        where: { userId: { not: null } },
        _count: { _all: true },
      }),
      prisma.refreshToken.findMany({
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        select: { userId: true, platform: true },
      }),
    ]);

    const bannedUserIds = new Set<string>();
    const bannedPhones = new Set<string>();
    const bannedContacts = new Set<string>();
    for (const b of activeBlacklists) {
      if (b.userId) bannedUserIds.add(b.userId);
      if (b.phone) bannedPhones.add(b.phone);
      if (b.contact) bannedContacts.add(b.contact.toLowerCase());
    }

    const evidenceMap = new Map<string, number>();
    for (const e of evidenceCounts) {
      if (e.userId) evidenceMap.set(e.userId, e._count._all);
    }

    const platformMap = new Map<string, Set<string>>();
    for (const tok of activeTokens) {
      if (!platformMap.has(tok.userId)) platformMap.set(tok.userId, new Set());
      if (tok.platform) platformMap.get(tok.userId)!.add(tok.platform.toLowerCase());
    }

    let normalizedUsers = users.map((u) => {
      const isBlacklisted =
        bannedUserIds.has(u.id) ||
        (u.phone ? bannedPhones.has(u.phone) : false) ||
        bannedContacts.has(u.contact.toLowerCase());
      return {
        ...u,
        effectiveAdminRole: resolveAdminRole(u.role, u.adminRole),
        isBlacklisted,
        evidenceCount: evidenceMap.get(u.id) || 0,
        platforms: Array.from(platformMap.get(u.id) || []),
      };
    });

    if (banned === "true") {
      normalizedUsers = normalizedUsers.filter((u) => u.isBlacklisted);
    } else if (banned === "false") {
      normalizedUsers = normalizedUsers.filter((u) => !u.isBlacklisted);
    }

    const summary = {
      total: normalizedUsers.length,
      verified: normalizedUsers.filter((u) => u.isVerified).length,
      blacklisted: normalizedUsers.filter((u) => u.isBlacklisted).length,
      admins: normalizedUsers.filter((u) => u.role === "admin").length,
      with2fa: normalizedUsers.filter((u) => u.totpEnabled).length,
    };

    return NextResponse.json({
      success: true,
      count: normalizedUsers.length,
      summary,
      users: normalizedUsers,
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در واکشی لیست کاربران" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission("users:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { userId, isVerified, role, adminRole, agencyId } = body || {};

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "شناسه کاربر الزامی است." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }

    // Strict Policy: Admin accounts are read-only via web UI and managed exclusively via CLI (`npm run admin:manage`)
    if (targetUser.role === "admin" || role === "admin" || adminRole !== undefined) {
      return NextResponse.json(
        {
          error:
            "مدیریت، انتصاب، تغییر نقش یا ویرایش حساب‌های مدیر ارشد از طریق وب مجاز نیست؛ از دستور CLI سرور (`npm run admin:manage`) استفاده کنید.",
        },
        { status: 403 }
      );
    }

    const updateData: Record<string, unknown> = {};
    const auditChanges: Record<string, unknown> = {
      targetUserId: userId,
      targetUserContact: targetUser.contact,
      before: {
        role: targetUser.role,
        isVerified: targetUser.isVerified,
        agencyId: targetUser.agencyId,
      },
    };

    if (role !== undefined) {
      const validRoles = ["buyer", "seller", "developer", "agent", "agency"];
      if (!validRoles.includes(String(role))) {
        return NextResponse.json({ error: "نقش کاربری درخواستی نامعتبر است." }, { status: 400 });
      }
      updateData.role = String(role);
    }

    if (typeof isVerified === "boolean") {
      if (isVerified !== targetUser.isVerified && auth.user.adminRole !== "super_admin") {
        return NextResponse.json(
          { error: "اعطا یا لغو تیک آبی و تأیید رسمی فقط توسط مدیریت ارشد کل مجاز است." },
          { status: 403 }
        );
      }
      updateData.isVerified = isVerified;
    }

    if (agencyId !== undefined) {
      if (agencyId === null || agencyId === "") {
        updateData.agencyId = null;
      } else {
        const agencyExists = await prisma.agency.findUnique({ where: { id: String(agencyId) } });
        if (!agencyExists) {
          return NextResponse.json({ error: "دپارتمان انتخاب‌شده در سامانه یافت نشد." }, { status: 404 });
        }
        updateData.agencyId = String(agencyId);
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "هیچ تغییری برای اعمال ارسال نشده است." }, { status: 400 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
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
        isVerified: true,
        agencyId: true,
        updatedAt: true,
      },
    });

    auditChanges.after = {
      role: updatedUser.role,
      isVerified: updatedUser.isVerified,
      agencyId: updatedUser.agencyId,
    };

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: role !== undefined ? "USER_ROLE_UPDATE" : "USER_VERIFY_TOGGLE",
      targetType: "User",
      targetId: userId,
      details: auditChanges,
    });

    return NextResponse.json({
      success: true,
      message: "مشخصات و سطح دسترسی کاربر با موفقیت به‌روزرسانی شد.",
      user: {
        ...updatedUser,
        effectiveAdminRole: resolveAdminRole(updatedUser.role, updatedUser.adminRole),
      },
    });
  } catch (error: unknown) {
    console.error("PUT /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی مشخصات کاربر" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission("users:manage");
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
      mode?: "ban" | "delete";
      reason?: string;
      deleteProperties?: boolean;
      sendSms?: boolean;
      notifyNetwork?: boolean;
      suspendOtherListings?: boolean;
    };

    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    const mode = body.mode === "delete" ? "delete" : "ban";
    const reason =
      typeof body.reason === "string" && body.reason.trim()
        ? body.reason.trim().slice(0, 300)
        : "مدیریت و بررسی تخلف توسط تیم نظارت یه‌خونه";

    if (!userId) {
      return NextResponse.json({ error: "شناسه کاربر الزامی است." }, { status: 400 });
    }
    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: "امکان حذف یا مسدودسازی حساب کاربری خودتان وجود ندارد." },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }
    if (target.role === "admin") {
      return NextResponse.json(
        {
          error:
            "حذف یا مسدودسازی حساب‌های مدیریت از وب مجاز نیست؛ از دستور CLI سرور (`npm run admin:manage`) استفاده کنید.",
        },
        { status: 403 }
      );
    }

    if (mode === "ban") {
      const banRes = await banAndBlacklistUser({
        userId: target.id,
        reason,
        adminUser: {
          id: auth.user.id,
          fullName: auth.user.fullName,
          role: auth.user.role,
        },
        sendLegalSms: Boolean(body.sendSms),
        notifyNetwork: body.notifyNetwork !== false,
        suspendOtherListings: body.suspendOtherListings !== false,
      });

      await recordAuditLog({
        actorId: auth.user.id,
        actorName: auth.user.fullName,
        actorRole: `admin:${auth.user.adminRole}`,
        action: "USER_BLACKLIST",
        targetType: "User",
        targetId: target.id,
        details: {
          userName: target.fullName,
          contact: target.contact,
          reason,
          smsSent: banRes.smsSent,
          suspendedListings: banRes.suspendedOtherListings,
          alertedContacts: banRes.notifiedAgencyManagers + banRes.notifiedRecentContacts,
        },
      });

      return NextResponse.json({
        success: true,
        mode: "ban",
        message: `کاربر «${target.fullName}» مسدود و به لیست سیاه منتقل شد (سوابق و مدارک محفوظ ماند).`,
        result: banRes,
      });
    }

    // Hard delete non-admin user (preserves EvidenceRecord & FinanceEntry)
    const ownedProps = await prisma.property.findMany({
      where: { userId: target.id },
      select: { id: true },
    });

    if (body.deleteProperties) {
      for (const prop of ownedProps) {
        await deletePropertyAndMedia({
          propertyId: prop.id,
          adminUser: {
            id: auth.user.id,
            fullName: auth.user.fullName,
            role: auth.user.role,
          },
          archiveFirst: true,
          blacklistUser: false,
          reason,
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      if (!body.deleteProperties && ownedProps.length > 0) {
        await tx.property.updateMany({
          where: { userId: target.id },
          data: { userId: null, moderationStatus: "suspended" },
        });
      }
      await tx.agencyInvitation.updateMany({
        where: { acceptedById: target.id },
        data: { acceptedById: null },
      });
      await tx.user.delete({ where: { id: target.id } });
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: "USER_HARD_DELETE",
      targetType: "User",
      targetId: target.id,
      details: {
        userName: target.fullName,
        contact: target.contact,
        role: target.role,
        propertiesDeleted: Boolean(body.deleteProperties),
        propertiesCount: ownedProps.length,
        reason,
      },
    });

    return NextResponse.json({
      success: true,
      mode: "delete",
      message: `حساب کاربری «${target.fullName}» به‌طور کامل حذف شد (سوابق مالی و مدارک جرم محفوظ ماندند).`,
    });
  } catch (error: unknown) {
    console.error("DELETE /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در حذف یا مسدودسازی کاربر" }, { status: 500 });
  }
}
