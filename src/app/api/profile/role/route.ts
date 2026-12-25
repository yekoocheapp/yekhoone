import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { COOKIE_NAME, getCurrentUser, signToken } from "@/lib/auth";
import {
  AGENT_GUEST_RESTRICTION_MESSAGE,
  isAgentRestrictedAsGuest
} from "@/lib/agentStatus";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    const latestRequest = await prisma.roleUpgradeRequest.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json({
      success: true,
      currentRole: user.role,
      latestUpgradeRequest: latestRequest
    });
  } catch (error: unknown) {
    console.error("GET /api/profile/role error:", error);
    return NextResponse.json({ error: "خطا در دریافت وضعیت رسته کاربری" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری خود شوید." }, { status: 401 });
    }

    if (user.role === "admin") {
      return NextResponse.json(
        { error: "تغییر رسته کاربری حساب‌های مدیریت از طریق وب مجاز نیست؛ از دستور CLI سرور (`npm run admin:manage`) استفاده کنید." },
        { status: 403 }
      );
    }

    if (isAgentRestrictedAsGuest(user)) {
      return NextResponse.json({ error: AGENT_GUEST_RESTRICTION_MESSAGE }, { status: 403 });
    }

    const body = await request.json();
    const { role, nationalCode, licenseCode, agencyName, notes } = body;

    if (!role || !["buyer", "seller", "developer", "agent", "agency"].includes(role)) {
      return NextResponse.json({ error: "نقش نامعتبر است." }, { status: 400 });
    }

    if (role === user.role) {
      return NextResponse.json({
        success: true,
        message: "رسته کاربری شما هم‌اکنون روی این نقش تنظیم شده است.",
        role
      });
    }

    // Controlled Upgrade Gate:
    // Regular users (buyer / seller) CANNOT freely self-promote to professional/corporate roles (developer / agent / agency).
    // They must submit a verification request that awaits admin approval.
    const isProfessionalRole = role === "developer" || role === "agent" || role === "agency";
    const requiresAdminApproval = isProfessionalRole && user.role !== "admin";

    if (requiresAdminApproval) {
      const trimmedNational = typeof nationalCode === "string" ? nationalCode.trim() : "";
      const trimmedLicense = typeof licenseCode === "string" ? licenseCode.trim() : "";
      const trimmedAgency = typeof agencyName === "string" ? agencyName.trim() : "";
      const trimmedNotes = typeof notes === "string" ? notes.trim() : "";

      if (trimmedNational.length < 10) {
        return NextResponse.json(
          { error: "برای درخواست ارتقا به نقش حرفه‌ای، وارد کردن کد ملی ۱۰ رقمی الزامی است." },
          { status: 400 }
        );
      }

      if ((role === "agency" || role === "developer") && trimmedAgency.length < 2) {
        return NextResponse.json(
          {
            error:
              role === "developer"
                ? "برای درخواست رسته سازنده و انبوه‌ساز، وارد کردن نام شرکت یا گروه ساختمانی الزامی است."
                : "برای درخواست رسته آژانس املاک، وارد کردن نام دپارتمان یا دفتر املاک الزامی است."
          },
          { status: 400 }
        );
      }

      // Check if user already has a pending request
      const existingPending = await prisma.roleUpgradeRequest.findFirst({
        where: { userId: user.id, status: "pending" },
        orderBy: { createdAt: "desc" }
      });

      let upgradeRequest;
      if (existingPending) {
        upgradeRequest = await prisma.roleUpgradeRequest.update({
          where: { id: existingPending.id },
          data: {
            requestedRole: role,
            nationalCode: trimmedNational,
            licenseCode: trimmedLicense || null,
            agencyName: trimmedAgency || null,
            notes: trimmedNotes || null
          }
        });
      } else {
        upgradeRequest = await prisma.roleUpgradeRequest.create({
          data: {
            userId: user.id,
            currentRole: user.role,
            requestedRole: role,
            nationalCode: trimmedNational,
            licenseCode: trimmedLicense || null,
            agencyName: trimmedAgency || null,
            notes: trimmedNotes || null,
            status: "pending"
          }
        });
      }

      return NextResponse.json({
        success: true,
        pendingApproval: true,
        upgradeRequest,
        role: user.role,
        message: `درخواست ارتقای رسته به «${
          role === "agent"
            ? "مشاور املاک"
            : role === "developer"
            ? "سازنده و انبوه‌ساز شرکتی"
            : "آژانس و دپارتمان املاک"
        }» با موفقیت ثبت شد و پس از بررسی و تأیید مدیریت فعال خواهد شد.`
      });
    }

    // Direct switch allowed for buyer <-> seller (or stepping down from professional roles)
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { role },
      include: {
        buyerProfile: true,
        sellerProfile: true,
        agentProfile: true,
        agency: true
      }
    });

    if (role === "seller" && !updatedUser.sellerProfile) {
      await prisma.sellerProfile.create({
        data: {
          userId: user.id,
          nationalIdVerified: false
        }
      });
    } else if (role === "buyer" && !updatedUser.buyerProfile) {
      await prisma.buyerProfile.create({
        data: {
          userId: user.id,
          demandType: "buy",
          budgetLabel: "توافقی"
        }
      });
    }

    const freshToken = signToken({
      userId: updatedUser.id,
      contact: updatedUser.contact,
      role,
      fullName: updatedUser.fullName
    });

    const response = NextResponse.json({
      success: true,
      pendingApproval: false,
      message: `نقش شما با موفقیت به «${
        role === "seller" ? "مالک و سازنده" : "متقاضی مسکن"
      }» تغییر یافت.`,
      role
    });

    response.cookies.set(COOKIE_NAME, freshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
      path: "/"
    });

    return response;
  } catch (error: unknown) {
    console.error("PUT /api/profile/role error:", error);
    return NextResponse.json({ error: "خطا در تغییر نقش کاربری" }, { status: 500 });
  }
}
