import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  COOKIE_NAME,
  getSessionCookieMaxAge,
  hashPassword,
  signToken,
  verifyOtpHash,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { requireModule } from "@/lib/modules/moduleGuard";
import { DEFAULT_CITY, DEFAULT_PROVINCE } from "@/data/iranLocations";
import {
  getAgentAgencyApprovalState,
  isAgentRestrictedAsGuest,
} from "@/lib/agentStatus";
import { extractOtpDigits, validateIranMobileSubscriber } from "@yekhoone/shared";

function validateStandardPassword(password: string): string | null {
  if (password.length < 8) {
    return "رمز عبور باید حداقل ۸ کاراکتر باشد.";
  }
  if (password.length > 128) {
    return "رمز عبور نباید بیش از ۱۲۸ کاراکتر باشد.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "رمز عبور باید حداقل شامل یک حرف انگلیسی و یک عدد باشد.";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const modBlock = await requireModule("classicAuth", { write: true });
    if (modBlock) return modBlock;

    const clientIp = getClientIp(request);
    const ipRate = checkRateLimit(`pwd-reset-ip:${clientIp}`, 10, 15 * 60 * 1000);
    if (!ipRate.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌های بازیابی رمز بیش از سقف مجاز است. لطفاً کمی بعد تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(ipRate.resetMs / 1000).toString() },
        }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const phoneCheck = validateIranMobileSubscriber(String(body.phone || ""));
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error || "شماره موبایل معتبر نیست." },
        { status: 400 }
      );
    }

    const phoneRate = checkRateLimit(`pwd-reset-phone:${phoneCheck.canonical09}`, 5, 15 * 60 * 1000);
    if (!phoneRate.success) {
      return NextResponse.json(
        { error: "تعداد تلاش‌ها برای این شماره بیش از حد مجاز است. ۱۵ دقیقه دیگر تلاش کنید." },
        {
          status: 429,
          headers: { "Retry-After": Math.ceil(phoneRate.resetMs / 1000).toString() },
        }
      );
    }

    const code = extractOtpDigits(String(body.code || ""), 5);
    if (code.length !== 5) {
      return NextResponse.json(
        { error: "کد تأیید باید دقیقاً ۵ رقم باشد." },
        { status: 400 }
      );
    }

    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const pwdError = validateStandardPassword(newPassword);
    if (pwdError) {
      return NextResponse.json({ error: pwdError }, { status: 400 });
    }

    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        phone: phoneCheck.canonical09,
        purpose: "password_reset",
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: "کد بازیابی معتبری برای این شماره یافت نشد. لطفاً کد جدید دریافت کنید." },
        { status: 400 }
      );
    }

    const now = new Date();
    if (otpRecord.expiresAt.getTime() <= now.getTime()) {
      await prisma.otpCode.updateMany({
        where: { id: otpRecord.id, consumedAt: null },
        data: { consumedAt: now },
      });
      return NextResponse.json(
        { error: "اعتبار این کد به پایان رسیده است. لطفاً کد جدید دریافت کنید." },
        { status: 410 }
      );
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      await prisma.otpCode.updateMany({
        where: { id: otpRecord.id, consumedAt: null },
        data: { consumedAt: now },
      });
      return NextResponse.json(
        { error: "حداکثر تلاش مجاز به پایان رسید. لطفاً کد جدید درخواست کنید." },
        { status: 429 }
      );
    }

    const isMatch = verifyOtpHash(phoneCheck.canonical09, code, otpRecord.codeHash);
    if (!isMatch) {
      const incResult = await prisma.otpCode.updateMany({
        where: {
          id: otpRecord.id,
          consumedAt: null,
          attempts: { lt: otpRecord.maxAttempts },
        },
        data: { attempts: { increment: 1 } },
      });
      if (incResult.count === 0) {
        return NextResponse.json(
          { error: "حداکثر تلاش مجاز به پایان رسید. لطفاً کد جدید درخواست کنید." },
          { status: 429 }
        );
      }
      const refreshed = await prisma.otpCode.findUnique({
        where: { id: otpRecord.id },
        select: { attempts: true, maxAttempts: true },
      });
      const currentAttempts = refreshed?.attempts ?? otpRecord.attempts + 1;
      const exhausted = currentAttempts >= otpRecord.maxAttempts;
      if (exhausted) {
        await prisma.otpCode.updateMany({
          where: { id: otpRecord.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
      }
      const remaining = Math.max(0, otpRecord.maxAttempts - currentAttempts);
      return NextResponse.json(
        {
          error: exhausted
            ? "کد تأیید نادرست است و تعداد تلاش‌ها به پایان رسید. کد جدید دریافت کنید."
            : `کد تأیید نادرست است (${remaining} تلاش باقی‌مانده).`,
        },
        { status: 401 }
      );
    }

    // Atomic single-use claim
    const claimed = await prisma.otpCode.updateMany({
      where: {
        id: otpRecord.id,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: otpRecord.maxAttempts },
      },
      data: { consumedAt: now },
    });

    if (claimed.count !== 1) {
      return NextResponse.json(
        { error: "این کد قبلاً استفاده شده یا منقضی شده است. لطفاً کد جدید دریافت کنید." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { contact: phoneCheck.canonical09 },
      include: {
        buyerProfile: true,
        sellerProfile: true,
        developerProfile: true,
        agentProfile: true,
        agency: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "حساب کاربری با این شماره یافت نشد. لطفاً ابتدا از تب «ورود با کد پیامکی» ثبت‌نام کنید." },
        { status: 404 }
      );
    }

    // SECURITY INVARIANT: Never allow SMS OTP reset of admin/super_admin accounts (anti SIM-Swap)
    if (user.role === "admin") {
      return NextResponse.json(
        { error: "بازیابی رمز عبور حساب‌های مدیریت از طریق پیامک مجاز نیست." },
        { status: 403 }
      );
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          hasPassword: true,
          isVerified: true,
        },
      });
      // Revoke all previously issued mobile refresh tokens after password reset
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    const webToken = signToken({
      userId: user.id,
      contact: user.contact,
      role: user.role,
      fullName: user.fullName,
      mfaVerified: false,
    });

    const response = NextResponse.json({
      success: true,
      message: "رمز عبور شما با موفقیت تنظیم شد و وارد حساب کاربری شدید.",
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: user.fullName,
        contact: user.contact,
        phone: user.phone,
        role: user.role,
        province: user.province || DEFAULT_PROVINCE,
        city: user.city || DEFAULT_CITY,
        isVerified: true,
        hasPassword: true,
        agencyApprovalState: getAgentAgencyApprovalState(user),
        isRestrictedAsGuest: isAgentRestrictedAsGuest(user),
        buyerProfile: user.buyerProfile,
        sellerProfile: user.sellerProfile,
        developerProfile: user.developerProfile,
        agentProfile: user.agentProfile,
        agency: user.agency,
      },
    });

    response.cookies.set(COOKIE_NAME, webToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: getSessionCookieMaxAge(user.role),
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    console.error("POST /api/auth/password/reset error:", error);
    return NextResponse.json(
      { error: "خطا در تنظیم رمز عبور. لطفاً دوباره تلاش کنید." },
      { status: 500 }
    );
  }
}
