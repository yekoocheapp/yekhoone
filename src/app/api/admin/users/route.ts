import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin, recordAuditLog } from "@/lib/admin";

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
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
        { fullName: { contains: q } },
        { contact: { contains: q } },
        { phone: { contains: q } },
        { email: { contains: q } }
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
        isVerified: true,
        agencyId: true,
        agency: {
          select: {
            id: true,
            name: true,
            isVerified: true
          }
        },
        _count: {
          select: {
            properties: true
          }
        },
        createdAt: true,
        updatedAt: true
      },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      count: users.length,
      users
    });
  } catch (error: unknown) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در واکشی لیست کاربران" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { userId, isVerified, role, agencyId } = body || {};

    if (!userId || typeof userId !== "string") {
      return NextResponse.json({ error: "شناسه کاربر الزامی است." }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!targetUser) {
      return NextResponse.json({ error: "کاربر مورد نظر یافت نشد." }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    const auditChanges: Record<string, unknown> = {
      targetUserId: userId,
      targetUserContact: targetUser.contact,
      before: {
        role: targetUser.role,
        isVerified: targetUser.isVerified,
        agencyId: targetUser.agencyId
      }
    };

    // 1. Role Change Guardrails
    if (role !== undefined) {
      const validRoles = ["buyer", "seller", "developer", "agent", "agency", "admin"];
      if (!validRoles.includes(role)) {
        return NextResponse.json({ error: "نقش کاربری درخواستی نامعتبر است." }, { status: 400 });
      }

      // Guardrail: Cannot demote the last admin in the platform
      if (targetUser.role === "admin" && role !== "admin") {
        const totalAdmins = await prisma.user.count({ where: { role: "admin" } });
        if (totalAdmins <= 1) {
          return NextResponse.json(
            { error: "امکان خلع تنها مدیر ارشد سامانه وجود ندارد. ابتدا مدیر دیگری منصوب نمایید." },
            { status: 400 }
          );
        }
      }

      updateData.role = role;
    }

    // 2. Verification Toggle
    if (typeof isVerified === "boolean") {
      updateData.isVerified = isVerified;
    }

    // 3. Agency Assignment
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
        isVerified: true,
        agencyId: true,
        updatedAt: true
      }
    });

    auditChanges.after = {
      role: updatedUser.role,
      isVerified: updatedUser.isVerified,
      agencyId: updatedUser.agencyId
    };

    // Record persistent administrative audit log
    await recordAuditLog({
      actorId: auth.user.id,
      actorName: auth.user.fullName,
      actorRole: auth.user.role,
      action: role !== undefined ? "USER_ROLE_UPDATE" : "USER_VERIFY_TOGGLE",
      targetType: "User",
      targetId: userId,
      details: auditChanges
    });

    return NextResponse.json({
      success: true,
      message: "مشخصات و سطح دسترسی کاربر با موفقیت به‌روزرسانی شد.",
      user: updatedUser
    });
  } catch (error: unknown) {
    console.error("PUT /api/admin/users error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی مشخصات کاربر" }, { status: 500 });
  }
}
