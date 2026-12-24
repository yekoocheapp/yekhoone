import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminPermission, recordAuditLog } from "@/lib/admin";
import {
  hasAdminPermission,
  isValidAdminRole,
  resolveAdminRole,
} from "@/lib/cms/permissions";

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

    const users = await prisma.user.findMany({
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
        isVerified: true,
        agencyId: true,
        agency: {
          select: {
            id: true,
            name: true,
            isVerified: true,
          },
        },
        _count: {
          select: {
            properties: true,
          },
        },
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const normalizedUsers = users.map((u) => ({
      ...u,
      effectiveAdminRole: resolveAdminRole(u.role, u.adminRole),
    }));

    return NextResponse.json({
      success: true,
      count: normalizedUsers.length,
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

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }

    const currentEffectiveAdminRole = resolveAdminRole(targetUser.role, targetUser.adminRole);
    const updateData: Record<string, unknown> = {};
    const auditChanges: Record<string, unknown> = {
      targetUserId: userId,
      targetUserContact: targetUser.contact,
      before: {
        role: targetUser.role,
        adminRole: currentEffectiveAdminRole,
        isVerified: targetUser.isVerified,
        agencyId: targetUser.agencyId,
      },
    };

    const nextRole = role !== undefined ? String(role) : targetUser.role;

    // Helper: count remaining super_admins (admin users whose adminRole is null or "super_admin")
    const countSuperAdmins = async () =>
      prisma.user.count({
        where: {
          role: "admin",
          OR: [{ adminRole: null }, { adminRole: "super_admin" }],
        },
      });

    // 1. Role Change Guardrails
    if (role !== undefined) {
      const validRoles = ["buyer", "seller", "developer", "agent", "agency", "admin"];
      if (!validRoles.includes(nextRole)) {
        return NextResponse.json({ error: "نقش کاربری درخواستی نامعتبر است." }, { status: 400 });
      }

      // Elevating to or demoting from admin requires super_admin permission
      if (
        (targetUser.role === "admin" || nextRole === "admin") &&
        !hasAdminPermission(auth.user.adminRole, "users:manage_admin_roles")
      ) {
        return NextResponse.json(
          { error: "تنها مدیر ارشد کل مجاز به انتصاب یا تغییر نقش‌های مدیریتی است." },
          { status: 403 }
        );
      }

      // Guardrail: Cannot demote the last super_admin in the platform
      if (currentEffectiveAdminRole === "super_admin" && nextRole !== "admin") {
        const totalSuperAdmins = await countSuperAdmins();
        if (totalSuperAdmins <= 1) {
          return NextResponse.json(
            { error: "امکان خلع تنها مدیر ارشد کل سامانه وجود ندارد. ابتدا مدیر ارشد دیگری منصوب نمایید." },
            { status: 400 }
          );
        }
      }

      updateData.role = nextRole;
      if (nextRole !== "admin") {
        updateData.adminRole = null;
      } else if (adminRole === undefined && targetUser.role !== "admin") {
        // New admin promotion defaults safely to moderator unless explicitly assigned
        updateData.adminRole = "moderator";
      }
    }

    // 2. Granular AdminRole Change Guardrails
    if (adminRole !== undefined) {
      if (!hasAdminPermission(auth.user.adminRole, "users:manage_admin_roles")) {
        return NextResponse.json(
          { error: "تنها مدیر ارشد کل مجاز به تغییر سطح دسترسی اعضای تیم مدیریت است." },
          { status: 403 }
        );
      }

      if (adminRole === null || adminRole === "") {
        if (nextRole === "admin") {
          return NextResponse.json(
            { error: "برای کاربر با رسته مدیر باید یکی از نقش‌های مدیریتی مشخص شود." },
            { status: 400 }
          );
        }
        updateData.adminRole = null;
      } else {
        if (!isValidAdminRole(adminRole)) {
          return NextResponse.json(
            { error: "نقش مدیریتی نامعتبر است. مقادیر مجاز: super_admin, editor, moderator, seo_manager, finance_manager" },
            { status: 400 }
          );
        }

        if (nextRole !== "admin") {
          return NextResponse.json(
            { error: "تخصیص نقش مدیریتی تنها برای کاربران با رسته admin امکان‌پذیر است." },
            { status: 400 }
          );
        }

        // Guardrail: Cannot demote the last super_admin to a lower adminRole
        if (currentEffectiveAdminRole === "super_admin" && adminRole !== "super_admin") {
          const totalSuperAdmins = await countSuperAdmins();
          if (totalSuperAdmins <= 1) {
            return NextResponse.json(
              { error: "امکان کاهش سطح دسترسی تنها مدیر ارشد کل سامانه وجود ندارد." },
              { status: 400 }
            );
          }
        }

        updateData.adminRole = adminRole;
      }
    }

    // 3. Verification Toggle
    if (typeof isVerified === "boolean") {
      updateData.isVerified = isVerified;
    }

    // 4. Agency Assignment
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

    const updatedEffectiveAdminRole = resolveAdminRole(updatedUser.role, updatedUser.adminRole);
    auditChanges.after = {
      role: updatedUser.role,
      adminRole: updatedEffectiveAdminRole,
      isVerified: updatedUser.isVerified,
      agencyId: updatedUser.agencyId,
    };

    const auditAction =
      adminRole !== undefined
        ? "ADMIN_SUBROLE_UPDATE"
        : role !== undefined
        ? "USER_ROLE_UPDATE"
        : "USER_VERIFY_TOGGLE";

    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: `admin:${auth.user.adminRole}`,
      action: auditAction,
      targetType: "User",
      targetId: userId,
      details: auditChanges,
    });

    return NextResponse.json({
      success: true,
      message: "مشخصات و سطح دسترسی کاربر با موفقیت به‌روزرسانی شد.",
      user: {
        ...updatedUser,
        effectiveAdminRole: updatedEffectiveAdminRole,
      },
    });
  } catch (error: unknown) {
    console.error("PUT /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی مشخصات کاربر" }, { status: 500 });
  }
}
